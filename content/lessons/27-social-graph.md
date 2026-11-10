---
id: social-graph
stage: 8
order: 27
kind: design
title: Social graph data structures
minutes: 45
summary: Find the shortest chain of friends between two people when 100 million users do not fit on one machine.
primer:
  - label: "Question: Design the data structures for a social network"
    url: https://github.com/donnemartin/system-design-primer#design-the-data-structures-for-a-social-network
  - label: Social graph solution
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/social_graph/README.md
  - label: "Social graph solution: Calculate usage"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/social_graph/README.md#calculate-usage
  - label: "Social graph solution: Scale the design"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/social_graph/README.md#step-4-scale-the-design
  - label: Sharding
    url: https://github.com/donnemartin/system-design-primer#sharding
recall:
  - id: why-bfs
    q: Why does the solution use breadth-first search (BFS) to find the path between two people?
    a: Friend edges are unweighted, so the shortest path is an unweighted shortest path task, which a general BFS solves.
  - id: lookup-service
    q: What does the Lookup Service do, and why does the design need it?
    a: It maps a `person_id` to the Person Server that stores that person. The graph does not fit on one machine, so users are sharded across Person Servers and something has to say which shard holds whom.
  - id: estimates
    q: 100 million users, 50 friends each on average, 1 billion friend searches a month. How many relationships, and how many searches per second?
    a: 5 billion friend relationships (100 million x 50). About 400 searches per second on average (1 billion / 2.5 million seconds a month), higher at peak.
  - id: machine-jumps
    q: The User Graph Service asks the Lookup Service again for every friend id. Name two ways the solution suggests to cut that cost.
    a: "Any two of: batch friend lookups that live on the same Person Server; shard Person Servers by location, since friends generally live closer to each other; run two BFS searches at once, from source and destination, and merge the paths; start from people with many friends; cache complete or partial BFS traversals."
  - id: long-search
    q: What does the solution suggest when a search could take a long time?
    a: Set a limit on time or on the number of hops, then ask the user if they want to keep searching.
interview:
  prompt: "Design the data structures for a social network. A user searches for someone and sees the shortest chain of friends to them. 100 million users, about 50 friends each, 1 billion searches a month. No graph database."
  points:
    - "Edges are unweighted, so the shortest path is a BFS from the searcher. On one machine, a plain BFS is enough."
    - "Estimate: 5 billion relationships and about 400 searches per second on average, higher at peak. State the assumption that the graph will not fit on one machine."
    - "Shard users across **Person Servers**. A **Lookup Service** maps each `person_id` to its server. A **User Graph Service** runs the BFS, fetching each person's `friend_ids` and tracking visited ids in a set, because the nodes live on other machines."
    - "Name the bottleneck: one lookup and one machine hop per friend id. Fix it by batching lookups per Person Server, sharding by location, or searching from both ends and merging."
    - "Serve person data from a **Memory Cache** for repeat searchers and well-connected people, store partial traversals, and cap a search by time or hops before asking the user to continue."
---

## The problem

Scope from the primer's solution:

- **User** searches for someone and sees the shortest path to the searched person.
- **Service** has high availability.

Assumptions it states:

- Traffic is not evenly distributed. Some searches are popular, others run once.
- The graph data will not fit on a single machine.
- Graph edges are unweighted.
- 100 million users, 50 friends per user on average, 1 billion friend searches per month.
- Use traditional systems. No graph database such as Neo4j and no graph-specific tool such as GraphQL.

Without the size limit, this is a plain BFS on one machine. At this size, the solution shards users across **Person Servers** and finds them with a **Lookup Service**. The **User Graph Service** runs the BFS: it gets the searcher's `friend_ids` from their Person Server, then for each friend id asks the Lookup Service which Person Server holds that friend. The solution flags that repeated lookup as a place to optimize.

Because each node lives on another machine, the BFS keeps a `visited_ids` set instead of marking the node itself.

The public API is REST, for example `https://social.com/api/v1/friend_search?person_id=1234`. Internal calls could use RPC.

## Estimates

From the solution's "Calculate usage" section:

- **Relationships:** 100 million users x 50 friends on average = **5 billion** friend relationships.
- **Searches:** 1 billion a month / 2.5 million seconds a month = about **400 search requests per second**. This is an average. The solution's scale step says peak is higher.

The solution does not size storage for this problem, so neither does this Lesson.

## Picture it

```mermaid
%% alt: The client calls the web server, which forwards to the Search API and then the User Graph Service; the User Graph Service asks the Lookup Service which Person Server holds a person and fetches that person's friend ids from the sharded Person Servers; doing a lookup and a hop for every friend id is the bottleneck.
flowchart LR
  C[client] e1@--> W[web server: reverse proxy]:::main
  W e2@--> S[Search API]:::main
  S e3@--> G[User Graph Service: runs BFS]:::main
  G e4@-->|which Person Server holds this id?| L[Lookup Service]:::main
  G e5@-->|get person and friend_ids| P[Person Servers: users sharded]:::main
  G e6@-.->|again for every friend id| X[bottleneck: one lookup and one hop per friend]:::fail
  class e1,e2,e3,e4,e5 mainEdge
  class e6 failEdge
```

## Trade-offs

### Use when

- The same people search again, or well-connected people are involved: serve person data from a Memory Cache such as Redis or Memcached, as the solution suggests for 400 average reads per second.
- Paths get asked for again: store complete or partial BFS traversals in the Memory Cache, or batch compute them offline into a NoSQL database.
- Many friends sit on the same Person Server: batch those lookups. Sharding Person Servers by location helps, since friends generally live closer to each other.
- A search runs long: set a limit on time or hops, then ask the user whether to keep searching.

### Avoid when

- The whole graph fits on one machine: a plain BFS needs no Lookup Service or Person Servers.
- A graph database is allowed: the solution lists Neo4j or GraphQL as an option once that constraint is gone.
- You expand friends one lookup at a time with no batching or cache: every friend id costs a Lookup Service call and a machine hop.
