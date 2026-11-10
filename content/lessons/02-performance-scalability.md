---
id: performance-scalability
stage: 1
order: 2
kind: concept
title: Performance, scalability, latency, throughput
minutes: 20
summary: Slow for one user or slow under load? Two different problems, two different fixes.
primer:
  - label: "System design topics: start here"
    url: https://github.com/donnemartin/system-design-primer#system-design-topics-start-here
  - label: Performance vs scalability
    url: https://github.com/donnemartin/system-design-primer#performance-vs-scalability
  - label: Latency vs throughput
    url: https://github.com/donnemartin/system-design-primer#latency-vs-throughput
recall:
  - id: perf-vs-scale
    q: How do you tell a performance problem from a scalability problem?
    a: Performance problem, the system is slow for a single user. Scalability problem, it is fast for a single user but slow under heavy load.
  - id: scalable-def
    q: When is a service scalable?
    a: When adding resources increases performance in proportion. That can mean serving more units of work, or handling larger units of work such as a growing dataset.
  - id: latency-def
    q: Define latency and throughput.
    a: Latency is the time to perform one action or produce one result. Throughput is the number of such actions or results per unit of time.
  - id: aim
    q: What should you aim for, latency or throughput?
    a: Maximal throughput with acceptable latency.
interview:
  prompt: "Our page loads quickly for a single tester, but is slow when thousands of users arrive. Is this a performance or a scalability problem, and what is your first move?"
  points:
    - It is a scalability problem. It is fast for one user and slow under heavy load.
    - A performance problem would be slow even for a single user.
    - A scalable design gets proportionally more done when you add resources, so check that the design lets you add them.
    - "First move: find the bottlenecks, then consider a load balancer, horizontal scaling, caching or sharding, and say what each costs (primer, step 4 of the approach)."
    - State the goal as maximal throughput with acceptable latency.
---

## Idea

Two words get mixed up. They describe different failures.

- **Performance problem:** the system is slow for a single user.
- **Scalability problem:** the system is fast for a single user but slow under heavy load.

A service is **scalable** if adding resources raises performance in proportion. Usually that means serving more units of work. It can also mean handling larger units of work, such as when a dataset grows.

Two measures describe speed. **Latency** is the time to perform one action or produce one result. **Throughput** is how many such actions or results you finish per unit of time.

The primer's rule of thumb: aim for maximal throughput with acceptable latency.

## Picture it

```mermaid
%% alt: One user gets a fast reply from a single server, but heavy load overwhelms that same server and requests are slow; with a second server added, heavy load is shared between two servers.
flowchart LR
  U1[one user] e1@--> S1[one server: fast]:::main
  H1[heavy load] e2@--> S2[same single server: slow]:::fail
  H2[heavy load] e3@--> A[server A]:::main
  H2 e4@--> B[server B]:::main
  class e1,e3,e4 mainEdge
  class e2 failEdge
```

## Trade-offs

### Use when

- Users say it is slow even when alone: treat it as a performance problem and look at the work done per request (own advice, not from the primer).
- It is fast for one user but slow at peak: treat it as a scalability problem and add resources.
- You need a goal for tuning: maximal throughput with acceptable latency.

### Avoid when

- One user already sees slow responses: more servers will not help that user, so look at the work done per request first.
- It is fast alone but slow at peak: do not just micro-optimize one request, check that adding servers actually raises throughput (the "scalable" definition).
- You chase the lowest possible latency regardless of throughput: the aim is acceptable latency.
