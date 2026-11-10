---
id: load-balancers
stage: 2
order: 8
kind: concept
title: Load balancers
minutes: 30
summary: How one address spreads traffic across many servers, and routes around the ones that are unhealthy.
primer:
  - label: Load balancer
    url: https://github.com/donnemartin/system-design-primer#load-balancer
  - label: Layer 4 load balancing
    url: https://github.com/donnemartin/system-design-primer#layer-4-load-balancing
  - label: Layer 7 load balancing
    url: https://github.com/donnemartin/system-design-primer#layer-7-load-balancing
  - label: Horizontal scaling
    url: https://github.com/donnemartin/system-design-primer#horizontal-scaling
links:
  - label: NGINX HTTP load balancing
    url: https://docs.nginx.com/nginx/admin-guide/load-balancer/http-load-balancer/
recall:
  - id: what-it-does
    q: What is a load balancer effective at?
    a: Preventing requests from going to unhealthy servers, preventing overloaded resources, and helping to eliminate a single point of failure.
  - id: l4-vs-l7
    q: Layer 4 vs layer 7 balancing. What can each one see?
    a: Layer 4 sees source and destination IPs and ports, not the packet contents. Layer 7 sees the application layer, including headers, message and cookies, so it can route by content.
  - id: lb-spof
    q: How do you stop the load balancer being a single point of failure?
    a: Set up multiple load balancers, in active-passive or active-active mode.
  - id: stateless-servers
    q: Why should servers behind a load balancer be stateless?
    a: Any server must be able to take any request. Keep sessions in a central store such as a database or a persistent cache (Redis, Memcached), not on the servers.
interview:
  prompt: "We expect heavy traffic. How do you keep the web tier up if one server dies?"
  points:
    - Put a load balancer in front of several cloned, stateless web servers.
    - It stops sending requests to unhealthy servers, so one failure does not take the site down.
    - Layer 4 needs less time and compute, at the cost of flexibility, though the gap can be small on modern hardware. Layer 7 can route by content such as video traffic to video servers.
    - Run multiple load balancers (active-passive or active-active) so the balancer is not a single point of failure.
    - Keep sessions in a central store, and note downstream caches and databases must handle more connections as servers scale out.
---

## Idea

A load balancer sits in front of your servers and distributes incoming client requests across them, then returns each server's response to the right client. Clients send requests to the load balancer.

It keeps requests away from unhealthy servers, stops any one server being overloaded, and helps remove a single point of failure. That lets you scale horizontally: add cheap commodity machines instead of buying a bigger one.

It can also do SSL termination, so your servers do not each decrypt traffic, and session persistence, which sends a client back to the same server using cookies.

How it picks a server can be random, least loaded, session/cookies, or round robin (weighted or not). A layer 4 balancer decides from IPs and ports. A layer 7 balancer reads the message too.

## Picture it

```mermaid
%% alt: Three clients send requests to one load balancer, which forwards them to two healthy servers; a third unhealthy server gets no traffic.
flowchart LR
  C1[client] --> LB
  C2[client] --> LB
  C3[client] --> LB
  LB[load balancer]:::main
  LB e1@--> S1[server]
  LB e2@--> S2[server]
  LB e3@-.->|no requests sent| S3[unhealthy server]:::fail
  class e1,e2 mainEdge
  class e3 failEdge
```

## Trade-offs

### Use when

- Traffic is too much for one server and you want to scale out on commodity machines.
- You need no single point of failure in the app tier.
- You want to route by content (layer 7), for example video traffic to video servers.

### Avoid when

- One server is plenty: a load balancer adds complexity.
- It is under-resourced or misconfigured: it becomes the performance bottleneck.
- You run only one balancer: it is itself a single point of failure, and more balancers add more complexity.
