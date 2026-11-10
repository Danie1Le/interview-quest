---
id: web-crawler
stage: 7
order: 25
kind: design
title: Web crawler
minutes: 45
summary: A ranked queue of links, page signatures to stop loops, and a refresh rule, feeding a simple search engine.
primer:
  - label: Design a web crawler
    url: https://github.com/donnemartin/system-design-primer#design-a-web-crawler
  - label: Web crawler solution
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/web_crawler/README.md
  - label: "Web crawler solution: Calculate usage"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/web_crawler/README.md#calculate-usage
  - label: "Web crawler solution: Handling duplicates"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/web_crawler/README.md#handling-duplicates
  - label: "Web crawler solution: Determining when to update the crawl results"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/web_crawler/README.md#determining-when-to-update-the-crawl-results
  - label: "Web crawler solution: Step 4, Scale the design"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/web_crawler/README.md#step-4-scale-the-design
recall:
  - id: two-tables
    q: What two tables does the crawler keep, and where?
    a: "`links_to_crawl`, ranked by site popularity (for example a Redis sorted set), and `crawled_links`, which stores processed links and their page signatures. Both can live in a key-value NoSQL database."
  - id: loop
    q: Walk through one turn of the Crawler Service loop.
    a: "Take the top ranked link. If `crawled_links` has an entry with a similar page signature, lower the link's priority and move on. Otherwise crawl it: add the page's child links to `links_to_crawl`, add a job to the Reverse Index Service queue and to the Document Service queue, generate the page signature, remove the link from `links_to_crawl` and insert it with its signature into `crawled_links`."
  - id: no-loops
    q: How does the crawler avoid getting stuck in an infinite loop?
    a: A loop happens when the link graph has a cycle. When a page with a similar signature was already crawled, the crawler lowers the link's priority instead of crawling it again.
  - id: duplicates
    q: How do you remove duplicate URLs, and how do you detect duplicate content?
    a: "For small lists, `sort | uniq` (the primer writes `sort | unique`). For 1 billion links, a MapReduce job: map each URL to `(url, 1)` so identical URLs meet in one reducer, which outputs the URL once. Duplicate content is harder: generate a signature from the page contents and compare signatures for similarity, for example with the Jaccard index or cosine similarity."
  - id: refresh
    q: How does the crawler decide when to crawl a page again?
    a: Each result has a `timestamp` of its last crawl. By default refresh every page after about a week, and frequently updated or popular sites more often. Data mining can estimate how long a page usually goes before it changes. A `Robots.txt` file can let webmasters control crawl frequency.
interview:
  prompt: "Design a crawler for 1 billion links that keeps pages fresh and feeds a search engine. How do you pick the next link, avoid crawling in circles, and decide when to come back?"
  points:
    - "Scope: crawl and build a reverse index plus a title and snippet per page; sketch search only. Numbers: 4 billion crawls a month is about 1,600 writes a second and 2 PB of pages a month; 100 billion searches a month is 40,000 a second."
    - "Sketch: a Crawler Service, a NoSQL key-value store holding `links_to_crawl` (ranked by site popularity) and `crawled_links` (with page signatures), and two queues feeding the Reverse Index Service and Document Service. Search goes client, web server, Query API. Seed with popular sites if you have no ranked list."
    - "Loop: take the top ranked link. A similar signature already in `crawled_links` means lower its priority, which prevents cycles. Otherwise crawl, add its child links to `links_to_crawl`, queue jobs for the Reverse Index Service and Document Service, and record the signature."
    - "Dedupe URLs with sort and uniq, or a MapReduce job that groups by URL and outputs each one once. Dedupe content by comparing signatures (Jaccard index, cosine similarity)."
    - "Freshness: a timestamp per page, weekly refresh by default and more often for popular or frequently updated sites. Politeness: the primer's only note is that you might support `Robots.txt`, so webmasters control crawl frequency."
    - "Scale: a memory cache for popular queries, sharding and federation for the index and document services, the crawler's own periodically refreshed DNS lookup, connection pooling, and enough bandwidth."
---

## The problem

Design a web crawler that feeds a simple search engine.

**In scope** (the primer's choice of use cases):

- Service crawls a list of URLs. It builds a reverse index of words to the pages that contain them, and a title and snippet for each page. Titles and snippets are static: they do not change with the search query.
- User enters a search term and sees relevant pages with the crawler's titles and snippets. Sketch this part at a high level only.
- Service has high availability.

**Out of scope**: search analytics, personalized results, page rank.

**Assumptions**:

- Traffic is not evenly distributed. Some searches are very popular; others run only once.
- Users are anonymous.
- Search results should come back fast.
- The crawler must not get stuck in an infinite loop, which happens if the link graph has a cycle.
- Pages are crawled again regularly to stay fresh.
- Build it from traditional parts, not existing systems such as Solr or Nutch.

The heart of the design: a ranked list of links to crawl, a record of what was already crawled, and a rule for when to come back. The list grows because each crawled page adds its child links to it.

## Estimates

Ask first whether the interviewer wants these. Inputs from the primer:

- 1 billion links to crawl.
- Refresh about once a week on average, more often for popular sites: **4 billion links crawled a month**.
- Average stored size per page: 500 KB. Count changed pages the same as new ones.
- 100 billion searches a month.

Derived:

- **2 PB of stored page content a month** (500 KB x 4 billion), **72 PB in 3 years**.
- **1,600 write requests a second**.
- **40,000 search requests a second**.

The primer does not show the work for the two rates. Both follow from 400 requests a second = 1 billion a month: 4 billion a month gives 1,600, and 100 billion gives 40,000.

## Picture it

```mermaid
%% alt: The primer's high level design. The Crawler Service reads and updates the links to crawl and the crawled links in a NoSQL database, and puts jobs on two queues, one feeding the Reverse Index Service and one feeding the Document Service. If a page with a similar signature was already crawled, the crawler lowers the link's priority instead. Separately, a search goes from the client to the web server to the Query API, which uses the Reverse Index Service and the Document Service.
flowchart LR
  CR[Crawler Service]:::main
  CR e1@-->|links_to_crawl, crawled_links| DB[(NoSQL database)]:::main
  CR e2@-->|reverse index job| Q1[queue]:::main
  CR e3@-->|title and snippet job| Q2[queue]:::main
  Q1 e4@--> RI[Reverse Index Service]:::main
  Q2 e5@--> DS[Document Service]:::main
  CR e6@-.->|similar signature already crawled| LOW[lower the link's priority, no crawl]:::fail
  U[client] -->|search| W[web server]
  W --> QA[Query API]
  QA -->|matching pages, ranked| RI
  QA -->|titles and snippets| DS
  class e1,e2,e3,e4,e5 mainEdge
  class e6 failEdge
```

## Trade-offs

### Use when

- Some queries are very popular: serve them from a memory cache such as Redis or Memcached, so the Reverse Index and Document services are not overloaded.
- DNS lookup becomes a bottleneck: the Crawler Service keeps its own DNS lookup, refreshed periodically.
- You want faster crawling with less memory: keep many open connections at a time (connection pooling).
- Data size and request load grow: the Reverse Index and Document services will likely need heavy sharding and federation.

### Avoid when

- You only remove duplicate URLs: duplicate content is a separate, harder problem. Compare content signatures for similarity.
- You re-crawl every page at the same rate: refresh popular or frequently updated sites more often, and use how often a page changes to set its interval.
- Bandwidth is not planned for: crawling is bandwidth intensive, so make sure there is enough to sustain high throughput.
