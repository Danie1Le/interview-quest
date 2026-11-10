---
id: back-of-envelope
stage: 1
order: 3
kind: concept
title: Back-of-the-envelope numbers
minutes: 30
summary: Turn monthly requests into requests per second and storage, and know which numbers to reach for.
primer:
  - label: Back-of-the-envelope calculations
    url: https://github.com/donnemartin/system-design-primer#back-of-the-envelope-calculations
  - label: Powers of two table
    url: https://github.com/donnemartin/system-design-primer#powers-of-two-table
  - label: Latency numbers every programmer should know
    url: https://github.com/donnemartin/system-design-primer#latency-numbers-every-programmer-should-know
  - label: "Pastebin solution: Calculate usage"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/pastebin/README.md#calculate-usage
recall:
  - id: sec-per-month
    q: What is the handy conversion for seconds in a month, and what does it give for requests per second?
    a: About 2.5 million seconds per month. So 1 request per second is 2.5 million per month, 40 per second is 100 million per month, and 400 per second is 1 billion per month.
  - id: pastebin-qps
    q: 10 million writes and 100 million reads a month. Roughly how many requests per second?
    a: About 4 writes per second (10 million / 2.5 million) and 40 reads per second (100 million / 2.5 million).
  - id: storage
    q: 10 million pastes a month, each about 1.27 KB (1 KB of content plus metadata). How much new data a month, and in 3 years?
    a: About 12.7 GB a month (1.27 KB x 10 million), and about 450 GB in 3 years.
  - id: memory-ssd-hdd
    q: Which is faster for reading 1 MB sequentially, memory, SSD or HDD, and by how much?
    a: Memory, about 250 us. SSD is about 1 ms (4x memory). HDD is about 30 ms (120x memory, 30x SSD).
  - id: datacenter-vs-world
    q: Name two latency numbers that show why network distance matters.
    a: A round trip within the same datacenter is about 500 us. A packet from California to the Netherlands and back is about 150 ms.
interview:
  prompt: "A text-sharing site gets 10 million new items and 100 million views a month. Each item is about 1 KB of text plus a few hundred bytes of metadata. Estimate the load."
  points:
    - Use about 2.5 million seconds per month. 100 million reads is about 40 reads per second, and 10 million writes is about 4 writes per second.
    - Say the read to write ratio out loud, here 10 to 1, because it shapes the design.
    - Storage is items per month times size per item. Round the size to about 1.27 KB, as the primer does. 10 million at that size is about 12.7 GB a month.
    - Multiply by the retention period. Over 3 years that is about 450 GB.
    - Ask the interviewer whether they want these calculations. Round freely and state assumptions.
---

## Idea

Sometimes an interviewer asks for estimates by hand. You do not need exact answers. You need the right order of magnitude, fast.

The chain is: requests per month, then **requests per second**, then **storage**. For the seconds step, use the primer's handy conversion: about **2.5 million seconds per month**. So 1 request per second is 2.5 million per month, and 400 per second is 1 billion per month.

Worked example (the primer's Pastebin): 10 million writes a month is about 4 per second. 100 million reads a month is about 40 per second. The primer sizes a paste at about 1.27 KB (1 KB of content plus metadata, rounded). At that size, that is 12.7 GB of new data per month, or about 450 GB in 3 years.

Keep two reference tables handy. **Powers of two**: 2^10 is about 1 thousand, 2^20 about 1 million, 2^30 about 1 billion. They help you size a data structure: 2^32 is about 4 billion, or 4 GB. **Latency numbers**: reading 1 MB from memory takes about 250 us, SSD about 4x slower than that, HDD about 120x slower. A round trip inside one datacenter is about 500 us.

## Picture it

```mermaid
%% alt: Requests per month are divided by about 2.5 million seconds per month to get requests per second; items per month times size per item gives storage per month, which is multiplied by 36 months for storage over 3 years.
flowchart LR
  M[requests per month]:::main
  Q[requests per second]:::main
  I[items per month]:::main
  ST[storage per month]:::main
  LT[storage over 3 years]:::main
  M e1@-->|divide by 2.5M| Q
  I e2@-->|times size per item| ST
  ST e3@-->|times 36 months| LT
  class e1,e2,e3 mainEdge
```

## Trade-offs

### Use when

- Someone says "10 million a month" and you need a per-second figure to judge if one database can take it: divide by 2.5 million.
- You want to justify a cache: memory reads 250 us versus HDD 30 ms, 120x.
- You must choose between storage tiers: use the latency table.

### Avoid when

- You hunt for exact digits: round and move on, since the inputs are assumptions.
- The interviewer has not asked: the primer's Pastebin page says to clarify first.
- You need peak load: the 2.5M conversion gives an average only, and traffic is not evenly distributed.
