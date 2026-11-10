---
id: dns
stage: 2
order: 6
kind: concept
title: DNS
minutes: 25
summary: How a name like www.example.com becomes an IP address, and why caching makes it fast but sometimes stale.
primer:
  - label: Domain name system
    url: https://github.com/donnemartin/system-design-primer#domain-name-system
recall:
  - id: what-dns-does
    q: What does DNS do, and how is it organised?
    a: It translates a domain name to an IP address. It is hierarchical, with a few authoritative servers at the top level.
  - id: ttl
    q: Where are DNS answers cached, and what controls how long?
    a: Lower level DNS servers, your browser and your OS all cache them. The time to live (TTL) sets how long. Stale mappings can last because of DNS propagation delays.
  - id: record-types
    q: What do A, CNAME, NS and MX records do?
    a: A points a name to an IP address. CNAME points a name to another name or to an A record. NS names the DNS servers for the domain. MX names the mail servers.
  - id: routing-options
    q: Name three ways a managed DNS service can route traffic.
    a: Weighted round robin, latency-based, and geolocation-based routing.
interview:
  prompt: "Users in Europe and the US both use our site. How can DNS help send each group to a nearby server?"
  points:
    - Use a managed DNS service such as Route 53 or CloudFlare.
    - Latency-based or geolocation-based routing returns a different IP depending on where the user is.
    - Weighted round robin can keep traffic off servers under maintenance or run A/B tests.
    - Caching means answers can be stale, since changes propagate slowly.
    - DNS is a dependency of its own, since a DDoS on a DNS service can stop users reaching you.
---

## Idea

Computers reach each other by IP address, but people type names. The Domain Name System (DNS) translates a name such as `www.example.com` into an IP address.

DNS is hierarchical, with a few authoritative servers at the top. Your router or ISP tells your device which DNS server to ask. Roughly: your device checks its own cache, then asks the DNS server your router or ISP names, which can ask the authoritative servers. This is a simplified path. Looking up a name every time would be slow, so answers are cached: lower level DNS servers, your browser and your OS all keep them for a period set by the time to live (TTL).

Managed DNS services can also choose the answer, sending users to different servers by weight, by lowest latency, or by location.

## Picture it

```mermaid
%% alt: Simplified path: a browser checks its own cache, then asks a lower level DNS server, which can ask authoritative servers; the DNS server caches the answer, and that cached answer can be stale after a change because of propagation delays.
flowchart LR
  B[browser or OS cache]:::main
  D[lower level DNS server - caches answers]
  A[authoritative servers]
  S[stale answer: propagation delay]:::fail
  B e1@--> D
  D e2@--> A
  A e3@--> D
  D e4@--> B
  D e5@-.-> S
  class e1,e2,e3,e4 mainEdge
  class e5 failEdge
```

## Trade-offs

### Use when

- You need to map a stable name to changing server IPs.
- You want to steer users by weight, latency or location using a managed DNS service.
- You want to keep traffic off servers under maintenance.

### Avoid when

- You need instant changes: cached or slowly propagating answers can be stale.
- You treat it as free: a lookup adds a slight delay, only softened by caching.
- You ignore it as a dependency: a DDoS on DNS can keep users from reaching you.
