---
id: mint
stage: 7
order: 26
kind: design
title: Mint.com
minutes: 45
summary: A write-heavy service where a queue feeds a pipeline that pulls, categorizes and budgets each user's transactions.
primer:
  - label: Design Mint.com
    url: https://github.com/donnemartin/system-design-primer#design-mintcom
  - label: Mint solution
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/mint/README.md
  - label: "Mint solution: Calculate usage"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/mint/README.md#calculate-usage
  - label: "Mint solution: Service extracts transactions from the account"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/mint/README.md#use-case-service-extracts-transactions-from-the-account
  - label: "Mint solution: Service recommends a budget"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/mint/README.md#use-case-service-recommends-a-budget
  - label: "Mint solution: Step 4, Scale the design"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/mint/README.md#step-4-scale-the-design
recall:
  - id: when-extract
    q: In which three cases does the service extract transactions from an account?
    a: When the user first links the account, when the user manually refreshes it, and automatically each day for users active in the past 30 days.
  - id: pipeline
    q: Walk through the extraction pipeline after the Accounts API gets a request.
    a: The Accounts API puts a job on a queue. The Transaction Extraction Service pulls it, extracts the account's transactions from the financial institution and stores them as raw log files in the object store. It uses the Category Service to categorize each transaction and the Budget Service to total monthly spending by category. It updates the SQL `transactions` and `monthly_spending` tables, and tells the user through the Notification Service.
  - id: why-queue
    q: Why put extraction behind a queue, and what does it cost?
    a: Extracting transactions could take a while, so it runs asynchronously. The cost is additional complexity.
  - id: categorize
    q: How does the Category Service pick a category for a seller?
    a: "A seller-to-category dictionary seeded with the most popular sellers: about 12 MB for 50,000 sellers at under 255 bytes each. For sellers not in it, use the manual overrides users make (crowdsourcing), with a heap to look up the top override per seller."
  - id: budget-storage
    q: How do you avoid storing 100 million budget items?
    a: Start every user on a generic budget template that sets category amounts by income tier. Store only the categories a user overrides, in a `budget_overrides` table.
interview:
  prompt: "Design Mint.com. Users link their financial accounts; you pull transactions daily, categorize them and warn users when they near their budget. Walk me through it."
  points:
    - "Scope: connect an account; extract transactions daily; categorize with manual override; monthly spending by category; recommend a budget and notify when near or over it. Assume daily updates only for users active in the past 30 days and that notifications need not be instant."
    - "Numbers: 5 billion transactions a month is about 2,000 writes a second; 500 million reads is about 200 a second. Write heavy, 10:1. At about 50 bytes a transaction that is 250 GB a month, 9 TB in 3 years."
    - "Pipeline: the Accounts API queues a job. The Transaction Extraction Service pulls it, fetches transactions, keeps raw logs in the object store, categorizes them, has the Budget Service total spending, and writes `transactions` and `monthly_spending` rows in SQL, indexed by `user_id`."
    - "Categories: a seller-to-category map (about 12 MB for 50,000 sellers) plus crowdsourced user overrides for unknown sellers."
    - "Budgets: a template by income tier, storing only overrides. Monthly totals come from SQL queries or from MapReduce over the raw transaction files, which reduces database load. The Budget Service notifies users near or over budget."
    - "Scale: a memory cache (cache-aside) and read replicas for reads. 2,000 writes a second might be tough for one SQL write master-slave, so consider federation or sharding, and keep only a month of transactions in SQL."
---

## The problem

Design Mint.com: users connect financial accounts, and the service pulls their transactions, categorizes them and tracks spending against a budget.

**In scope** (the primer's choice of use cases):

- User connects to a financial account.
- Service extracts transactions from the account. It updates daily and categorizes transactions; the user can override a category by hand, and there is no automatic re-categorization. It analyzes monthly spending by category.
- Service recommends a budget. Users can also set one by hand. It sends notifications when spending approaches or exceeds the budget.
- Service has high availability.

**Out of scope**: additional logging and analytics.

**Assumptions**:

- Traffic is not evenly distributed.
- Automatic daily updates apply only to users active in the past 30 days.
- Adding or removing financial accounts is relatively rare.
- Budget notifications do not need to be instant.
- The seller determines a transaction's category.

Unlike Pastebin, this one is write heavy: users make transactions daily, but few visit the site daily.

## Estimates

Ask first whether the interviewer wants these. Inputs from the primer:

- 10 million users, with 10 budget categories each: 100 million budget items.
- 50,000 sellers.
- 30 million financial accounts.
- 5 billion transactions a month.
- 500 million read requests a month.
- 10:1 write to read ratio.

Size per transaction: `user_id` 8 bytes, `created_at` 5 bytes, `seller` 32 bytes, `amount` 5 bytes. Total about 50 bytes.

Derived:

- **250 GB of new transaction content a month** (50 bytes x 5 billion), **9 TB in 3 years**, assuming most are new transactions, not updates.
- **2,000 transactions a second** on average (5 billion a month, at 400 a second per billion a month).
- **200 read requests a second** on average (500 million a month).
- **About 12 MB** for a seller-to-category dictionary: 50,000 sellers at under 255 bytes each (from the Category Service section).

## Picture it

```mermaid
%% alt: The primer's high level design. The client sends requests to a web server, which forwards them to the Accounts API. The Accounts API saves account info in SQL and puts an extraction job on a queue. The Transaction Extraction Service pulls the job, stores raw transaction logs in the object store, uses the Category Service to categorize transactions and the Budget Service to total monthly spending, writes the results to SQL, and tells the user through the Notification Service. The Budget Service also uses the Notification Service when a user nears or exceeds a budget.
flowchart LR
  C[client] e1@--> W[web server]:::main
  W e2@--> AA[Accounts API]:::main
  AA -->|new account info| DB[(SQL database)]
  AA e3@-->|extraction job| Q[queue]:::main
  Q e4@--> TE[Transaction Extraction Service]:::main
  TE e5@-->|raw log files| OS[(object store)]:::main
  TE e6@-->|categorize each transaction| CS[Category Service]:::main
  TE e7@-->|monthly spending by category| BS[Budget Service]:::main
  TE e8@-->|transactions and monthly_spending tables| DB
  BS -->|nearing or over budget| NS[Notification Service]
  TE -->|transactions done| NS
  class e1,e2,e3,e4,e5,e6,e7,e8 mainEdge
```

## Trade-offs

### Use when

- Extracting transactions could take a while: do it asynchronously through a queue, and accept the additional complexity.
- Monthly totals would put load on the database: run MapReduce jobs on the raw transaction files to categorize and total spending. Re-run the analysis when a user changes a category.
- You do not want to store 100 million budget items: start from a generic template by income tier and store only the categories users override.
- Users read summaries and recent transactions: put sessions, totals by category and recent transactions in a memory cache, filled cache-aside. Serve static content from the object store through the CDN.

### Avoid when

- 2,000 writes a second on average go to one SQL write master-slave: that might be tough. Consider federation, sharding, denormalization or SQL tuning, or move some data to NoSQL.
- You keep every transaction in SQL: store only a month there and the rest in a data warehouse or the object store. `monthly_spending` can move to a separate analytics database such as Amazon Redshift or Google BigQuery.
- You refresh every account every day: limit automatic updates to users active in the past 30 days.
