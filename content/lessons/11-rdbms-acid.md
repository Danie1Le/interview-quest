---
id: rdbms-acid
stage: 3
order: 11
kind: concept
title: RDBMS and ACID
minutes: 30
summary: What a relational database promises with ACID transactions, and the six ways to scale one.
primer:
  - label: Database
    url: https://github.com/donnemartin/system-design-primer#database
  - label: Relational database management system (RDBMS)
    url: https://github.com/donnemartin/system-design-primer#relational-database-management-system-rdbms
recall:
  - id: what-is-rdbms
    q: What is a relational database like SQL?
    a: A collection of data items organized in tables.
  - id: acid-four
    q: What do the four letters of ACID stand for, in one line each?
    a: Atomicity, each transaction is all or nothing. Consistency, a transaction brings the database from one valid state to another. Isolation, running transactions concurrently has the same result as running them one after another. Durability, once a transaction is committed it stays committed.
  - id: acid-example
    q: A transfer debits account A and credits account B. Which ACID property stops you ending up with only the debit done?
    a: Atomicity. The transaction is all or nothing, so either both steps happen or neither does. (Using a bank transfer as the example is not from the primer.)
  - id: scale-six
    q: Name the techniques the primer lists to scale a relational database.
    a: Master-slave replication, master-master replication, federation, sharding, denormalization, and SQL tuning.
  - id: default-pick
    q: Give two reasons from the primer that point to SQL.
    a: Any two of structured data, strict schema, relational data, need for complex joins, transactions, clear patterns for scaling, a more established ecosystem, and fast lookups by index.
interview:
  prompt: "We are building an order system where an order, its payment and its stock count must all update together. Which kind of database do you pick, and what do you do when one database is not enough?"
  points:
    - "Pick an RDBMS. The need to update several things together is a transaction, and transactions are a primer reason for SQL."
    - "Define ACID in plain words: all or nothing, valid state to valid state, concurrent runs behave as if serial, committed stays committed."
    - "Say the data is structured and relational (orders, payments, stock), which are also primer reasons for SQL."
    - "To scale, name the primer's list: master-slave and master-master replication, federation, sharding, denormalization, SQL tuning."
    - "Say there is a clear scaling path for SQL, so you can name the next step when one database is not enough. Later Lessons cover each technique."
---

## Idea

A relational database stores data in tables. The key promise is the **transaction**: a group of steps that the database treats as one unit. The properties of such transactions are called **ACID**.

- **Atomicity:** each transaction is all or nothing.
- **Consistency:** a transaction takes the database from one valid state to another.
- **Isolation:** running transactions at the same time gives the same result as running them one after another.
- **Durability:** once a transaction is committed, it stays committed.

Think of a transfer between two accounts. Both the debit and the credit must happen, or neither. That is atomicity at work.

A single relational database can run out of room. The primer lists six ways to scale it: **master-slave replication**, **master-master replication**, **federation**, **sharding**, **denormalization** and **SQL tuning**. The next Lessons cover each one.

## Picture it

```mermaid
%% alt: A transfer transaction begins, debits one account and credits another, then commits so both changes stay; if a step fails partway, the whole transaction is not applied.
flowchart LR
  B[begin transaction] e1@--> D[debit account A]
  D e2@--> C[credit account B]
  C e3@-->|both steps done| OK[commit: changes stay]:::main
  D e4@-.->|step fails partway| X[all or nothing: nothing applied]:::fail
  class e1,e2,e3 mainEdge
  class e4 failEdge
```

## Trade-offs

### Use when

- One user action must change several rows or tables together, such as an order plus a payment plus a stock count. That is a transaction.
- The data is structured, has a strict schema and is related, so you will join tables.
- You want a well-trodden road: the primer lists clear scaling patterns and an established community and tools.

### Avoid when

- The data is semi-structured or the schema needs to stay flexible.
- You do not need complex joins and you must store many TB (or PB) with very high IOPS. The primer lists these as reasons for NoSQL.
- Your workload matches the primer's NoSQL reasons, such as a flexible schema, no complex joins and very high IOPS, and you do not need transactions.
