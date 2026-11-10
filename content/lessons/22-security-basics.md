---
id: security-basics
stage: 6
order: 22
kind: concept
title: Security basics
minutes: 30
summary: The four baseline security practices the primer expects, and where each one shows up in a design.
primer:
  - label: Security
    url: https://github.com/donnemartin/system-design-primer#security
links:
  - label: OWASP SQL Injection Prevention Cheat Sheet
    url: https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
  - label: OWASP Top 10
    url: https://owasp.org/www-project-top-ten/
recall:
  - id: four-basics
    q: What are the four baseline security practices the primer lists?
    a: Encrypt in transit and at rest. Sanitize all user inputs, or any input parameters exposed to the user, to prevent XSS and SQL injection. Use parameterized queries to prevent SQL injection. Use the principle of least privilege.
  - id: in-transit-vs-rest
    q: What is the difference between encrypting in transit and at rest?
    a: Not defined in the primer. In transit means data moving between machines, such as a client and a server. At rest means data stored, such as in a database (own explanation).
  - id: sqli-defense
    q: Which practice does the primer name specifically against SQL injection, besides sanitizing input?
    a: Use parameterized queries. OWASP's cheat sheet agrees that parameterized queries are the preferred pattern and discourages manually escaping inputs.
  - id: least-privilege
    q: What does least privilege mean, and how does OWASP apply it to a database?
    a: Give each account only the access it needs. OWASP says to minimize the privileges of every database account, give read-only accounts read access only, and not give application accounts DBA or admin access. OWASP presents this as a way to limit damage if an injection succeeds.
interview:
  prompt: "You have drawn a web app with clients, web servers and a database. Where do the baseline security practices apply?"
  points:
    - Say first that you know the basics, as the primer expects, and that security is a broad topic.
    - Encrypt in transit on the links, for example between the client and the web server, and encrypt at rest for the stored data (the mapping to the diagram is own inference, not from the primer).
    - "Sanitize and validate user input at the web tier. This is the primer's defense against XSS, and OWASP treats validation as an extra layer for SQL injection, not a replacement for parameterized queries."
    - "Use parameterized queries when the app talks to the database, to prevent SQL injection. Say both: validate input, and parameterize every query."
    - Give the app's database account only the privileges it needs, so a compromise does less damage (the damage-limiting reason comes from OWASP, not the primer).
---

## Idea

The primer says security is a broad topic. Unless you have considerable experience, a security background, or are applying for a job that needs it, you probably need only the basics. The primer also says its Security section could use updates, so it is thin.

The four basics:

- Encrypt in transit and at rest.
- Sanitize all user inputs, or any input parameters exposed to the user, to prevent XSS and SQL injection.
- Use parameterized queries to prevent SQL injection.
- Use the principle of least privilege.

Not from the primer: the "where" is your own reasoning. Encryption in transit covers the links between client, servers and database. Encryption at rest covers stored data. Input handling belongs where user input arrives. Parameterized queries belong where the app builds database queries. Least privilege applies to every account and service.

OWASP, an outside source, treats parameterized queries as the preferred defense against SQL injection and discourages manually escaping inputs. It lists least privilege as an extra defense that limits damage if an attack succeeds.

The two sources fit together. "Sanitize" is the primer's loose word. OWASP says do not rely on hand-escaping for SQL injection: bind values with parameterized queries, and treat validation as an extra layer (for example an allow-list for table names, which cannot be parameterized). Validation also helps against XSS. In an interview, say both.

OWASP's Top 10 is a good next read on common web risks (outside source).

## Picture it

```mermaid
%% alt: A client sends input to a web server over an encrypted link; the web server sanitizes it, queries the database with a parameterized query using a least-privilege account, and the data is encrypted at rest. Unsanitized input concatenated into a query is shown as a SQL injection risk.
flowchart LR
  C[client]:::main
  W[web server: sanitize input]:::main
  D[(database: encrypted at rest, least-privilege account)]:::main
  C e1@-->|encrypted in transit| W
  W e2@-->|parameterized query, also encrypted in transit| D
  W e3@-.->|query built by joining input into a string| X[SQL injection risk]:::fail
  class e1,e2 mainEdge
  class e3 failEdge
```

## Trade-offs

### Use when

- Any service takes user input: sanitize it and use parameterized queries, whatever the rest of the design looks like.
- Data crosses a network or sits in storage: encrypt it in transit and at rest.
- You hand out database or service accounts: start each one with the least access it needs.

### Avoid when

- Avoid building SQL by joining user text into a string. Use parameterized queries instead.
- Avoid giving the application's database account admin rights because it is easier. That makes a successful SQL injection far more damaging (OWASP calls it very dangerous; not the primer's concern).
- Avoid claiming the four basics make a system secure. The primer says they are probably all you need to know for most interviews, not a full security plan.
