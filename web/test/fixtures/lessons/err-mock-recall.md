---
# fixture: error: non-empty `recall` on a mock Lesson
id: mock-interview
stage: 8
order: 31
kind: mock
title: Mock interview and review
minutes: 60
summary: A timed solo run on one unseen question, then self-review.
primer:
  - label: Additional system design interview questions
    url: https://github.com/donnemartin/system-design-primer#additional-system-design-interview-questions
recall:
  - id: first-step
    q: What comes first?
    a: The use cases.
interview:
  prompt: Design a chat service for 1M daily users.
  points:
    - Stated the requirements and the scale.
    - Drew the high-level design.
    - Named the bottleneck and how to scale it.
---

## Model answer

Start with the use cases, then estimate, then draw the core path.
