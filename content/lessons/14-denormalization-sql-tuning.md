---
id: denormalization-sql-tuning
stage: 3
order: 14
kind: concept
title: Denormalization and SQL tuning
minutes: 30
summary: Pay a little on writes to make reads fast, and know the tuning moves to try after you measure.
primer:
  - label: Denormalization
    url: https://github.com/donnemartin/system-design-primer#denormalization
  - label: Disadvantages of denormalization
    url: https://github.com/donnemartin/system-design-primer#disadvantages-denormalization
  - label: SQL tuning
    url: https://github.com/donnemartin/system-design-primer#sql-tuning
  - label: Use good indices
    url: https://github.com/donnemartin/system-design-primer#use-good-indices
recall:
  - id: denorm-trade
    q: What does denormalization trade, and how does it do it?
    a: It improves read performance at the expense of some write performance. Redundant copies of the data are written in multiple tables to avoid expensive joins.
  - id: denorm-costs
    q: What are the downsides of denormalization?
    a: Data is duplicated. Constraints can help keep the copies in sync but make the database design more complex. A denormalized database under heavy write load might perform worse than a normalized one.
  - id: measure-first
    q: What should you do before tuning SQL, and with what tools?
    a: Benchmark and profile. Benchmark simulates high load, with a tool such as ab. Profile uncovers bottlenecks, for example by enabling the slow query log.
  - id: index-cost
    q: What do indices cost you?
    a: They can keep data in memory, which needs more space, and writes can be slower because the index also has to be updated.
  - id: tuning-moves
    q: Name five tuning moves from the primer after you have benchmarked and profiled.
    a: Tighten up the schema, use good indices, avoid expensive joins (denormalize where performance demands it), partition tables (put hot spots in a separate table to help keep it in memory), and check the query cache, because the primer warns it can cause performance issues.
interview:
  prompt: "A page is slow because every view runs a join over several tables. Reads are the vast majority of traffic. What do you do?"
  points:
    - "Measure first: benchmark under load and profile, for example with the slow query log, so you fix the real bottleneck."
    - "Check the columns in the query (select, group by, order by, join) for indices. Mention the cost: more space and slower writes."
    - "Denormalize where performance demands it: store redundant copies to avoid the join, trading some write speed for read speed."
    - "Say the cost: duplicated data to keep in sync, and under heavy write load it might do worse than the normalized version."
    - "Other moves from the primer: tighten the schema, partition tables to keep hot spots in memory, and check the query cache, because the primer warns it can cause performance issues."
    - "The primer says that in most systems reads can heavily outnumber writes, 100 to 1 or even 1000 to 1. Example reasoning (not from the primer): that is why trading write cost for read cost can pay, so check your own ratio."
---

## Idea

**Denormalization** improves read performance at the expense of some write performance. You write redundant copies of data in multiple tables so a read does not need an expensive join. Some databases, such as PostgreSQL and Oracle, support materialized views, which store the redundant information and keep the copies consistent for you.

It pays when reads heavily outnumber writes. The primer says that in most systems reads can heavily outnumber writes, 100 to 1 or even 1000 to 1. A read with a complex join can spend a lot of time on disk. It also helps once data is spread with federation or sharding, where joins across data centers are complex.

The costs: data is duplicated, constraints to keep copies in sync add design complexity, and under heavy write load a denormalized database might be slower than a normalized one.

**SQL tuning** is a broad topic. First **benchmark** and **profile** so you know where the bottleneck is. Then try:

- **Tighten up the schema**, for example `CHAR` for fixed-length fields and `DECIMAL` for currency.
- **Use good indices** on columns you query, with the cost of space and slower writes.
- **Avoid expensive joins**, by denormalizing where performance demands it.
- **Partition tables**, moving hot spots into a separate table.
- **Check the query cache**, which the primer warns can cause performance issues.

## Picture it

```mermaid
%% alt: A write updates redundant copies in two tables, which costs extra write work; a read then fetches from one table without a join, whereas a normalized read has to join several tables, which is expensive.
flowchart LR
  W[write] e1@-->|extra write work| T1[table A: data and a copy]:::main
  W e2@-->|extra write work| T2[table B: data and a copy]:::main
  R[read] e3@-->|no join needed| T1
  R e4@-.->|normalized: join several tables| J[expensive join, disk heavy]:::fail
  class e1,e2,e3 mainEdge
  class e4 failEdge
```

## Trade-offs

### Use when

- Profiling shows a complex join is the slow part of a hot read, and reads heavily outnumber writes. Denormalize that read.
- Data is sharded or federated, so a join would cross databases or data centers.
- A slow query filters or sorts on an unindexed column. Add an index and accept slower writes.

### Avoid when

- Writes are heavy: a denormalized database under heavy write load might perform worse than a normalized one.
- You have not benchmarked or profiled: you may tune the wrong thing.
- You cannot keep the copies in sync: duplicated data drifts without constraints or materialized views.
- You plan many indices on a write-heavy table: each index must also be updated, so writes get slower.
