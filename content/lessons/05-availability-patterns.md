---
id: availability-patterns
stage: 1
order: 5
kind: concept
title: Availability patterns
minutes: 30
summary: Keep serving when a machine dies, with fail-over and replication, and do the nines math.
primer:
  - label: Availability patterns
    url: https://github.com/donnemartin/system-design-primer#availability-patterns
  - label: Fail-over
    url: https://github.com/donnemartin/system-design-primer#fail-over
  - label: Replication
    url: https://github.com/donnemartin/system-design-primer#replication
  - label: Availability in numbers
    url: https://github.com/donnemartin/system-design-primer#availability-in-numbers
recall:
  - id: active-passive
    q: How does active-passive fail-over work?
    a: Heartbeats pass between the active and the passive server on standby. If the heartbeat stops, the passive server takes over the active's IP address and resumes service. Only the active server handles traffic.
  - id: active-active
    q: In active-active, what has to know about both servers?
    a: Both servers handle traffic and share the load. Public-facing servers need DNS to know both public IPs. Internal-facing servers need application logic that knows both.
  - id: hot-cold
    q: What decides how long downtime lasts in active-passive?
    a: Whether the passive server is already running in hot standby or must start up from cold standby.
  - id: failover-cost
    q: What are the disadvantages of fail-over?
    a: More hardware and more complexity. Data can be lost if the active system fails before new writes reach the passive one.
  - id: nines-math
    q: Two components are each 99.9% available. What is the total in sequence and in parallel?
    a: In sequence, multiply, giving about 99.8%. In parallel, use 1 minus (1 - A1)(1 - A2), giving 99.9999%.
interview:
  prompt: "Each server is 99.9% available. You need 99.99%. What do you do?"
  points:
    - Four 9s (99.99%) allows only about 52 minutes of downtime a year, so no single point of failure.
    - Put two servers in parallel. On paper, availability goes up from 99.9% each to 99.9999% for the pair. That assumes the servers fail independently, so say so. The failure detector and failover path sit in sequence with the pair and lower the real total (own inference).
    - Choose active-passive (a standby takes over the IP on missed heartbeats) or active-active (both serve traffic). In active-passive, hot standby (already running) means shorter downtime than cold standby (must start up).
    - Say the cost. Fail-over adds hardware and complexity, and data can be lost if the active fails before replicating.
    - Remember that components in sequence multiply and lower availability, so every extra dependency in the request path hurts.
---

## Idea

High availability means the service stays up when machines fail. The primer names two complementary patterns: **fail-over** and **replication**.

**Fail-over** has two forms.

- **Active-passive:** heartbeats flow between the active server and a standby. If they stop, the passive server takes over the active's IP address and resumes service. Only the active server handles traffic. How long the takeover takes depends on whether the passive server is already running in hot standby or must start from cold standby.
- **Active-active:** both servers handle traffic and share the load. Something must know about both: DNS for public-facing servers, application logic for internal ones. The primer calls active-passive "master-slave failover" and active-active "master-master failover".

Fail-over adds hardware and complexity. It can lose data if the active server dies before new writes reach the passive one. **Replication** keeps copies of data on more than one machine.

Availability is measured in 9s. Three 9s (99.9%) allows about 8h 45min of downtime a year. Four 9s (99.99%) allows about 52 minutes a year.

Components in **sequence** multiply: two at 99.9% give about 99.8%. Components in **parallel** improve: two at 99.9% give 99.9999%, on paper. The formula assumes the components fail independently.

## Picture it

```mermaid
%% alt: Clients send traffic to the active server while heartbeats pass to the passive standby; if the active server fails and the heartbeat stops, the passive server takes over its IP address and serves traffic.
flowchart LR
  C[clients] e1@--> A[active server]:::main
  A e2@-->|heartbeat| P[passive server on standby]:::main
  A e3@-.->|fails: heartbeat stops| X[active down]:::fail
  C e4@-->|same IP, now answered by| P
  class e1,e2,e4 mainEdge
  class e3 failEdge
```

## Trade-offs

### Use when

- Active-passive: short downtime during takeover is acceptable and you want one box idle as insurance. Hot standby shortens that downtime (primer).
- Active-active: you also want the second server's capacity, and DNS or app logic can spread traffic across both.
- Parallel components: you must beat what one part offers, and the parts fail independently.

### Avoid when

- You chain many components in sequence: total availability is the product, so it only drops.
- The standby is cold and the requirement is four 9s: about 52 minutes a year does not allow a slow start (own inference).
- You ignore replication lag: data written to the active but not yet replicated can be lost on failover.
