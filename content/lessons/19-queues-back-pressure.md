---
id: queues-back-pressure
stage: 5
order: 19
kind: concept
title: Queues and back pressure
minutes: 30
summary: How a queue takes slow work off the request path, and what to do when the queue fills up.
primer:
  - label: Asynchronism
    url: https://github.com/donnemartin/system-design-primer#asynchronism
  - label: Message queues
    url: https://github.com/donnemartin/system-design-primer#message-queues
  - label: Task queues
    url: https://github.com/donnemartin/system-design-primer#task-queues
  - label: Back pressure
    url: https://github.com/donnemartin/system-design-primer#back-pressure
links:
  - label: RabbitMQ tutorials
    url: https://www.rabbitmq.com/tutorials
  - label: Amazon SQS developer guide
    url: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html
recall:
  - id: queue-workflow
    q: Walk through the message queue workflow for a job that is too slow to do inline.
    a: The application publishes a job to the queue, then tells the user the job status. A worker picks the job up, processes it, then signals that it is complete. The user is not blocked.
  - id: message-vs-task
    q: What is the difference between a message queue and a task queue?
    a: A message queue receives, holds and delivers messages. A task queue receives tasks and their related data, runs them, then delivers the results. Task queues can support scheduling and run computationally intensive jobs in the background.
  - id: back-pressure-why
    q: What goes wrong if a queue keeps growing, and what does back pressure do about it?
    a: The queue can grow larger than memory, causing cache misses, disk reads and slower performance. Back pressure limits the queue size, which keeps throughput high and response times good for jobs already in the queue.
  - id: queue-full
    q: What does a client see once the queue is full, and what should it do?
    a: A server busy or HTTP 503 status code. It can retry later, perhaps with exponential backoff.
  - id: sync-better
    q: When might a queue be the wrong choice?
    a: For inexpensive calculations and realtime workflows. A queue can add delays and complexity there, so synchronous operations may suit better.
interview:
  prompt: "Users upload photos and we resize them. Resizing is slow and the upload request times out. How would you change this, and what happens if uploads spike?"
  points:
    - Move the slow resize off the request path with a queue. A task queue fits a compute-heavy job like resizing; a message queue works too. The app publishes a job, then tells the user the job status.
    - A worker picks up the job, processes it, then signals it is complete. The user is not blocked.
    - Optionally, the client does a small amount of processing so the task seems done, as when a tweet appears on your timeline before it reaches all followers.
    - Cap the queue size (back pressure). A queue larger than memory causes cache misses, disk reads and slower performance.
    - When the queue is full, return a server busy or HTTP 503 and let clients retry later, perhaps with exponential backoff.
    - Name the cost. Queues add delay and complexity, so keep cheap or realtime work synchronous.
---

## Idea

Some requests do expensive work. If you do it inline, the user waits. Asynchronous workflows cut request time for these operations. They can also do time-consuming work in advance, such as periodic aggregation of data.

A message queue receives, holds and delivers messages. The application publishes a job to the queue and tells the user the job status. A worker picks the job up, processes it, then signals it is complete. The user is not blocked while the job runs in the background.

A task queue is similar: it receives tasks and their related data, runs them, then delivers results. It can support scheduling and can run computationally intensive jobs in the background.

Queues can grow. If the queue gets larger than memory, you get cache misses, disk reads and slower performance. Back pressure limits the queue size, which keeps throughput high and response times good for jobs already in the queue. Once the queue is full, clients get a server busy or HTTP 503 and try again later, perhaps with exponential backoff.

## Picture it

```mermaid
%% alt: A client sends a request to the application, which publishes a job to a queue and tells the user the job status; a worker takes the job from the queue and signals it is complete. Back pressure caps the queue: when it is full, the application answers the client with HTTP 503 (the primer does not say which component sends it), and the client retries later, maybe with exponential backoff.
flowchart LR
  C[client] e1@--> A[application]:::main
  A e2@-->|publishes job| Q[(queue)]:::main
  A e3@-->|tells user job status| C
  Q e4@-->|worker picks up job| W[worker]:::main
  W e5@-->|signals job complete| A
  A e6@-.->|back pressure: queue full, HTTP 503| C
  C e7@-.->|retries later, maybe exponential backoff| A
  class e1,e2,e3,e4,e5 mainEdge
  class e6,e7 failEdge
```

## Trade-offs

### Use when

- A step is too slow to do inline, such as resizing an uploaded photo, so the user should not wait for it.
- Work can be done in advance, such as periodic aggregation of data.
- Load comes in bursts: the queue absorbs them, and you cap its size so it cannot outgrow memory.

### Avoid when

- The calculation is inexpensive: a queue adds delay and complexity for no gain.
- The workflow is realtime: the user needs the result now, so synchronous may suit better.
- Losing or repeating a message is not acceptable and you have not checked the broker. The primer notes Redis messages can be lost, Amazon SQS can have high latency and may deliver a message twice, and RabbitMQ needs the AMQP protocol and your own nodes.
