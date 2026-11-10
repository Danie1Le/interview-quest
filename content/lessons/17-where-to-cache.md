---
id: where-to-cache
stage: 4
order: 17
kind: concept
title: Where to cache
minutes: 30
summary: List the places a cache can sit, and why caching whole objects is easier to keep correct than caching raw query results.
primer:
  - label: Cache
    url: https://github.com/donnemartin/system-design-primer#cache
  - label: Client caching
    url: https://github.com/donnemartin/system-design-primer#client-caching
  - label: CDN caching
    url: https://github.com/donnemartin/system-design-primer#cdn-caching
  - label: Web server caching
    url: https://github.com/donnemartin/system-design-primer#web-server-caching
  - label: Database caching
    url: https://github.com/donnemartin/system-design-primer#database-caching
  - label: Application caching
    url: https://github.com/donnemartin/system-design-primer#application-caching
  - label: Caching at the database query level
    url: https://github.com/donnemartin/system-design-primer#caching-at-the-database-query-level
  - label: Caching at the object level
    url: https://github.com/donnemartin/system-design-primer#caching-at-the-object-level
recall:
  - id: cache-layers
    q: Name the five places the primer says you can cache.
    a: "Client (OS or browser), CDN, web server (reverse proxy or a cache such as Varnish), database (its built-in caching), and application (in-memory stores such as Memcached or Redis)."
  - id: why-cache
    q: What does a cache in front of a database help with?
    a: It improves page load times, reduces load on servers and databases, and absorbs uneven loads and traffic spikes caused by popular items.
  - id: memory-eviction
    q: RAM is limited. How does an in-memory cache keep the useful data?
    a: Cache invalidation algorithms such as least recently used (LRU) drop cold entries and keep hot data in RAM.
  - id: query-level-problem
    q: Why is caching at the database query level hard to keep correct?
    a: You hash the query as the key, so it is hard to delete a result for a complex query, and one changed table cell means deleting every cached query that might include it.
  - id: object-level
    q: What does caching at the object level do instead?
    a: Your application assembles the data into a class instance or data structure and caches that. When the underlying data changes you remove the object from the cache.
interview:
  prompt: "Our app reads the same user and feed data from the database all day and the database is struggling. Where would you add caching, and what would you cache?"
  points:
    - A cache in front of the database helps absorb uneven loads and traffic spikes from popular items, and cuts load on servers and databases.
    - Name the layers (client, CDN, web server, database, application) and say which you would use. Add an in-memory cache such as Redis or Memcached between the app and the database.
    - "Object-level is the safer choice (my reading of the primer: query level has expiration problems, object level only needs the object removed). Assemble the data into an object, cache it, and remove the object when its data changes."
    - Avoid query-level caching for complex queries, because one changed cell means finding and deleting every cached query that might include it.
    - The primer suggests caching user sessions, fully rendered web pages, activity streams and user graph data.
    - Cost - you must keep the cache consistent with the source of truth, invalidation is hard, and the application must change to add Redis or Memcached.
---

## Idea

A cache keeps the result of earlier work so a repeat request can skip that work. It improves page load times and can reduce the load on your servers and databases. Putting a cache in front of a database also helps absorb uneven loads and traffic spikes when a few popular items skew the reads.

The primer names five places a cache can live: the client (OS or browser), a CDN, the web server (a reverse proxy or a cache such as Varnish), the database itself, and the application (in-memory stores such as Memcached and Redis, which are fast because data sits in RAM).

Inside the application cache you choose what to store. Caching a **query result** is awkward to keep correct. Caching a whole **object**, assembled from the database, looks easier to keep correct (my reading): when the data changes, remove that object.

## Picture it

```mermaid
%% alt: A request passes through the client cache, CDN, web server cache, application, in-memory cache and database. A hit at any cache returns early; a miss passes the request on. When data changes, the application removes the stale cached object.
flowchart LR
  C[client cache]:::main
  N[CDN]:::main
  W[web server cache]:::main
  A[application]
  M[in-memory cache: Memcached or Redis]:::main
  D[(database, with its own caching)]
  C e1@-->|miss| N
  N e2@-->|miss| W
  W e3@-->|miss| A
  A e4@--> M
  M e5@-->|miss| D
  A e6@-.->|data changed: remove cached object| M
  class e1,e2,e3,e4,e5 mainEdge
  class e6 failEdge
```

This left-to-right order and the hit and miss flow are a simplified picture of my own, not from the primer. The primer only lists where caches can be.

## Trade-offs

### Use when

- The same data is read often and a few popular items skew the load on the database.
- Traffic spikes are uneven and you want a cache to absorb them.
- You can cache objects (sessions, rendered pages, activity streams, user graph data) rather than raw queries.

### Avoid when

- You cannot afford to keep the cache consistent with the source of truth. Invalidation is a difficult problem.
- Your queries are complex and you would cache at the query level. One changed cell means deleting every cached query that might include it.
- You cannot change the application to add Redis or Memcached. The primer lists that as a cost.
