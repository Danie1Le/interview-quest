---
id: scale-on-aws
stage: 8
order: 30
kind: design
title: Scale to millions of users on AWS
minutes: 45
summary: Grow one box into a system for 10 million users, adding a component only when a measured bottleneck asks for it.
primer:
  - label: "Question: Design a system that scales to millions of users on AWS"
    url: https://github.com/donnemartin/system-design-primer#design-a-system-that-scales-to-millions-of-users-on-aws
  - label: Scaling AWS solution
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/scaling_aws/README.md
  - label: "Scaling AWS solution: Calculate usage"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/scaling_aws/README.md#calculate-usage
  - label: "Scaling AWS solution: Scale the design"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/scaling_aws/README.md#step-4-scale-the-design
  - label: Horizontal scaling
    url: https://github.com/donnemartin/system-design-primer#horizontal-scaling
recall:
  - id: loop
    q: What is the loop the solution repeats at every step?
    a: 1) Benchmark or load test, 2) profile for bottlenecks, 3) address the bottlenecks while weighing alternatives and trade-offs, 4) repeat.
  - id: vertical-limits
    q: The single box is scaled vertically. What goes wrong with that?
    a: It can get very expensive, it has no redundancy or failover, and it does not let you scale the MySQL database and the web server independently.
  - id: first-split
    q: Load grows on the single box. What are the first two things the solution moves off it, and what do they cost?
    a: Static content (user files, JS, CSS, images, videos) moves to an object store such as S3, and MySQL moves to its own box, for example on RDS. Costs are more complexity, web server changes to point at the new parts, more security work, and possibly higher AWS costs, weighed against running similar systems yourself.
  - id: stateless
    q: Why does the solution move session data from the web servers into a memory cache?
    a: The web servers become stateless, which allows autoscaling.
  - id: estimates
    q: 1 billion writes a month at 1 KB each, and 100 billion reads a month. New content per month and over 3 years, and requests per second?
    a: 1 TB of new content a month (1 KB x 1 billion), 36 TB in 3 years. About 400 writes and 40,000 reads per second on average.
interview:
  prompt: "You run a web app on one server. Walk me from 1 user to 10 million users: 1 billion writes and 100 billion reads a month, 1 KB per write, and the data is relational."
  points:
    - "Start with one box: web server and MySQL on one EC2 instance, an Elastic IP and DNS such as Route 53. Scale vertically and watch metrics, and say that this has no failover."
    - "Name the loop: benchmark, profile, fix the bottleneck, repeat. Do not jump straight to the final design. You might need only one or two fixes per step."
    - "First splits: static content to an object store such as S3, and MySQL to its own box. Then a load balancer and several web servers across availability zones, MySQL master-slave failover, web servers split from application servers, and a CDN."
    - "Read-heavy at 100 to 1 and 40,000 reads per second: put hot data and sessions in a memory cache so web servers are stateless and can autoscale, and add MySQL read replicas."
    - "At full size, 400 average writes per second might be tough for one write master: use federation, sharding, denormalization, SQL tuning or a NoSQL store. Keep old data in a warehouse, and move slow work to queues and workers."
---

## The problem

Scope from the primer's solution:

- **User** makes a read or write request. The service processes it, stores user data and returns results.
- **Service** must grow from a few users to millions.
- **Service** has high availability.

Assumptions it states:

- Traffic is not evenly distributed, and the data is relational.
- Scale from 1 user to tens of millions. The solution names each jump Users+, Users++, Users+++ and so on.
- At full size: 10 million users, 1 billion writes and 100 billion reads a month (100 to 1), 1 KB of content per write.

The point is the method, not the end state. At every step the solution repeats: **benchmark or load test, profile for bottlenecks, address them while weighing alternatives and trade-offs, repeat**. It warns against jumping straight to the final design.

AWS details are not required unless you have an AWS background or the role asks for it. The solution says much of it applies outside AWS. The AWS names here (EC2, S3, RDS, ELB, CloudFront, ElastiCache, Redshift, DynamoDB, SQS) are examples of a server, object store, managed database, load balancer, CDN, memory cache, data warehouse, NoSQL store and queue.

## Estimates

From the solution's "Calculate usage" section:

- **Storage:** 1 KB per write x 1 billion writes a month = **1 TB of new content per month**, and **36 TB in 3 years**. It assumes most writes are new content, not updates.
- **Writes:** 1 billion a month / 2.5 million seconds a month = **400 writes per second** on average.
- **Reads:** 100 billion a month / 2.5 million = **40,000 reads per second** on average.

## Picture it

```mermaid
%% alt: Six stages in order: one box with web server and MySQL; Users+ moves static content to an object store and MySQL to its own box; Users++ adds a load balancer, more web servers, MySQL failover, a separate app tier and a CDN; Users+++ adds a memory cache and read replicas; Users++++ adds autoscaling and monitoring; Users+++++ adds a data warehouse, SQL scaling patterns or NoSQL, and queues with workers. The single box has no redundancy or failover.
flowchart TB
  S0[1 user: one EC2 box with web server and MySQL, Elastic IP, DNS]:::main
  S1[Users+: static content to S3, MySQL to its own box, VPC]:::main
  S2[Users++: load balancer, web servers across zones, MySQL master-slave failover, app tier, CDN]:::main
  S3[Users+++: memory cache for hot data and sessions, MySQL read replicas]:::main
  S4[Users++++: autoscaling, automated DevOps, monitoring]:::main
  S5[Users+++++: data warehouse, federation or sharding or NoSQL, queues and workers]:::main
  S0 e1@-->|MySQL uses more memory and CPU, disk fills, vertical scaling gets expensive| S1
  S1 e2@-->|one web server bottlenecks at peak, want redundancy| S2
  S2 e3@-->|100 to 1 reads slow the database| S3
  S3 e4@-->|spikes in US business hours, cut cost| S4
  S4 e5@-->|growth toward 10 million users| S5
  S0 e6@-.-> X[single box: no redundancy or failover]:::fail
  class e1,e2,e3,e4,e5 mainEdge
  class e6 failEdge
```

## Trade-offs

### Use when

- Benchmarks and profiling point at one bottleneck: add only the fix for it. At each step the solution says you might need only one or two of the techniques.
- Reads dominate at 100 to 1: first try configuring the MySQL database's own cache, then add a memory cache, with read replicas to take load off the write master.
- Load follows a daily pattern, such as US business hours: autoscaling groups with a min and max size, triggered by time of day or by CPU, latency or network metrics, keep up with spikes and power down unused servers.
- Work does not need to happen in real time: put it on a queue for workers, as in the solution's photo upload and thumbnail example.

### Avoid when

- You keep scaling the single box vertically: it gets very expensive, has no redundancy or failover, and cannot scale the database and web server separately.
- You jump to the final design: each split adds complexity, security work and possibly AWS cost, so add it only when a measured bottleneck asks for it.
- You expect autoscaling to react at once: the solution warns it can take time to scale up or down, and that it adds complexity.
