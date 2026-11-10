---
# fixture: warning: `## Idea` longer than 250 words
id: load-balancers
stage: 2
order: 8
kind: concept
title: Load balancers
minutes: 30
summary: How one address spreads traffic across many servers, and routes around the ones that die.
primer:
  - label: Load balancer
    url: https://github.com/donnemartin/system-design-primer#load-balancer
  - label: Layer 4 load balancing
    url: https://github.com/donnemartin/system-design-primer#layer-4-load-balancing
  - label: Layer 7 load balancing
    url: https://github.com/donnemartin/system-design-primer#layer-7-load-balancing
  - label: Horizontal scaling
    url: https://github.com/donnemartin/system-design-primer#horizontal-scaling
links:   # outside link, not yet opened: the Stage 2 ticket must open it or remove it
  - label: NGINX HTTP load balancing
    url: https://docs.nginx.com/nginx/admin-guide/load-balancer/http-load-balancer/
recall:
  - id: two-jobs
    q: What two jobs does a load balancer do?
    a: Spread requests across servers, and route around unhealthy ones using health checks.
  - id: l4-vs-l7
    q: Layer 4 vs layer 7 balancing. What can each one see?
    a: Layer 4 sees IPs and ports only. Layer 7 reads the request (URL, headers, cookies), so it can route by content.
  - id: lb-spof
    q: How do you stop the load balancer being a single point of failure?
    a: Run two or more in active-passive or active-active mode, with failover between them.
  - id: algorithms
    q: Name two ways a load balancer picks a server.
    a: Any two of random, least loaded, session or cookies, round robin, or weighted round robin.
interview:
  prompt: "We expect 10k requests a second. How do you keep the web tier up if one server dies?"
  points:
    - Put a load balancer in front of a pool of stateless web servers.
    - Health checks take a dead server out of rotation.
    - Choose layer 4 for speed or layer 7 to route by URL or cookie.
    - Run the balancer itself in a redundant pair so it is not a single point of failure.
    - Keep session state out of the web servers so any server can take any request.
---

## Idea

A load balancer sits in front of your servers and spreads incoming requests across them. Clients talk to one address. The balancer picks a healthy server for each request.

That lets you add servers to scale out, and it stops sending traffic to a server that dies. It can also end TLS, so servers don't each decrypt, and keep a user on the same server when needed (sticky sessions).

This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words. This sentence pads the Idea section well past the limit of words.

## Picture it

```mermaid
%% alt: Three clients send requests to one load balancer, which forwards them to two healthy servers; a third server fails its health check and gets no traffic.
flowchart LR
  C1[client] --> LB
  C2[client] --> LB
  C3[client] --> LB
  LB[load balancer]:::main
  LB e1@--> S1[server]
  LB e2@--> S2[server]
  LB e3@-.-> S3[server: health check fails]:::fail
  class e1,e2 mainEdge
  class e3 failEdge
```

## Trade-offs

### Use when

- Traffic is too much for one server.
- You need no single point of failure in the app tier.
- You want rolling deploys: drain one server at a time.

### Avoid when

- One server is plenty: a balancer adds a hop and a bill.
- The balancer itself has no replica: now it is the single point of failure.
- Servers keep session state locally: sticky sessions hide the problem.
