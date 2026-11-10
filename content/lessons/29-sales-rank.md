---
id: sales-rank
stage: 8
order: 29
kind: design
title: Amazon sales rank
minutes: 45
summary: Rank last week's best sellers per category with a batch MapReduce job over sales logs, then serve the ranks from SQL and a cache.
primer:
  - label: "Question: Design Amazon's sales ranking by category feature"
    url: https://github.com/donnemartin/system-design-primer#design-amazons-sales-ranking-by-category-feature
  - label: Sales rank solution
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/sales_rank/README.md
  - label: "Sales rank solution: Calculate usage"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/sales_rank/README.md#calculate-usage
  - label: "Sales rank solution: Scale the design"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/sales_rank/README.md#step-4-scale-the-design
  - label: SQL or NoSQL
    url: https://github.com/donnemartin/system-design-primer#sql-or-nosql
recall:
  - id: mapreduce-steps
    q: What do the two MapReduce steps in the solution do?
    a: "Step 1: map each log line from the past week to `(category, product_id), quantity`, and reduce by summing the quantities. Step 2: re-key each result as `(category, total), product_id` so the shuffle and sort does a distributed sort."
  - id: why-rekey
    q: Why does step 2 move the total quantity into the key?
    a: The shuffle and sort step of MapReduce sorts on keys. With `(category, total)` as the key, the output comes out grouped by category and ordered by quantity sold, ready to insert into the `sales_rank` table.
  - id: estimates
    q: About 40 bytes per transaction and 1 billion transactions a month, with 100 billion reads a month. Storage per month and over 3 years, and requests per second?
    a: 40 GB of new transaction content a month (40 bytes x 1 billion), 1.44 TB in 3 years. About 400 transactions per second and 40,000 read requests per second on average.
  - id: read-path
    q: How does a user's request for a category's best sellers reach the data?
    a: The client calls the web server (running as a reverse proxy), which forwards to the Read API, which reads the `sales_rank` table in the SQL database. The public API is REST, for example `/api/v1/popular?category_id=1234`.
  - id: read-scale
    q: How does the solution handle 40,000 average reads per second?
    a: Popular content and its sales rank are served from a Memory Cache instead of the database, which also absorbs uneven traffic and spikes. SQL read replicas might not handle the cache misses, so more SQL scaling patterns are probably needed.
interview:
  prompt: "Design Amazon's sales rank by category: show the past week's most popular products in each category, updated hourly. 10 million products, 1,000 categories, 1 billion transactions and 100 billion reads a month."
  points:
    - "Scope it: only the components that calculate and show sales rank, not the whole store. Estimate about 400 transactions and 40,000 reads per second on average (100 to 1), and at about 40 bytes a transaction, 40 GB a month or 1.44 TB in 3 years."
    - "Keep the Sales API server logs in a managed **Object Store** such as Amazon S3, rather than running your own distributed file system."
    - "The **Sales Rank Service** runs a two-step MapReduce: sum quantity per `(category, product_id)` over the past week, then re-key by `(category, total)` so the shuffle does a distributed sort. Write the result to a `sales_rank` SQL table indexed on `id`, `category_id` and `product_id`."
    - "Reads go web server, Read API, `sales_rank` table. Serve popular content and its sales rank from a **Memory Cache**, with SQL read replicas behind it."
    - "Name the limits: if the 400 average writes per second reach SQL, they might be tough for one SQL write master-slave, so reach for federation, sharding, denormalization, SQL tuning or some NoSQL. Keep only a recent period in the database and the rest in a data warehouse or the Object Store."
---

## The problem

Scope from the primer's solution:

- **Service** calculates the past week's most popular products by category.
- **User** views the past week's most popular products by category.
- **Service** has high availability.
- Out of scope: the general e-commerce site. Design only the parts that calculate sales rank.

Assumptions it states:

- Traffic is not evenly distributed.
- Items can be in several categories, cannot change categories, and there are no subcategories.
- Results must be updated hourly. More popular products might need updating more often.
- 10 million products, 1,000 categories, 1 billion transactions and 100 billion read requests a month: a 100 to 1 read to write ratio.

The **Sales API** server log files go to a managed **Object Store** such as Amazon S3. The **Sales Rank Service** runs **MapReduce** over those logs:

1. Map each log line from the past week to `(category, product_id), quantity`, then reduce by summing.
2. Re-key as `(category, total), product_id`. The shuffle and sort step then does a distributed sort.

The sorted output goes into a `sales_rank` table (`id`, `category_id`, `total_sold`, `product_id`) in a **SQL Database**, indexed on `id`, `category_id` and `product_id`. Users read it through the web server and a **Read API**, for example `/api/v1/popular?category_id=1234`.

## Estimates

From the solution's "Calculate usage" section:

- **Per transaction:** `created_at` 5 + `product_id` 8 + `category_id` 4 + `seller_id` 8 + `buyer_id` 8 + `quantity` 4 + `total_price` 5 bytes. The solution rounds this to **about 40 bytes**.
- **Storage:** 40 bytes x 1 billion transactions a month = **40 GB of new transaction content per month**, and **1.44 TB in 3 years**. It assumes most are new transactions, not updates.
- **Writes:** 1 billion a month / 2.5 million seconds a month = **400 transactions per second** on average.
- **Reads:** 100 billion a month / 2.5 million = **40,000 read requests per second** on average.

## Picture it

```mermaid
%% alt: Sales API server logs go to an object store; the Sales Rank Service runs MapReduce over them and writes ranked rows to the sales_rank table in a SQL database; separately, a client calls the web server, which forwards to the Read API, which reads the sales_rank table; 40,000 average reads per second straight to the database is the bottleneck the scale step fixes with a memory cache.
flowchart LR
  SA[Sales API servers: log files] e1@--> O[Object Store: S3]:::main
  O e2@--> RS[Sales Rank Service: MapReduce over past week]:::main
  RS e3@-->|ranked rows| DB[SQL Database: sales_rank table]:::main
  C[client] e4@--> W[web server: reverse proxy]:::main
  W e5@--> R[Read API]:::main
  R e6@--> DB
  R e7@-.->|40,000 reads per second on average| X[bottleneck: database takes every read]:::fail
  class e1,e2,e3,e4,e5,e6 mainEdge
  class e7 failEdge
```

## Trade-offs

### Use when

- Popular categories are read far more than they change (100 to 1): serve popular content and its sales rank from a Memory Cache. It also handles uneven traffic and spikes.
- Transaction history keeps growing: keep a limited time period in the database and the rest in a data warehouse such as Amazon Redshift or Google BigQuery, or in the Object Store. S3 handles 40 GB a month comfortably.
- You store raw logs: a managed Object Store saves you running your own distributed file system.

### Avoid when

- You count on one SQL write master-slave: the solution says 400 average writes per second, higher at peak, might be tough for it, and suggests federation, sharding, denormalization or SQL tuning. In this design the transactions land in log files and SQL only gets the hourly batch output, so say which writes you mean if you raise it.
- You count on SQL read replicas alone: with 40,000 average reads per second, they might not handle the cache misses.
- You keep everything in SQL by default: the solution says to consider moving some data to a NoSQL database, and to discuss SQL or NoSQL for the `sales_rank` table.
