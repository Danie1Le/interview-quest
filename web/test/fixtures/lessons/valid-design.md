---
# fixture: valid design Lesson (test text, not real content)
id: pastebin-url-shortener
stage: 7
order: 23
kind: design
title: Pastebin / URL shortener
minutes: 45
summary: Run the four steps end to end on a read-heavy service.
primer:
  - label: Design Pastebin.com (or Bit.ly)
    url: https://github.com/donnemartin/system-design-primer#design-pastebincom-or-bitly
recall:
  - id: read-heavy
    q: Is the service **read-heavy** or write-heavy?
    a: Read-heavy, so put a cache in front of the store.
  - id: short-key
    q: How is the short key made?
    a: Hash the content, then encode part of it in `base62`.
  - id: expiry
    q: What removes expired pastes?
    a: A periodic job that deletes rows past their expiry.
interview:
  prompt: Design a URL shortener.
  points:
    - Clarify read and write rates.
    - Estimate storage per year.
    - Sketch the read path with a cache.
---

## The problem

Users paste text and get a short link. Anyone with the link can read it.

## Estimates

- Writes: about 4 a second.
- Reads: about 40 a second.

## Picture it

```mermaid
%% alt: A client writes through the web server to the database and reads through a cache.
flowchart LR
  C[client] --> W[web server]:::main
  W e1@--> DB[(database)]
  class e1 mainEdge
```

## Trade-offs

### Use when

- Reads far outnumber writes.
- Links can be public.

### Avoid when

- Content must stay private.
- Every paste must live forever.
