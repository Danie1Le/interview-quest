---
id: mock-interview
stage: 8
order: 31
kind: mock
title: Mock interview and review
minutes: 60
summary: A timed solo run on a question you have not seen, a picture sharing system, then a self-review against a checklist.
primer:
  - label: How to approach a system design interview question
    url: https://github.com/donnemartin/system-design-primer#how-to-approach-a-system-design-interview-question
  - label: Additional system design interview questions
    url: https://github.com/donnemartin/system-design-primer#additional-system-design-interview-questions
  - label: Index of system design topics
    url: https://github.com/donnemartin/system-design-primer#index-of-system-design-topics
  - label: "Scaling AWS solution: photo upload and thumbnail example"
    url: https://github.com/donnemartin/system-design-primer/blob/master/solutions/system_design/scaling_aws/README.md
  - label: Content delivery network
    url: https://github.com/donnemartin/system-design-primer#content-delivery-network
  - label: Asynchronism
    url: https://github.com/donnemartin/system-design-primer#asynchronism
  - label: Horizontal scaling
    url: https://github.com/donnemartin/system-design-primer#horizontal-scaling
  - label: SQL or NoSQL
    url: https://github.com/donnemartin/system-design-primer#sql-or-nosql
recall: []
interview:
  prompt: "Design a picture sharing system like Instagram. Users upload photos and view photos that others share. Set a 45-minute timer and talk out loud. There is no interviewer, so ask your step 1 questions, then answer them yourself with stated assumptions. When the timer ends, stop and check yourself against this list."
  points:
    - "**Step 1 first.** You named the use cases (upload a photo, view photos, high availability), asked who uses it, how many users, how much data, requests per second and the read to write ratio, stated your own answers, and said what is out of scope."
    - "**Estimates.** You turned monthly uploads and views into per-second figures with about 2.5 million seconds a month, and storage as uploads x average photo size, then x 36 for 3 years. You said these are averages and peaks are higher."
    - "**High level design.** Photo files sit in an **object store** and are served through a **CDN**. Photo metadata sits in a database. Stateless web servers sit behind a **load balancer** and pass requests to application servers for reads and writes."
    - "**Core component: upload.** The application server takes the upload and puts a job on a **queue**. A **worker** pulls it, creates the thumbnail, updates the database and stores the thumbnail in the object store, so the user is not blocked."
    - "**Scale for reads.** Hot metadata and sessions in a **memory cache**, read replicas behind it, and the benchmark, profile, fix, repeat loop instead of jumping to the final design. Federation, sharding or NoSQL only if writes grow."
    - "**Trade-offs said out loud.** Push or pull CDN, SQL or NoSQL for metadata, CDN cost, and what a queue costs: added delay and complexity, and with Amazon SQS, high latency and messages that can arrive twice."
---

## Model answer

The question is from the primer's list of additional system design interview questions. The primer gives no worked solution for it, so this answer is assembled from primer material: the four-step approach, the CDN, horizontal scaling, asynchronism and SQL or NoSQL sections, and the photo upload example in the "scale to millions of users on AWS" solution (Lesson 30). Where it goes beyond the primer, it says so.

### How to run it

1. Do not reread Lessons first. Set a 45-minute timer and talk out loud, or write as you would on a whiteboard.
2. Work the four steps in order. Own suggestion, not from the primer: aim to leave step 1 and step 2 with at least half the time left.
3. When the timer ends, stop. Spend about 15 minutes on the self-review at the end of this answer.

### Step 1: use cases, constraints and assumptions

Ask the primer's step 1 questions: who uses it, how they use it, how many users, what the system does, its inputs and outputs, how much data, how many requests per second, and the read to write ratio. With no interviewer, answer them yourself, as the primer's solutions do.

Example scope (own choice, state it out loud):

- **User** uploads a photo.
- **User** views photos that others have shared.
- **Service** has high availability.
- Out of scope: comments, likes, search, direct messages.

Assumptions to state: traffic is not evenly distributed; far more views than uploads, so the system is read-heavy (ask for the real ratio); a photo does not change after upload.

### Estimates

The primer gives no numbers for this question, so pick yours and say them. Then show the method:

- **Requests per second** = requests per month / about 2.5 million seconds per month. From the primer's conversion guide, 1 billion a month is about 400 per second, and 100 million a month is about 40 per second.
- **Storage per month** = uploads per month x average photo size (plus thumbnail and metadata). Multiply by 36 for 3 years.
- Say that these are averages and that peaks are higher.

### Step 2: high level design

Sketch the main parts and justify each:

1. **DNS** resolves the domain. Photo URLs point at a **CDN**, which serves photos from locations close to the user, so your servers do not serve those requests.
2. Other requests go to a **load balancer**, then to **web servers** running as a reverse proxy.
3. Web servers pass requests to **application servers**. As in Lesson 30, some can handle read APIs and others write APIs, so each tier scales on its own.
4. Photo files live in an **object store** such as S3. The primer's AWS solution moves user files, images and videos there.
5. Photo metadata (own choice: owner, time, object store key) lives in a **database**.
6. A **queue** and **workers** do slow work off the request path.

Use a REST API for clients and consider RPC between internal services, as the primer's solutions do.

### Step 3: core components

**Upload.** This is the primer's own example in the AWS solution, where photo upload and thumbnail creation are separated:

1. The client uploads a photo.
2. The application server puts a job on a queue such as SQS.
3. A worker service, on EC2 or Lambda, pulls the job, creates a thumbnail, updates the database and stores the thumbnail in the object store.

The primer's example does not say where the original photo goes. Own choice: store it in the object store before queuing the job.

The user is not blocked while the job runs. The primer's asynchronism section describes this pattern: publish a job, tell the user its status, let a worker finish it.

**View.** Own design, built from the primer's cache-aside and CDN sections: the read API looks up the photo metadata, checking the memory cache first (cache-aside), and returns URLs that point at the CDN. The CDN serves the bytes.

**Push or pull CDN.** The primer says sites with heavy traffic work well with pull CDNs, because only recently requested content stays on the CDN. The cost is a slower first request until the photo is cached. Push CDNs suit sites with little traffic or content that is not often updated.

**SQL or NoSQL for metadata.** Own reasoning, not from the primer: users and their photos are related records, which fits the primer's reasons for SQL (relational data, lookups by index are very fast, clear patterns for scaling). The primer also lists metadata and lookup tables as data well suited to NoSQL, and very high throughput as a reason for it. Say which you pick and why.

**Stateless web servers.** The primer's horizontal scaling section says servers should not hold user data like sessions or profile pictures. Keep sessions in a central store such as a cache, and photos in the object store, so any web server can take any request.

### Step 4: scale the design

State the loop first: benchmark or load test, profile for bottlenecks, fix them while weighing alternatives, repeat. Then walk the bottlenecks in the order your numbers suggest:

- **Read load on the database:** a memory cache for hot metadata, then read replicas.
- **Web tier load:** more web servers behind the load balancer, across availability zones, with autoscaling once they are stateless.
- **Write load or data size:** federation, sharding or denormalization, or move suitable data to NoSQL.
- **Queue growth:** a queue that grows a lot can outgrow memory and slow everything down, so apply back pressure. Limit its size, return HTTP 503 when it is full, and let clients retry with exponential backoff.

Trade-offs to name:

- A CDN's cost can be significant, weighed against the cost of serving without one.
- Queues add delay and complexity. Amazon SQS can have high latency and can deliver a message twice. Own inference, not from the primer: make the thumbnail job safe to run twice.
- Each new component adds complexity and security work, so add it only when a bottleneck asks for it.

### Self-review

1. Go through the checklist. Mark each item covered, partly covered or missed.
2. For each miss, reopen the Lesson that teaches it: the four steps and step 1 questions (Lesson 1), estimates (Lesson 3), CDN (Lesson 7), load balancers (Lesson 8), web and application tiers (Lesson 10), SQL or NoSQL (Lesson 16), caching (Lessons 17 and 18), queues and back pressure (Lesson 19), scaling step by step (Lesson 30).
3. Note where the time went. If step 1 or step 2 ate most of it, practise those first next time.
4. Pick one more question from the primer's additional list and repeat the run on another day.
