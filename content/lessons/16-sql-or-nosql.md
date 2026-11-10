---
id: sql-or-nosql
stage: 3
order: 16
kind: concept
title: SQL or NoSQL
minutes: 30
summary: Pick a data store in one minute using the primer's list of reasons for each side.
primer:
  - label: SQL or NoSQL
    url: https://github.com/donnemartin/system-design-primer#sql-or-nosql
  - label: Relational database management system (RDBMS)
    url: https://github.com/donnemartin/system-design-primer#relational-database-management-system-rdbms
  - label: NoSQL
    url: https://github.com/donnemartin/system-design-primer#nosql
recall:
  - id: sql-reasons
    q: List the primer's reasons to choose SQL.
    a: Structured data, strict schema, relational data, need for complex joins, transactions, clear patterns for scaling, more established (developers, community, code, tools), and lookups by index are very fast.
  - id: nosql-reasons
    q: List the primer's reasons to choose NoSQL.
    a: Semi-structured data, dynamic or flexible schema, non-relational data, no need for complex joins, store many TB (or PB) of data, very data intensive workload, and very high throughput for IOPS.
  - id: nosql-data
    q: What sample data does the primer say suits NoSQL?
    a: Rapid ingest of clickstream and log data, leaderboard or scoring data, temporary data such as a shopping cart, frequently accessed (hot) tables, and metadata or lookup tables.
interview:
  prompt: "You are designing a shop. Where would you keep orders, the shopping cart, and clickstream logs, and why?"
  points:
    - "Orders: SQL. Orders are structured, relational and need transactions, which are primer reasons for SQL."
    - "Shopping cart: NoSQL. The primer lists temporary data, such as a shopping cart, as well suited."
    - "Clickstream: NoSQL. The primer lists rapid ingest of clickstream and log data."
    - "Say it is a split by data shape, not one store for everything. Example reasoning (not from the primer): using two stores means more systems to run, so justify it with the workload."
    - "State the trade: SQL has clear scaling patterns and a mature ecosystem, NoSQL gives a flexible schema and very high throughput but most stores lack true ACID transactions."
    - "Reasons are a checklist, not a verdict. If they conflict, ask about scale and access patterns (example reasoning, not from the primer)."
---

## Idea

The primer gives two checklists. Read your workload against both.

**Reasons for SQL:**

- Structured data and a strict schema
- Relational data and a need for complex joins
- Transactions
- Clear patterns for scaling
- More established: developers, community, code, tools
- Lookups by index are very fast

**Reasons for NoSQL:**

- Semi-structured data and a dynamic or flexible schema
- Non-relational data and no need for complex joins
- Many TB (or PB) of data
- A very data intensive workload
- Very high throughput for IOPS

Data the primer says suits NoSQL: rapid ingest of clickstream and log data, leaderboard or scoring data, temporary data such as a shopping cart, frequently accessed ("hot") tables, and metadata or lookup tables.

The primer gives reasons, not a rule for ties. When both lists fit, you have to weigh them and say why.

## Picture it

```mermaid
%% alt: A workload is checked against the SQL reasons of structured relational data, joins and transactions, and the NoSQL reasons of flexible schema, no joins and huge or fast data; matching one side picks that store, and a mixed answer means weigh the reasons.
flowchart LR
  W[your workload]:::main
  W e1@-->|structured, relational, joins, transactions| SQL[SQL]
  W e2@-->|flexible schema, no joins, huge data, high IOPS| NOSQL[NoSQL]
  W e3@-.->|reasons from both lists| MIX[mixed: weigh the reasons and justify]
  class e1,e2 mainEdge
```

## Trade-offs

### Use when

- SQL: you need transactions or complex joins, for example order and payment data that must update together.
- SQL: you want clear scaling patterns and an established ecosystem of developers, tools and community.
- NoSQL: the data is semi-structured or the schema keeps changing, and you do not need complex joins.
- NoSQL: you ingest clickstream or log data, or hold temporary data such as a shopping cart, at very high throughput.

### Avoid when

- NoSQL for data that needs joins and transactions: most NoSQL stores lack true ACID transactions.
- SQL for many TB (or PB) of non-relational data under very high IOPS: that is the primer's case for NoSQL.
- Picking by habit: say which listed reasons apply to your workload.
