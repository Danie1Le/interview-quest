---
id: twitter-timeline-search
stage: 7
order: 24
kind: design
title: Twitter timeline and search
minutes: 45
summary: Copy each tweet into followers' timelines when it is posted, and skip that for accounts with millions of followers.
primer:
  - label: Design the Twitter timeline and search
    url: https://github.com/donnemartin/system-design-primer#design-the-twitter-timeline-and-search-or-facebook-feed-and-search
  - label: Twitter solution
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/twitter/README.md
  - label: "Twitter solution: Calculate usage"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/twitter/README.md#calculate-usage
  - label: "Twitter solution: User posts a tweet"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/twitter/README.md#use-case-user-posts-a-tweet
  - label: "Twitter solution: Step 4, Scale the design"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/twitter/README.md#step-4-scale-the-design
recall:
  - id: post-path
    q: A user posts a tweet. What does the Fan Out Service do?
    a: It asks the User Graph Service for the user's followers, stores the tweet in each follower's home timeline in a memory cache, stores the tweet in the Search Index Service, stores media in the object store, and uses the Notification Service (through a queue) to send push notifications.
  - id: why-not-sql
    q: Why are home timelines not kept in a traditional relational database?
    a: Fan-out means about 60 thousand tweet deliveries a second, which would overload a traditional relational database. A store with fast writes, such as a NoSQL database or a memory cache, fits better.
  - id: read-home
    q: How is the home timeline read, and what does each step cost?
    a: The Timeline Service gets the timeline (tweet ids and user ids) from the memory cache in O(1), then multigets tweet details from the Tweet Info Service and user details from the User Info Service, each O(n).
  - id: celebrities
    q: What goes wrong for a user with millions of followers, and what does the primer do about it?
    a: Fan-out can take several minutes, which can cause race conditions with @replies. The primer skips fan-out for highly-followed users. At read time it searches for their tweets, merges them into the home timeline, and re-orders the tweets at serve time.
  - id: search
    q: Walk through a keyword search.
    a: "The Search API calls the Search Service. It parses the query: removes markup, breaks the text into terms, fixes typos, normalizes capitalization and converts it to boolean operations. Then it queries the search cluster (for example Lucene) with scatter gather across servers, and merges, ranks and sorts the results."
interview:
  prompt: "Design the Twitter home timeline. When someone tweets, how do their followers see it, and what changes for an account with millions of followers?"
  points:
    - "Scope: post a tweet, user timeline, home timeline, search, high availability. Numbers: 6,000 tweets a second, about 60 thousand fan-out deliveries a second, 100 thousand reads a second. Reads dominate, so optimize for fast reads."
    - "On post: the Write API saves the tweet to the author's user timeline in SQL. The Fan Out Service gets the followers from the User Graph Service and inserts the tweet into each follower's home timeline in a memory cache. That is O(n): 1,000 followers means 1,000 inserts. Common name (not the primer's): fan-out on write."
    - "On read: the Timeline Service reads tweet ids and user ids from the memory cache in O(1), then multigets tweet and user details."
    - "Why a memory cache: 60 thousand writes a second would overload a traditional relational database."
    - "Highly-followed users: fan-out can take minutes and race with @replies. Skip fan-out for them; at read time search for their tweets, merge with the home timeline and re-order at serve time. Common name (not the primer's): fan-out on read."
    - "Save memory: keep only several hundred tweets per home timeline, and only active users' timelines, in the cache. Rebuild an inactive user's timeline from SQL using the User Graph Service."
---

## The problem

Design the Twitter timeline and search. The Facebook feed and Facebook search are similar questions.

**In scope** (the primer's choice of use cases):

- User posts a tweet. The service pushes it to followers, with push notifications and emails.
- User views the user timeline: activity from that user.
- User views the home timeline: activity from people the user follows.
- User searches keywords.
- Service has high availability.

**Out of scope**: the Twitter Firehose and other streams, hiding tweets by visibility settings (such as @replies or "hide retweets"), and analytics.

**Assumptions**:

- Traffic is not evenly distributed.
- Posting a tweet should be fast. Fanning it out to followers should be fast too, unless the user has millions of followers.
- Viewing the timeline and searching should be fast.
- Twitter is more read heavy than write heavy, so optimize for fast reads. Ingesting tweets is write heavy. Search is read heavy.

The key decision: copy each new tweet into every follower's home timeline when it is posted, or build the timeline when it is read. The primer does the first, with an exception for highly-followed users. The common names for these are fan-out on write and fan-out on read; those names are not in the primer.

## Estimates

Ask first whether the interviewer wants these. Inputs from the primer:

- 100 million active users.
- 500 million tweets a day, or 15 billion a month.
- Each tweet fans out to 10 deliveries on average: 5 billion deliveries a day, 150 billion a month.
- 250 billion read requests a month.
- 10 billion searches a month.

Size per tweet: `tweet_id` 8 bytes, `user_id` 32 bytes, `text` 140 bytes, `media` 10 KB on average. Total about 10 KB.

Derived, using 400 requests a second = 1 billion requests a month:

- **150 TB of new tweet content a month** (10 KB x 500 million a day x 30 days), **5.4 PB in 3 years**.
- **100 thousand read requests a second** (250 billion a month).
- **6,000 tweets a second** (15 billion a month).
- **60 thousand fan-out deliveries a second** (150 billion a month).
- **4,000 search requests a second** (10 billion a month).

The 60 thousand a second is the number that drives the design: the primer says it would overload a traditional relational database.

## Picture it

```mermaid
%% alt: The post and home timeline paths of the primer's design. The web server sends posts to the Write API, which saves the tweet to the author's user timeline in SQL and calls the Fan Out Service. The Fan Out Service gets followers from the User Graph Service and writes the tweet into each follower's home timeline in the memory cache; for an author with millions of followers this takes several minutes. Home timeline reads go from the Read API to the Timeline Service, which reads tweet ids and user ids from the memory cache and multigets details from the Tweet Info and User Info services.
flowchart TD
  C[client] e1@--> W[web server]:::main
  W e2@-->|post tweet| WA[Write API]:::main
  W -->|view home timeline| RA[Read API]
  WA e3@-->|author's user timeline| DB[(SQL database)]:::main
  WA e4@--> FO[Fan Out Service]:::main
  FO e5@-->|who follows the author| UG[User Graph Service]:::main
  FO e6@-->|tweet into each follower's home timeline| MC[(memory cache)]:::main
  FO e7@-.->|author has millions of followers| SLOW[fan-out takes several minutes]:::fail
  RA --> TS[Timeline Service]
  TS -->|tweet ids and user ids| MC
  TS -->|multiget| INFO[Tweet Info and User Info services]
  class e1,e2,e3,e4,e5,e6 mainEdge
  class e7 failEdge
```

Search, media and notifications are left out of the picture. The Fan Out Service also sends the tweet to the Search Service, media to the object store, and alerts to the Notification Service.

## Trade-offs

### Use when

- The author does not have millions of followers: fan out on post, so reading a home timeline is one O(1) memory cache lookup plus multigets.
- An account has millions of followers: skip fan-out for it. At read time, search for its tweets, merge them with the home timeline and re-order at serve time.
- The memory cache is filling up: keep only several hundred tweets per home timeline, and only users active in the past 30 days. Rebuild the others from SQL on demand.
- Search must stay fast: the search cluster likely keeps tweets in memory.

### Avoid when

- Fan-out of 60 thousand deliveries a second would go into a traditional relational database: it would overload. Use a memory cache or NoSQL database.
- The author has millions of followers: fan-out can take several minutes and cause race conditions with @replies to the tweet. Re-ordering tweets at serve time mitigates it.
- You count on SQL read replicas alone for cache misses: the primer says they are unlikely to be enough, and the write volume would overwhelm one SQL write master-slave. Add federation, sharding, denormalization or SQL tuning, or move some data to NoSQL.
