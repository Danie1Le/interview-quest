---
id: reverse-proxy
stage: 2
order: 9
kind: concept
title: Reverse proxy
minutes: 25
summary: A front door web server that hides your backends, and how it differs from a load balancer.
primer:
  - label: Reverse proxy (web server)
    url: https://github.com/donnemartin/system-design-primer#reverse-proxy-web-server
  - label: Load balancer vs reverse proxy
    url: https://github.com/donnemartin/system-design-primer#load-balancer-vs-reverse-proxy
recall:
  - id: what-is-rp
    q: What is a reverse proxy?
    a: A web server that centralizes internal services and gives the public a unified interface. It forwards a client's request to a server that can fulfil it and returns that server's response.
  - id: rp-benefits
    q: Name three benefits a reverse proxy can give.
    a: Any three of security (hide backends, blacklist IPs, limit connections per client), scalability and flexibility, SSL termination, compression, caching, serving static content.
  - id: lb-vs-rp
    q: When is a load balancer useful and when is a reverse proxy useful?
    a: A load balancer helps when you have multiple servers, often doing the same job. A reverse proxy helps even with just one web or app server.
  - id: rp-spof
    q: What is the downside of adding a reverse proxy?
    a: More complexity, and a single reverse proxy is a single point of failure. Adding more (failover) increases complexity further.
interview:
  prompt: "You have one app server. Would you still put something in front of it? What?"
  points:
    - Yes, a reverse proxy helps even with one server.
    - It hides backend details and can blacklist IPs or limit connections per client.
    - It can end SSL, compress responses, cache, and serve static content directly.
    - Clients see only its IP, so you can later scale or reconfigure the servers behind it.
    - Tools like NGINX and HAProxy do both layer 7 reverse proxying and load balancing, but a single proxy is a single point of failure.
---

## Idea

A reverse proxy is a web server that sits in front of your internal servers and gives the public one unified interface. A client's request goes to the proxy, which forwards it to a server that can fulfil it, then returns that server's response.

Because clients only see the proxy's IP, you can scale servers or change their configuration behind it. It can also hide information about backends, blacklist IPs, limit connections per client, end SSL, compress responses, return cached responses, and serve static files directly.

How is that different from a load balancer? A load balancer is for spreading requests across multiple servers that serve the same function. A reverse proxy is useful even with a single server. In practice NGINX and HAProxy can do both at layer 7.

## Picture it

```mermaid
%% alt: A client sends a request to a reverse proxy, which forwards it to a backend server and returns the response; if the only proxy goes down, clients cannot reach the backend.
flowchart LR
  C[client] e1@--> RP[reverse proxy]:::main
  RP e2@--> B[backend server]
  B e3@--> RP
  RP e4@--> C
  RP e5@-.-> X[proxy down: single point of failure]:::fail
  class e1,e2,e3,e4 mainEdge
  class e5 failEdge
```

## Trade-offs

### Use when

- You want one public face that hides backend details and limits abusive clients.
- You want SSL termination, compression, caching or static files handled in one place.
- You have a single server today but want to scale or reconfigure the servers later while clients only see the proxy's IP.

### Avoid when

- The extra complexity buys you nothing yet.
- You run a single proxy with no failover: it is a single point of failure.
