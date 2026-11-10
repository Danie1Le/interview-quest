---
id: cache-update-strategies
stage: 4
order: 18
kind: concept
title: Cache update strategies
minutes: 35
summary: Cache-aside, write-through, write-behind and refresh-ahead, and the staleness or data-loss risk each one carries.
primer:
  - label: When to update the cache
    url: https://github.com/donnemartin/system-design-primer#when-to-update-the-cache
  - label: Cache-aside
    url: https://github.com/donnemartin/system-design-primer#cache-aside
  - label: Write-through
    url: https://github.com/donnemartin/system-design-primer#write-through
  - label: Write-behind (write-back)
    url: https://github.com/donnemartin/system-design-primer#write-behind-write-back
  - label: Refresh-ahead
    url: https://github.com/donnemartin/system-design-primer#refresh-ahead
  - label: Disadvantages of caching
    url: https://github.com/donnemartin/system-design-primer#disadvantages-cache
recall:
  - id: cache-aside-steps
    q: What are the steps of cache-aside on a read?
    a: The application looks in the cache and gets a miss, loads the entry from the database, adds it to the cache, and returns it. The cache never talks to storage directly.
  - id: cache-aside-costs
    q: Name two disadvantages of cache-aside.
    a: Each miss costs three trips, which can cause a noticeable delay. Data can go stale if the database is updated (a TTL or write-through helps). A failed node is replaced by an empty one, which raises latency.
  - id: write-through-vs-behind
    q: Write-through vs write-behind. What is the difference, and the risk of each?
    a: Write-through writes to the data store synchronously, so writes are slow but cached data is not stale. Write-behind writes asynchronously, which is faster, but data can be lost if the cache goes down before it reaches the store, and it is more complex.
  - id: refresh-ahead-risk
    q: When does refresh-ahead help, and when does it hurt?
    a: It reduces latency if the cache accurately predicts which items will be needed. If it predicts badly, performance can be worse than without it.
  - id: invalidation-problem
    q: Why is cache invalidation a problem whichever strategy you pick?
    a: The cache must stay consistent with the source of truth such as the database, and deciding when to update it adds complexity.
interview:
  prompt: "Your product pages are read constantly and updated rarely. Which cache update strategy do you pick, and what can go wrong?"
  points:
    - "A good pick is cache-aside (my judgement; the primer gives no workload rule), because only requested data is cached, so the cache is not filled with data nobody asks for. The application checks the cache, loads from the database on a miss, and adds the entry."
    - Risk - data can go stale if the database is updated. Set a time-to-live (TTL) to force a refresh, or use write-through.
    - Each miss costs three trips, and a replaced cache node starts empty, which raises latency.
    - For comparison, write-through keeps cached data fresh but makes writes slow. Write-behind speeds writes but can lose data if the cache fails first.
    - Refresh-ahead can cut read latency only if the cache predicts which items will be needed.
    - Name the general cost - keeping the cache consistent with the source of truth is hard, and you must change the application to add the cache.
---

## Idea

A cache holds only a limited amount of data, so you must decide how it gets updated. The primer gives four strategies.

**Cache-aside**: the application reads the cache first. On a miss it loads from the database, adds the entry to the cache, and returns it. The cache does not touch storage. **Write-through**: the application writes to the cache, and the cache synchronously writes to the database. **Write-behind**: the application writes to the cache, and the write reaches the database later, asynchronously. **Refresh-ahead**: the cache refreshes recently accessed entries before they expire.

Each trades speed against freshness or safety. No strategy removes the underlying problem: the cache and the database can disagree.

## Picture it

```mermaid
%% alt: Cache-aside read. The application checks the cache. On a hit it returns the entry. On a miss it loads the entry from the database, adds it to the cache and returns it. If the database is updated later, the cached entry can be stale.
flowchart LR
  A[application]
  C[cache]:::main
  D[(database)]
  A e1@-->|1 look for entry| C
  C e2@-->|hit: entry returned| A
  C e3@-->|miss| A
  A e4@-->|2 load entry| D
  A e5@-->|3 add entry to cache| C
  D e6@-.->|database updated: cached entry can be stale| C
  class e1,e2,e3,e4,e5 mainEdge
  class e6 failEdge
```

This picture shows cache-aside only, the primer's first strategy. The primer says a miss costs three trips; the picture counts them as cache, database, then back to the cache. The hit edge is added to show the fast path.

## Trade-offs

### Use when

- Cache-aside: you want only requested data cached. Set a TTL to limit staleness.
- Write-through: reads must not be stale, and users can tolerate slower writes. The primer says users are generally more tolerant of latency on updates than on reads.
- Write-behind: write speed matters, and you can accept losing data if the cache fails first.
- Refresh-ahead: the cache can accurately predict which items will be needed.

### Avoid when

- Cache-aside: misses must be fast (each costs three trips), or an empty replacement cache node would hurt.
- Write-through: much of what you write will never be read (a TTL can minimize this), or a new node matters, because it does not cache entries until they are updated in the database.
- Write-behind: you cannot lose writes, or you cannot afford the extra complexity.
- Refresh-ahead: you cannot predict what will be needed. Bad guesses can leave you slower than with no refresh-ahead.
