---
id: pastebin-url-shortener
stage: 7
order: 23
kind: design
title: Pastebin / URL shortener
minutes: 40
summary: Run all four steps on a read-heavy service, from 10 million pastes a month to a cached, replicated design.
primer:
  - label: Design Pastebin.com (or Bit.ly)
    url: https://github.com/donnemartin/system-design-primer#design-pastebincom-or-bitly
  - label: Pastebin solution
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/pastebin/README.md
  - label: "Pastebin solution: Calculate usage"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/pastebin/README.md#calculate-usage
  - label: "Pastebin solution: Step 4, Scale the design"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/pastebin/README.md#step-4-scale-the-design
recall:
  - id: where-stored
    q: Where does a paste live, and what goes in the database?
    a: "The text goes in an object store (such as Amazon S3). The SQL `pastes` table holds the metadata: `shortlink` (primary key), `expiration_length_in_minutes`, `created_at` and `paste_path`, the path to the paste in the object store."
  - id: make-shortlink
    q: How does the Write API make a unique short link?
    a: Take the MD5 hash of the user's IP address plus a timestamp, Base 62 encode it, and keep the first 7 characters. Check the SQL database for a duplicate; if one exists, generate another.
  - id: base62
    q: Why Base 62 and not Base 64?
    a: "Base 62 uses only `[a-zA-Z0-9]`, which is safe in URLs. Base 64 adds `+` and `/`, which cause problems in URLs."
  - id: seven-chars
    q: Why are 7 characters enough?
    a: "62^7 possible values is plenty for the 360 million short links expected in 3 years. (62^7 is about 3.5 trillion; that figure is plain arithmetic, not from the primer.)"
  - id: analytics
    q: How does the service count monthly visits per page, and why that way?
    a: Run a MapReduce job over the web server logs to produce hit counts per URL per month. Analytics do not need to be realtime, so a batch job is enough.
interview:
  prompt: "Design Pastebin: a user pastes text and gets a short link that anyone can open. Walk me through it end to end."
  points:
    - "Step 1, scope it: create a paste (optional expiry), view a paste, anonymous users, monthly visit stats, delete expired pastes, high availability. State what is out: accounts, editing, visibility, custom links."
    - "Ask if they want numbers. 10 million writes and 100 million reads a month is about 4 writes and 40 reads a second, 10:1 read heavy. At about 1.27 KB a paste that is 12.7 GB a month, about 450 GB and 360 million links in 3 years."
    - "Step 2, sketch: client, web server as a reverse proxy, a Write API and a Read API, a SQL database for metadata, an object store for paste text, and an analytics job."
    - "Step 3, core pieces: short link = first 7 characters of Base 62 of MD5(IP + timestamp), checked for duplicates. Read path looks up the link in SQL, then fetches the text, or returns an error. Expired pastes are found by scanning SQL. Analytics are MapReduce over web server logs."
    - "Step 4, scale iteratively (benchmark, profile, fix, repeat): a memory cache for popular pastes and traffic spikes, read replicas for cache misses, load balancer, CDN. 4 writes a second should fit one SQL write master-slave; past that, federation, sharding, denormalization or SQL tuning."
---

## The problem

Design Pastebin: a user enters a block of text and gets a randomly generated link. Bit.ly is a similar question, except you store the original URL instead of the paste contents.

**In scope** (the primer's choice of use cases):

- User enters text and gets a random link. Pastes do not expire by default; a timed expiration is optional.
- User enters a paste's URL and views the contents.
- Users are anonymous.
- Service tracks monthly visit stats per page.
- Service deletes expired pastes.
- Service has high availability.

**Out of scope**: registering and verifying an account, logging in and editing, setting visibility, choosing your own short link.

**Assumptions**: traffic is not evenly distributed. Following a short link should be fast. Pastes are text only. Page view analytics do not need to be realtime.

Reads outnumber writes 10 to 1, and the primer's scaling step spends most of its effort on reads: a memory cache and read replicas.

## Estimates

Ask first whether the interviewer wants these. Inputs from the primer: 10 million users, 10 million paste writes and 100 million paste reads a month (10:1 read to write).

Size per paste:

| Field | Size |
|---|---|
| content | 1 KB |
| `shortlink` | 7 bytes |
| `expiration_length_in_minutes` | 4 bytes |
| `created_at` | 5 bytes |
| `paste_path` | 255 bytes |
| **total** | **about 1.27 KB** |

Derived, using about 2.5 million seconds a month:

- **4 paste writes a second** on average (10 million / 2.5 million).
- **40 reads a second** on average (100 million / 2.5 million).
- **12.7 GB of new paste content a month** (1.27 KB x 10 million).
- **About 450 GB in 3 years**, and **360 million short links in 3 years**, assuming most writes are new pastes, not updates.

These are averages. Traffic is uneven, so peaks are higher.

## Picture it

```mermaid
%% alt: The primer's high level design. The client sends requests to a web server, which forwards create requests to the Write API and view requests to the Read API. Both APIs use a SQL database for paste metadata and an object store for paste text. If the Read API does not find the short link in SQL, it returns an error. A separate analytics component also connects to SQL and the object store.
flowchart TD
  C[client] e1@--> W[web server, reverse proxy]:::main
  W e2@-->|create paste| WA[Write API]:::main
  W e3@-->|view paste| RA[Read API]:::main
  WA e4@-->|unique short link, row in pastes table| DB[(SQL database)]:::main
  WA e5@-->|paste text| OS[(object store)]:::main
  RA e6@-->|look up short link| DB
  RA e7@-->|fetch paste text| OS
  RA e8@-.->|short link not in SQL| ERR[return an error]:::fail
  AN[analytics] --> DB
  AN --> OS
  class e1,e2,e3,e4,e5,e6,e7 mainEdge
  class e8 failEdge
```

## Trade-offs

### Use when

- Popular pastes take most of the reads and traffic spikes: serve them from a memory cache, and let SQL read replicas take the cache misses.
- Monthly stats do not need to be realtime: a MapReduce job over the web server logs produces the hit counts.
- Writes average 4 a second: the primer says one SQL write master-slave should handle that, with no extra SQL scaling patterns yet.
- You need a simple key lookup: an RDBMS used as a large hash table works. A NoSQL key-value store is the alternative; discuss SQL or NoSQL.

### Avoid when

- Read replicas are bogged down replicating writes: they can no longer absorb the cache misses.
- Writes outgrow one SQL write master-slave: reach for federation, sharding, denormalization or SQL tuning, or move some data to NoSQL.
- You jump from the first sketch straight to the final scaled design: the primer says to benchmark, profile, fix one bottleneck, and repeat.
