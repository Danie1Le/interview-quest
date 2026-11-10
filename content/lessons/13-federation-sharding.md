---
id: federation-sharding
stage: 3
order: 13
kind: concept
title: Federation and sharding
minutes: 30
summary: Split one big database by function or by slices of the data, and learn the costs.
primer:
  - label: Federation
    url: https://github.com/donnemartin/system-design-primer#federation
  - label: Disadvantages of federation
    url: https://github.com/donnemartin/system-design-primer#disadvantages-federation
  - label: Sharding
    url: https://github.com/donnemartin/system-design-primer#sharding
  - label: Disadvantages of sharding
    url: https://github.com/donnemartin/system-design-primer#disadvantages-sharding
recall:
  - id: federation-def
    q: What is federation, and what does it buy you?
    a: Federation (functional partitioning) splits databases by function, for example forums, users and products. Each database gets less read and write traffic, so less replication lag. Smaller databases fit more data in memory, giving more cache hits. With no single central master serializing writes, you can write in parallel.
  - id: sharding-def
    q: What is sharding?
    a: Distributing data across different databases so each database manages only a subset of the data. As users grow, you add more shards.
  - id: shard-keys
    q: What two ways does the primer give to shard a users table?
    a: By the first letter of the user's last name, or by the user's geographic location.
  - id: shard-costs
    q: List the costs of sharding.
    a: Application logic must change to work with shards, which can mean complex SQL. Data can become lopsided, for example power users on one shard. Rebalancing is complex. Joins across shards are more complex. More hardware and complexity.
  - id: shard-down
    q: What happens if one shard goes down, and what should you add?
    a: The other shards stay operational. You should add some form of replication to avoid data loss.
interview:
  prompt: "Our users table has outgrown one database. How would you shard it, and what problems should we expect?"
  points:
    - "Sharding splits users across databases so each holds a subset, and more shards are added as users grow."
    - "Ask what the queries look like before choosing the key. Example reasoning (not from the primer): you want the shard key to be what most queries filter on, so one query hits one shard."
    - "The primer's examples of keys are last name initial and geographic location."
    - "Expect lopsided data: a set of power users on one shard loads that shard more than the others."
    - "Rebalancing is complex. A sharding function based on consistent hashing can reduce the amount of data transferred."
    - "Joins across shards get complicated, and application logic must know which shard to use. Add replication per shard, since a dead shard otherwise loses its data."
---

## Idea

Both techniques split one big database into several. They split it differently.

**Federation** (functional partitioning) splits by function: separate **forums**, **users** and **products** databases instead of one monolith. Each gets less traffic and less replication lag. Smaller databases fit more data in memory, so you get more cache hits. With no single master serializing all writes, you can write in parallel.

**Sharding** splits the data itself: each database manages only a subset, and you add shards as users grow. The primer's examples of how to split a users table are last name initial or geographic location. Indexes get smaller, which generally makes queries faster. If one shard goes down, the others keep working, though you want replication to avoid data loss.

Both cost you:

- Application logic must decide which database to use.
- Joining data across databases is more complex.
- More hardware and complexity.

Sharding adds a risk of lopsided data, such as power users all landing on one shard. Rebalancing is complex, and a sharding function based on consistent hashing can reduce the data transferred. Federation does not help if your schema needs huge functions or tables.

## Picture it

```mermaid
%% alt: Application logic picks a shard by the user's last name initial (example ranges) and sends the request to one of three shards; one shard is overloaded by power users, and a join that needs data from two shards is complex.
flowchart LR
  A[application logic: choose shard by key]:::main
  A e1@-->|example: last name A to H| S1[shard 1]
  A e2@-->|example: last name I to P| S2[shard 2]
  A e3@-->|example: last name Q to Z| S3[shard 3: a set of power users loads it more]:::fail
  S1 e4@-.->|join across shards is complex| S2
  class e1,e2,e3 mainEdge
  class e4 failEdge
```

## Trade-offs

### Use when

- One database holds unrelated areas, such as forums, users and products: federation gives each its own database and less traffic.
- One table has too much data for one database: sharding spreads it, and shrinks each shard's indexes.
- You want writes in parallel: with no single central master, each database takes its own writes.

### Avoid when

- Your schema needs huge functions or tables: federation does not help there.
- Your queries join across the split data: joins over databases or shards are more complex.
- You skip replication on shards: one shard down means its data may be lost.
- A few heavy users could pile onto one shard, leaving data lopsided.
