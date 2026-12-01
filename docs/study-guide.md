# Study guide

## NeetCode method

1. Attempt for 25 min. Say your approach out loud as if to an interviewer.
2. Stuck at 25 min: read the hint, then watch the video. Do not grind past it.
3. Code the solution yourself, then state time and space complexity.
4. Next day: re-code from scratch if it felt shaky.
5. Review at +3 and +7 days. Re-solve only the ones you could not do cold.
6. Log the pattern (two pointers, BFS, DP state) next to the problem name.

## New-grad interview expectations

- Coding rounds dominate: Easy/Medium, 30-45 min, talk while you code.
- System design is often light or replaced by object-oriented design (OOD): classes, relationships, extensibility.
- Behavioral: have 4-5 stories ready (conflict, failure, ownership, learning).
- Expect clarifying questions, edge cases, and a dry run of your code on an example.

## System design: 4 steps (system-design-primer)

1. **Use cases, constraints, assumptions.** Who uses it, what it does, scale (users, reads/writes, data size, read:write ratio).
2. **High-level design.** Boxes and arrows: clients, load balancer, web servers, APIs, DB, cache, queue.
3. **Core components.** Walk through each use case: schema, APIs, algorithms.
4. **Scale it.** Find bottlenecks: cache, replicas, sharding, CDN, async queues. State trade-offs.

## Back-of-envelope cheat sheet

Powers of two:

| Power | Approx | Unit |
|---|---|---|
| 2^10 | 1 thousand | 1 KB |
| 2^20 | 1 million | 1 MB |
| 2^30 | 1 billion | 1 GB |
| 2^40 | 1 trillion | 1 TB |

Latency numbers:

| Operation | Time |
|---|---|
| L1 cache reference | 0.5 ns |
| Branch mispredict | 5 ns |
| L2 cache reference | 7 ns |
| Mutex lock/unlock | 25 ns |
| Main memory reference | 100 ns |
| Compress 1K bytes with Zippy | 10 us |
| Send 1 KB bytes over 1 Gbps network | 10 us |
| Read 4 KB randomly from SSD | 150 us |
| Read 1 MB sequentially from memory | 250 us |
| Round trip within same datacenter | 500 us |
| Read 1 MB sequentially from SSD | 1 ms |
| HDD seek | 10 ms |
| Read 1 MB sequentially from 1 Gbps | 10 ms |
| Read 1 MB sequentially from HDD | 30 ms |
| Send packet CA->Netherlands->CA | 150 ms |

Rules of thumb: memory is fast, disk seeks are slow, compress before sending, datacenter round trips are cheap vs cross-continent.

Estimation example (URL shortener, 10M new URLs/month):

- Writes: 10M / (30 * 86,400 s) ~ 4 writes/s.
- Reads at 10:1: ~40 reads/s. Peak 2-3x that.
- Storage: 500 bytes per URL * 10M * 12 * 5 years = 300 GB.
- Useful constants: 2.5M seconds/month, 86,400 seconds/day.

## Anki decks

From the primer's `resources/flash_cards/` (open the repo, download the `.apkg`):

- [System design](https://github.com/donnemartin/system-design-primer/blob/master/resources/flash_cards/System%20Design.apkg)
- [System design exercises](https://github.com/donnemartin/system-design-primer/blob/master/resources/flash_cards/System%20Design%20Exercises.apkg)
- [OO design exercises](https://github.com/donnemartin/system-design-primer/blob/master/resources/flash_cards/OO%20Design.apkg)
