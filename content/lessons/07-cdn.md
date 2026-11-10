---
id: cdn
stage: 2
order: 7
kind: concept
title: CDN
minutes: 25
summary: Serve files from servers near the user, and choose between pushing content to the CDN or letting it pull.
primer:
  - label: Content delivery network
    url: https://github.com/donnemartin/system-design-primer#content-delivery-network
  - label: Push CDNs
    url: https://github.com/donnemartin/system-design-primer#push-cdns
  - label: Pull CDNs
    url: https://github.com/donnemartin/system-design-primer#pull-cdns
recall:
  - id: cdn-benefits
    q: In what two ways does a CDN improve performance?
    a: Users get content from data centers close to them, and your servers do not have to serve the requests the CDN fulfils.
  - id: push-vs-pull
    q: What is the difference between a push CDN and a pull CDN?
    a: With push you upload new content to the CDN yourself. With pull the CDN fetches it from your server when the first user asks for it.
  - id: pull-first-request
    q: Why is the first request to a pull CDN slower?
    a: The content is not on the CDN yet, so the CDN must get it from your server first. It is cached after that.
  - id: stale-content
    q: How can a CDN serve stale content?
    a: Content is cached for a time to live (TTL). If you update it before the TTL expires, the CDN may still serve the old copy.
interview:
  prompt: "You run a photo site with heavy traffic. Do you use a push or a pull CDN, and why?"
  points:
    - Serve static files (photos, CSS, JS, video) from the CDN so users get them from a nearby data center.
    - Heavy traffic suits a pull CDN, which keeps only recently-requested content.
    - A site with little traffic or rarely-changing content suits push, since content is uploaded once.
    - Pull needs a TTL. Files that expire before they change get pulled again for nothing, and updates before expiry leave stale copies.
    - Either way you must change static URLs to point at the CDN, and weigh the CDN cost against the cost of not having one.
---

## Idea

A content delivery network (CDN) is a globally distributed network of proxy servers that serve content from locations closer to the user. Usually it holds static files: HTML, CSS, JS, photos and videos. Some CDNs, such as Amazon CloudFront, support dynamic content too. The site's DNS resolution tells clients which CDN server to contact.

Two gains: users get content from nearby data centers, and your own servers skip the requests the CDN answers.

How does content get there? In a **push CDN** you upload it whenever it changes. In a **pull CDN** you leave it on your server, and the CDN grabs it when the first user asks, then caches it for a time to live (TTL).

## Picture it

```mermaid
%% alt: A user asks a nearby CDN server and gets a response. With pull, the first request finds the content not cached yet, so the CDN pulls it from the origin server, which is slower. With push, you upload content to the CDN yourself.
flowchart LR
  U[user]
  C[CDN server near the user]:::main
  O[origin server]
  U e1@--> C
  C e2@-->|response| U
  C e3@-.->|first request: not cached yet, pull| O
  O e4@--> C
  O e5@-.->|push: you upload| C
  class e1,e2,e5 mainEdge
  class e3 failEdge
```

## Trade-offs

### Use when

- Many users load the same static files, and you want them served from nearby.
- Push: traffic is small or content rarely changes, so one upload is enough.
- Pull: traffic is heavy, and you want only recently-requested content kept on the CDN.

### Avoid when

- CDN cost is high for your traffic and you have not weighed it against the cost of going without.
- Content changes before its TTL expires and users must see it at once: they may get stale copies.
- You cannot rewrite static URLs to point to the CDN.
