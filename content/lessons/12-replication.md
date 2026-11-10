---
id: replication
stage: 3
order: 12
kind: concept
title: Replication
minutes: 30
summary: Copy writes from one database to others so reads scale and a failure does not stop you, and know what each copy costs.
primer:
  - label: Master-slave replication
    url: https://github.com/donnemartin/system-design-primer#master-slave-replication
  - label: Master-master replication
    url: https://github.com/donnemartin/system-design-primer#master-master-replication
  - label: Disadvantages of replication
    url: https://github.com/donnemartin/system-design-primer#disadvantages-replication
recall:
  - id: ms-roles
    q: In master-slave replication, who serves reads and who serves writes?
    a: The master serves reads and writes and replicates writes to the slaves. Slaves serve only reads. Slaves can replicate to further slaves in a tree.
  - id: ms-master-down
    q: What happens in master-slave when the master goes offline?
    a: The system can keep running in read-only mode until a slave is promoted to master or a new master is provisioned. Extra logic is needed to do the promotion.
  - id: mm-tradeoffs
    q: What does master-master give you, and what does it cost?
    a: If either master goes down, reads and writes continue. The cost is that you need a load balancer or application logic to decide where to write, most systems are either loosely consistent (violating ACID) or have higher write latency from synchronization, and conflict resolution matters more as write nodes and latency grow.
  - id: lag
    q: Why can adding more read replicas make replication lag worse?
    a: The more read slaves, the more you have to replicate, which leads to greater replication lag. Replicas also replay writes, so heavy writes can bog them down and leave them fewer reads.
  - id: data-loss
    q: How can you lose data with replication?
    a: If the master fails before newly written data is replicated to other nodes, that data can be lost.
interview:
  prompt: "Reads are overwhelming our single database. How do you scale reads, and what happens if the master dies?"
  points:
    - "Add read replicas with master-slave replication: the master takes writes and copies them to slaves, and reads go to the slaves."
    - "If the master dies, the system can stay read-only until a slave is promoted, and promotion needs extra logic."
    - "Mention the risk of losing writes that had not yet reached a replica."
    - "If writes must survive a node loss too, master-master lets either master take writes, but you need a load balancer or application logic to pick where to write."
    - "Master-master is either loosely consistent (violating ACID) or has higher write latency, and conflicts need resolving."
    - "Name the costs of any replication: lag grows with more read replicas, replicas replay all writes, and you add hardware and complexity."
---

## Idea

Replication keeps copies of a database on more than one machine.

In **master-slave** replication, the master serves reads and writes and replicates writes to one or more slaves. Slaves serve only reads, and can replicate to further slaves in a tree. If the master goes offline, the system can keep running in read-only mode until a slave is promoted or a new master is provisioned. Promoting a slave needs extra logic.

In **master-master** replication, both masters serve reads and writes and coordinate with each other on writes. If either goes down, reads and writes continue.

Replication has costs for both kinds:

- Data can be lost if the master fails before new writes reach other nodes.
- Read replicas replay every write. Heavy writes can bog them down, and more read slaves mean more lag. On some systems the master can write with multiple threads in parallel, while read replicas write sequentially with a single thread.
- It adds hardware and complexity.

Master-master adds more: you need a load balancer or application logic to choose where to write, and most systems are loosely consistent (violating ACID) or pay higher write latency for synchronization.

## Picture it

```mermaid
%% alt: The application sends writes to the master, which replicates them to two read-only slaves that serve reads, with more slaves meaning more replication lag; if the master fails, the system is read-only until a slave is promoted, and writes not yet replicated can be lost. Master-master, where either master takes writes at the cost of extra write latency, is not drawn.
flowchart LR
  W[app writes] e1@--> M[master: reads and writes]:::main
  M e2@-->|replicates writes: more slaves, more lag| S1[slave: reads only]
  M e3@-->|replicates writes: more slaves, more lag| S2[slave: reads only]
  R[app reads] e4@--> S1
  R e5@--> S2
  M e6@-.->|master goes offline| RO[read-only until a slave is promoted]:::fail
  M e7@-.->|fails before replicating| L[unreplicated writes can be lost]:::fail
  class e1,e2,e3,e4,e5 mainEdge
  class e6,e7 failEdge
```

## Trade-offs

### Use when

- Read traffic is more than one machine can serve: master-slave lets slaves serve the reads while the master takes writes.
- You need the system to survive losing the master: master-slave stays read-only until a promotion, master-master keeps taking writes.
- You can accept replication lag, so a read from a replica may trail the master.

### Avoid when

- You cannot afford to lose the latest writes: they may not have reached a replica when the master fails.
- You want strict ACID with several writers: master-master is loosely consistent or pays write latency, and needs conflict resolution.
- Writes are the bottleneck: replicas replay every write, so replication spreads reads, not writes. Federation and sharding (next Lesson) are what the primer offers for writing in parallel.
