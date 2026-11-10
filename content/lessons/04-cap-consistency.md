---
id: cap-consistency
stage: 1
order: 4
kind: concept
title: CAP theorem and consistency patterns
minutes: 30
summary: When the network splits, pick correct-but-maybe-down or up-but-maybe-stale, and name the consistency level.
primer:
  - label: Availability vs consistency
    url: https://github.com/donnemartin/system-design-primer#availability-vs-consistency
  - label: CAP theorem
    url: https://github.com/donnemartin/system-design-primer#cap-theorem
  - label: CP - consistency and partition tolerance
    url: https://github.com/donnemartin/system-design-primer#cp---consistency-and-partition-tolerance
  - label: AP - availability and partition tolerance
    url: https://github.com/donnemartin/system-design-primer#ap---availability-and-partition-tolerance
  - label: Consistency patterns
    url: https://github.com/donnemartin/system-design-primer#consistency-patterns
  - label: Weak consistency
    url: https://github.com/donnemartin/system-design-primer#weak-consistency
  - label: Eventual consistency
    url: https://github.com/donnemartin/system-design-primer#eventual-consistency
  - label: Strong consistency
    url: https://github.com/donnemartin/system-design-primer#strong-consistency
recall:
  - id: cap-three
    q: What are the three CAP guarantees?
    a: Consistency, every read receives the most recent write or an error. Availability, every request receives a response, with no promise it is the latest version. Partition tolerance, the system keeps operating despite network failures that split it.
  - id: why-p
    q: Why do you end up choosing between C and A rather than any two of three?
    a: Networks are not reliable, so you must support partition tolerance. The real choice is consistency or availability.
  - id: cp-vs-ap
    q: What does a CP system do during a partition, and what does an AP system do?
    a: CP waits for the partitioned node, which may end in a timeout error. AP returns the most readily available version, which may not be the latest, and syncs writes after the partition heals.
  - id: three-levels
    q: Name the three consistency patterns and how each replicates.
    a: Weak, reads may or may not see a write (best effort). Eventual, reads will eventually see it, replicated asynchronously. Strong, reads see it right after, replicated synchronously.
  - id: pick-level
    q: Give a system or use case for each consistency pattern.
    a: Weak, memcached, and real time uses like VoIP or multiplayer games. Eventual, DNS and email. Strong, file systems and RDBMSes, for systems that need transactions.
interview:
  prompt: "Would you make a bank balance store CP or AP? What about a social feed? Name the consistency level."
  points:
    - CAP says a distributed system cannot guarantee all of consistency, availability and partition tolerance. Partitions will happen, so you choose C or A.
    - "Example reasoning (not from the primer): a bank balance needs atomic reads and writes, so lean CP, and accept that some requests may time out during a partition."
    - "Example reasoning (not from the primer): a social feed can show slightly old data and should keep working, so lean AP. Hedge: it depends on the requirement; if the feed must never show an error, AP."
    - Say what the user sees in each case. CP gives an error or a wait. AP gives a possibly stale answer.
    - "Keep two choices apart: CP or AP is behaviour during a partition, strong or eventual is how replication works (synchronous for strong, asynchronous for eventual)."
---

## Idea

You keep several copies of data on different machines. If the network between them breaks, two copies can no longer talk. CAP says you cannot have everything.

- **Consistency:** every read receives the most recent write, or an error.
- **Availability:** every request gets a response, but it may not be the latest version.
- **Partition tolerance:** the system keeps working despite network failures that split it.

Networks are not reliable, so you must support partition tolerance. Your real choice is between consistency and availability.

- **CP:** waits for the cut-off node, so it may return a timeout error. Good when you need atomic reads and writes.
- **AP:** answers with whatever version the node has on hand, which may be stale, and syncs writes after the partition heals. Good when eventual consistency is fine.

Consistency has levels. **Weak:** a read may or may not see a write. **Eventual:** reads will eventually see it, replicated asynchronously. **Strong:** reads see it, replicated synchronously.

## Picture it

```mermaid
%% alt: A client writes to node A, but the link between node A and node B is cut; a CP system makes node B return an error or wait, while an AP system lets node B answer with older data.
flowchart LR
  W[client write] e1@--> A[node A: new value]:::main
  A e2@-.->|network partition| B[node B: old value]:::fail
  R[client read] e3@--> B
  B e4@-->|CP: error or timeout| CP[consistent, maybe unavailable]:::main
  B e5@-->|AP: old value| AP[available, maybe stale]:::main
  class e1,e3,e4,e5 mainEdge
  class e2 failEdge
```

## Trade-offs

### Use when

- CP and strong consistency: the business needs atomic reads and writes, as in systems that need transactions.
- AP and eventual consistency: the business can allow stale reads, or must keep working despite external errors.
- Weak consistency: real time use cases like VoIP, video chat and multiplayer games, where missed data is not replayed.

### Avoid when

- CP when users cannot tolerate timeouts: during a partition some requests may fail.
- AP when a stale read is harmful: the answer may not be the latest, and writes can take time to propagate.
- Saying "I will pick all three": during a partition you cannot.
