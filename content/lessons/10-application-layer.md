---
id: application-layer
stage: 2
order: 10
kind: concept
title: Application layer, microservices, service discovery
minutes: 30
summary: Split the web tier from the app tier, when small services help, and how services find each other.
primer:
  - label: Application layer
    url: https://github.com/donnemartin/system-design-primer#application-layer
  - label: Microservices
    url: https://github.com/donnemartin/system-design-primer#microservices
  - label: Service discovery
    url: https://github.com/donnemartin/system-design-primer#service-discovery
links:
  - label: Martin Fowler, Microservices
    url: https://martinfowler.com/articles/microservices.html
recall:
  - id: why-split
    q: Why separate the web layer from the application layer?
    a: You can scale and configure each layer independently. Adding a new API means adding application servers, without necessarily adding web servers.
  - id: microservices-def
    q: What is a microservice?
    a: One of a suite of independently deployable, small, modular services. Each runs a unique process and talks through a well-defined, lightweight mechanism to serve a business goal.
  - id: discovery-job
    q: What problem does service discovery solve?
    a: It helps services find each other by keeping track of registered names, addresses and ports. Health checks verify a service is working.
  - id: micro-cost
    q: What is the cost of microservices?
    a: They need a different approach to architecture, operations and process than a monolith, and add complexity in deployments and operations.
interview:
  prompt: "Our web app is growing and a team wants to split it into services. How would you structure the tiers, when do small services help, how do they find each other, and what does it cost?"
  points:
    - Ask whether the team and process are ready for loosely coupled services, since they need a different approach from a monolith.
    - Separate web servers from application servers so each tier scales and is configured on its own.
    - Split by business goal (for example Pinterest user profile, follower, feed, search, photo upload).
    - Small services owned by small teams can plan more aggressively for rapid growth.
    - The cost is that deployments and operations get more complex than a monolith.
    - Services need service discovery (Consul, Etcd, Zookeeper) with health checks so they can find each other.
---

## Idea

Separate the web layer from the application layer (also called the platform layer) and you can scale and configure each on its own. Adding a new API means adding application servers, not necessarily more web servers. Workers in the application layer also help enable asynchronism.

The single responsibility principle favours small, autonomous services that work together. **Microservices** push this further: a suite of independently deployable, small, modular services, each running its own process and talking through a well-defined, lightweight mechanism to serve a business goal. Pinterest might have user profile, follower, feed, search and photo upload services.

With many services, how does one find another? **Service discovery** (Consul, Etcd, Zookeeper) keeps track of registered names, addresses and ports. Health checks, often an HTTP endpoint, confirm a service is working.

## Picture it

```mermaid
%% alt: A web server passes a request to the feed service, which asks service discovery for the profile service's address and calls it; each service registers its name, address and port with service discovery; a failed health check flags a service as unhealthy.
flowchart LR
  W[web server] e1@--> F[feed service]:::main
  F e2@--> R[service discovery]
  R e3@--> F
  F e4@--> P[profile service]
  P e5@-->|registers name, address, port| R
  R e6@-.->|health check fails: service flagged unhealthy| X[unhealthy service]:::fail
  class e1,e2,e3,e4,e5 mainEdge
  class e6 failEdge
```

## Trade-offs

### Use when

- Layers or features need to scale and be configured independently.
- Small teams own small services and need to plan for rapid growth.
- Services must find each other as they register.

### Avoid when

- A monolith still fits: microservices add deployment and operations complexity.
- Your team and process are not ready for loosely coupled services, which need a different approach from a monolith.
