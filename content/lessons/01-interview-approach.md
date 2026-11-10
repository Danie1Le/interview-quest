---
id: interview-approach
stage: 1
order: 1
kind: concept
title: How to approach a system design interview
minutes: 25
summary: The 4-step framework that turns a vague open question into a design you can defend.
primer:
  - label: How to approach a system design interview question
    url: https://github.com/donnemartin/system-design-primer#how-to-approach-a-system-design-interview-question
  - label: "Step 1: Outline use cases, constraints, and assumptions"
    url: https://github.com/donnemartin/system-design-primer#step-1-outline-use-cases-constraints-and-assumptions
  - label: "Step 2: Create a high level design"
    url: https://github.com/donnemartin/system-design-primer#step-2-create-a-high-level-design
  - label: "Step 3: Design core components"
    url: https://github.com/donnemartin/system-design-primer#step-3-design-core-components
  - label: "Step 4: Scale the design"
    url: https://github.com/donnemartin/system-design-primer#step-4-scale-the-design
  - label: Study guide
    url: https://github.com/donnemartin/system-design-primer#study-guide
recall:
  - id: open-ended
    q: What kind of interview is a system design interview, and who leads it?
    a: An open-ended conversation. You are expected to lead it, using the four steps as a guide.
  - id: four-steps
    q: Name the four steps in order.
    a: "1. Outline use cases, constraints and assumptions. 2. Create a high level design. 3. Design core components. 4. Scale the design."
  - id: step1-questions
    q: What do you ask in step 1?
    a: Who uses it and how, how many users, what the inputs and outputs are, how much data, how many requests per second, and the read to write ratio.
  - id: step4-bottlenecks
    q: What do you do in step 4, and what is the rule to keep in mind?
    a: Find bottlenecks given the constraints and fix them (load balancer, horizontal scaling, caching, database sharding). Discuss trade-offs, because everything is a trade-off.
interview:
  prompt: "Design a URL shortening service. Walk me through how you would start."
  points:
    - Start with step 1, not boxes. Ask who uses it, how many users, requests per second, how much data and the read to write ratio.
    - State your assumptions out loud so the interviewer can correct them.
    - Step 2, sketch the main components and connections, and justify each one.
    - Step 3, pick the core pieces to dive into. For a shortener, that is generating and storing a hash of the full URL, and looking a short URL up to get the full one.
    - Step 4, find the bottlenecks given your numbers. Propose fixes such as a load balancer, caching or sharding, and say what each costs.
---

## Idea

A system design interview is an open-ended conversation, and you are expected to lead it. The question is vague on purpose. The four steps give you a path through it.

1. **Outline use cases, constraints and assumptions.** Gather requirements and scope the problem. Ask who uses it, how many users there are, how much data and traffic to expect, and the read to write ratio.
2. **Create a high level design.** Sketch the main components and connections. Justify your choices.
3. **Design core components.** Pick the important parts and go into detail.
4. **Scale the design.** Find bottlenecks, given the constraints, and fix them. Discuss the trade-offs.

Each step produces something: scope, a sketch, details, then a scaled design. Skip step 1 and you risk designing for the wrong requirements.

## Picture it

```mermaid
%% alt: Four steps in order, from requirements to high level design to core components to scaling; hearing the prompt and jumping straight to boxes with no requirements risks solving the wrong problem.
flowchart LR
  START[hear the prompt]:::main
  S1[1 Requirements: scope and numbers]:::main
  S2[2 High level design: boxes and arrows]:::main
  S3[3 Core components: deep dives]:::main
  S4[4 Scale: bottlenecks and trade-offs]:::main
  START e1@--> S1
  S1 e2@--> S2
  S2 e3@--> S3
  S3 e4@--> S4
  START e5@-.->|jump straight to boxes| S2
  S2 e6@-.-> W[risk: wrong requirements]:::fail
  class e1,e2,e3,e4 mainEdge
  class e5,e6 failEdge
```

## Trade-offs

### Use when

- The prompt is one line ("Design Twitter") and you do not know what to ask first: start with the step 1 questions.
- You finish a deep dive and the interviewer is quiet: go back to step 4 and name a bottleneck.
- You are asked to design something you have never built: the steps do not depend on the topic.

### Avoid when

- The interviewer redirects you to a component: follow them, do not finish your own script.
- You spend half the time on step 1: scope fast, state assumptions, move on (own advice, not from the primer).
- You skip stating assumptions: the interviewer cannot correct what they cannot hear.
