---
id: nosql-families
stage: 3
order: 15
kind: concept
title: NoSQL families
minutes: 30
summary: Four kinds of NoSQL store, and the kind of data each one fits.
primer:
  - label: NoSQL
    url: https://github.com/donnemartin/system-design-primer#nosql
  - label: Key-value store
    url: https://github.com/donnemartin/system-design-primer#key-value-store
  - label: Document store
    url: https://github.com/donnemartin/system-design-primer#document-store
  - label: Wide column store
    url: https://github.com/donnemartin/system-design-primer#wide-column-store
  - label: Graph database
    url: https://github.com/donnemartin/system-design-primer#graph-database
recall:
  - id: nosql-def
    q: What is NoSQL, and what does it usually give up?
    a: A collection of data items in a key-value store, document store, wide column store, or graph database. Data is denormalized and joins are generally done in application code. Most NoSQL stores lack true ACID transactions and favor eventual consistency.
  - id: base
    q: What does BASE stand for, and how does it relate to CAP?
    a: Basically available, soft state, eventual consistency. Compared with the CAP theorem, BASE chooses availability over consistency.
  - id: kv-doc
    q: What is a key-value store, and how does a document store build on it?
    a: A key-value store is like a hash table, with generally O(1) reads and writes, often backed by memory or SSD. A document store is a key-value store with documents (XML, JSON, binary) as values, and lets you query by the document's internal structure.
  - id: match-types
    q: Match each type to what the primer says it suits - key-value, document, wide column, graph.
    a: Key-value, simple data models or rapidly changing data, such as an in-memory cache layer. Document, occasionally changing data, with high flexibility. Wide column, very large data sets, with high availability and scalability. Graph, complex relationships, such as a social network.
  - id: graph-caveat
    q: What is the primer's caveat about graph databases?
    a: They are relatively new and not yet widely used, so development tools and resources can be harder to find, and many graphs can only be accessed with REST APIs.
interview:
  prompt: "For each of these, which kind of NoSQL store would you consider: a session cache, user profiles with changing fields, a huge event data set, and a friend network?"
  points:
    - "Session cache: key-value store. It suits simple data models and rapidly changing data, such as an in-memory cache layer."
    - "User profiles with changing fields: document store. Each document holds all the information for an object, and fields can differ between documents."
    - "Huge event data set: wide column store. The primer says wide column stores are often used for very large data sets, with high availability and scalability. (Treating event data as a very large data set is my inference.)"
    - "Friend network: graph database, for complex relationships such as a social network. Mention the caveat that tooling is less mature."
    - "Name the price of NoSQL: joins move into application code, and most stores lack true ACID transactions and favor eventual consistency."
---

## Idea

NoSQL covers four kinds of store: **key-value**, **document**, **wide column** and **graph**. Data is denormalized, and joins are generally done in application code. Most NoSQL stores lack true ACID transactions and favor eventual consistency. **BASE** is the word often used for this: basically available, soft state, eventual consistency. Compared with CAP, BASE chooses availability over consistency.

- **Key-value:** a hash table. Reads and writes are generally O(1). Good for simple data models or rapidly changing data, such as an in-memory cache layer. Other operations shift to your application.
- **Document:** a key-value store whose values are documents (JSON, XML and so on). You can query on a document's internal structure. Good for flexible, occasionally changing data.
- **Wide column:** a nested map of row key to columns, each with a timestamp. Bigtable, HBase and Cassandra are the primer's examples. Good for very large data sets, with high availability and scalability.
- **Graph:** nodes are records and arcs are relationships. Good for complex relationships, such as a social network. Relatively new, with tools harder to find.

## Picture it

```mermaid
%% alt: A question about the shape of your data leads to four stores: simple lookups to key-value, self-contained objects to document, very large data sets to wide column, and relationships to graph; needing ACID transactions or complex joins is a warning sign for NoSQL.
flowchart LR
  Q[what shape is your data?]:::main
  Q e1@-->|simple lookups, fast changing| KV[key-value store]
  Q e2@-->|whole objects, flexible fields| DOC[document store]
  Q e3@-->|very large data sets| WC[wide column store]
  Q e4@-->|complex relationships| G[graph database]
  Q e5@-.->|need ACID transactions or complex joins| SQL[most NoSQL stores lack true ACID: think SQL]:::fail
  class e1,e2,e3,e4 mainEdge
  class e5 failEdge
```

## Trade-offs

### Use when

- You need a fast lookup by key, and the data model is simple: key-value, as in a cache layer.
- Each object carries all its own information and fields vary: document store.
- The data set is very large and must stay highly available and scalable: wide column store.
- The value is in the links between records, as in a social network: graph database.

### Avoid when

- You need true ACID transactions: most NoSQL stores lack them and favor eventual consistency.
- You rely on joins: in NoSQL they are generally done in application code.
- Key-value store, and you need more than its limited set of operations: the extra work shifts to your application.
- Graph database, and tooling matters: they are relatively new and not yet widely used.
