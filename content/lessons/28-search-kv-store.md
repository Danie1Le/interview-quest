---
id: search-kv-store
stage: 8
order: 28
kind: design
title: Key-value store for a search engine
minutes: 45
summary: Cache the most recent search results in limited memory with an LRU list, then shard that cache across machines.
primer:
  - label: "Question: Design a key-value store for a search engine"
    url: https://github.com/donnemartin/system-design-primer#design-a-key-value-store-for-a-search-engine
  - label: Query cache solution
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/query_cache/README.md
  - label: "Query cache solution: Calculate usage"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/query_cache/README.md#calculate-usage
  - label: "Query cache solution: Scale the design"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/query_cache/README.md#step-4-scale-the-design
  - label: Cache-aside
    url: https://github.com/donnemartin/system-design-primer#cache-aside
recall:
  - id: lru-structures
    q: Which two data structures make the solution's LRU cache, and what does each one do?
    a: A doubly linked list holds the entries in recency order. New and just-used entries go to the head, and the entry to expire is removed from the tail. A hash table maps each query to its list node, for fast lookups.
  - id: miss-path
    q: Walk through a cache miss, from the Query API onward.
    a: The Query API parses the query and checks the Memory Cache. On a miss it asks the Reverse Index Service, which finds matching documents, ranks them and returns the top ones. The Document Service returns titles and snippets. The Query API then writes the result into the cache at the front of the LRU list.
  - id: estimates
    q: Each cached entry is a 50-byte query, a 20-byte title and a 200-byte snippet. With 10 billion queries a month, how much data if every query were unique and stored, and how many requests per second?
    a: 270 bytes per entry, so 2.7 TB of cache data a month (270 bytes x 10 billion). About 4,000 requests per second (10 billion / 2.5 million seconds a month).
  - id: when-update
    q: When must a cached result change, and what is the simplest way to handle it?
    a: When a page's contents change, when a page is removed or added, or when a page's rank changes. The simplest fix is a TTL, a maximum time an entry stays before it is updated.
  - id: shard-options
    q: Name the three ways to spread the cache over many machines, and the cost of each.
    a: "Each machine has its own cache: simple, but likely a low hit rate. Each machine has a copy of the cache: simple, but wastes memory. The cache is sharded across machines with `machine = hash(query)`: more complex, but likely the best option."
interview:
  prompt: "Design a cache that keeps the results of a search engine's most recent queries. 10 million users send 10 billion queries a month, and the cache has limited memory."
  points:
    - "Estimate: about 4,000 requests per second. At about 270 bytes per entry, caching every unique query would take 2.7 TB a month, so the cache must evict."
    - "The Query API parses the query (removes markup, splits terms, fixes typos, normalizes capitalization), then checks the **Memory Cache**. On a miss, the **Reverse Index Service** ranks matching documents and the **Document Service** adds titles and snippets. Write the result back: this is cache-aside."
    - "Evict with LRU: a doubly linked list plus a hash table from query to node. A hit moves the entry to the head. When the cache is full, drop the tail."
    - "Refresh with a TTL, because pages change, appear, disappear and change rank."
    - "Scale out by sharding the cache across machines with `machine = hash(query)`. Compare that with a separate cache per machine (low hit rate) and a full copy per machine (wasted memory). Mention consistent hashing."
---

## The problem

Scope from the primer's solution, which designs a key-value cache for the results of the most recent web server queries:

- **User** sends a search request that hits the cache.
- **User** sends a search request that misses the cache.
- **Service** has high availability.

Assumptions it states:

- Traffic is not evenly distributed. Popular queries should almost always be in the cache, so you need a way to expire or refresh entries.
- Serving from cache needs fast lookups, and latency between machines is low.
- Cache memory is limited, so you must decide what to keep and what to remove, yet you need to cache millions of queries.
- 10 million users, 10 billion queries per month.

The **Query API** parses each query: it removes markup, breaks the text into terms, fixes typos, normalizes capitalization and converts the query to boolean operations. Then it checks the **Memory Cache**, such as Redis or Memcached. A hit moves the entry to the front of the LRU list and returns it. A miss goes to the **Reverse Index Service**, which ranks matching documents and returns the top ones, and the **Document Service**, which returns titles and snippets. The Query API stores the result at the front of the list.

The solution says this approach is cache-aside.

## Estimates

From the solution's "Calculate usage" section. The cache stores key `query`, value `results`:

- **Per entry:** `query` 50 bytes + `title` 20 bytes + `snippet` 200 bytes = **270 bytes**.
- **If every query were unique and stored:** 270 bytes x 10 billion searches a month = **2.7 TB of cache data per month**. Memory is limited, so entries must expire.
- **Requests:** 10 billion a month / 2.5 million seconds a month = **4,000 requests per second**.

## Picture it

```mermaid
%% alt: The client calls the web server, which forwards to the Query API; the Query API parses the query and checks the LRU memory cache, which returns a hit; on a miss the Query API asks the Reverse Index Service and the Document Service, then writes the result to the front of the cache; when the cache is full the least recently used entry at the tail is evicted.
flowchart LR
  C[client] e1@--> W[web server: reverse proxy]:::main
  W e2@--> Q[Query API: parse query]:::main
  Q e3@-->|get: hit moves entry to head| M[Memory Cache: LRU list plus hash table]:::main
  Q e4@-->|miss: find and rank matches| R[Reverse Index Service]
  Q e5@-->|miss: titles and snippets| D[Document Service]
  Q e6@-->|set: new entry at head| M
  M e7@-.->|full: remove tail| X[least recently used entry evicted]
  class e1,e2,e3,e6 mainEdge
```

## Trade-offs

### Use when

- Popular queries repeat and memory is limited: an LRU cache in front of the Reverse Index Service and Document Service cuts read latency and keeps them from overloading.
- Load and memory outgrow one machine: shard the cache across the cluster with `machine = hash(query)`. The solution calls this more complex but likely the best option.
- Pages change, appear, disappear or change rank: give entries a TTL so they get updated.

### Avoid when

- Each cache machine keeps its own separate cache: simple, but it will likely give a low hit rate.
- Each cache machine holds a full copy: simple, but an inefficient use of memory.
- You plan to keep every query: 2.7 TB a month if all are unique, against limited memory.
- You stop at plain `hash(query)`: the solution says you will likely want consistent hashing, though the primer does not explain it yet (its link points to "Under development").
