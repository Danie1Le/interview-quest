---
# fixture: valid mock Lesson, no recall (test text, not real content)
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
interview:
  prompt: Design a chat service for 1M daily users.
  points:
    - Stated the requirements and the scale.
    - Drew the high-level design.
    - Named the bottleneck and how to scale it.
---

## Model answer

Start with the use cases, then estimate, then draw the core path.
