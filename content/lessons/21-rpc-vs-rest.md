---
id: rpc-vs-rest
stage: 6
order: 21
kind: concept
title: RPC vs REST
minutes: 30
summary: Two ways to expose a service over the network, and why RPC suits internal calls while REST suits public APIs.
primer:
  - label: Remote procedure call (RPC)
    url: https://github.com/donnemartin/system-design-primer#remote-procedure-call-rpc
  - label: Representational state transfer (REST)
    url: https://github.com/donnemartin/system-design-primer#representational-state-transfer-rest
  - label: RPC and REST calls comparison
    url: https://github.com/donnemartin/system-design-primer#rpc-and-rest-calls-comparison
recall:
  - id: rpc-idea
    q: What is an RPC, and what is it focused on exposing?
    a: A client causes a procedure to execute in a different address space, usually a remote server, coded as if it were a local call. RPC is focused on exposing behaviors.
  - id: rest-idea
    q: What is REST focused on, and what two properties must its communication have?
    a: REST is focused on exposing data, as resources the client acts on. All communication must be stateless and cacheable.
  - id: rpc-downsides
    q: Name two disadvantages of RPC.
    a: "Any two of: clients become tightly coupled to the service implementation, a new API must be defined for every new operation or use case, it can be difficult to debug, or you might not leverage existing technologies out of the box (for example caching on Squid takes extra effort)."
  - id: rest-downsides
    q: Name two disadvantages of REST.
    a: "Any two of: poor fit when resources are not in a simple hierarchy, only a few verbs that sometimes do not fit, nested resources need multiple round trips per view, or responses grow over time so older clients get fields they do not need."
  - id: resign-call
    q: How would "resign" look as an RPC call and as a REST call?
    a: RPC is POST /resign with a body holding the person id. REST is DELETE /persons/1234.
interview:
  prompt: "Your team is building an internal service-to-service API and a public API for third parties. Would you use RPC or REST for each?"
  points:
    - RPC is often used for performance reasons with internal communications, because you can hand-craft native calls to fit your use cases.
    - HTTP APIs following REST tend to be used more often for public APIs. REST minimizes coupling between client and server.
    - Name the RPC costs for the internal side, namely tight coupling to the implementation and harder debugging.
    - Name the REST costs for the public side, namely extra round trips for nested resources and payloads that grow over time.
    - REST is stateless, so it is great for horizontal scaling and partitioning.
    - Which to pick is a judgment call and the primer gives tendencies, not rules (own inference).
---

## Idea

Both are ways for a client to call a service over the network.

In an RPC, the client calls a procedure that runs on a remote server, written as if it were a local call. A client stub packs (marshals) the procedure id and arguments into a message, the OS sends it, and a server stub unpacks it and calls the matching procedure. The response flows back the same way. Remote calls are usually slower and less reliable than local ones, so it helps to tell them apart from local calls. Popular frameworks include Protobuf, Thrift and Avro. RPC exposes behaviors, such as `POST /resign`.

REST is a client/server style where the client acts on resources the server manages. It uses URIs for resources, verbs for actions, status codes for errors, and all communication is stateless and cacheable. REST exposes data, such as `DELETE /persons/1234`.

The primer's rule of thumb: RPC is often used for internal communication where performance matters, and REST-style HTTP APIs are used more for public APIs.

## Picture it

```mermaid
%% alt: An internal client calls a client stub, which packs the call and sends it to a server stub, which calls the server procedure and returns the response. A public client instead sends a verb and a URI to the server, which returns a representation of the resource.
flowchart LR
  IC[internal client]:::main
  CS[client stub: packs procedure id and arguments]
  SS[server stub: unpacks and calls procedure]
  SP[server procedure]:::main
  PC[public client]
  RS[server: resources behind URIs]
  IC e1@--> CS
  CS e2@-->|message sent by OS| SS
  SS e3@--> SP
  SP e4@-.->|response, same steps in reverse| SS
  SS e7@-.-> CS
  CS e8@-.-> IC
  PC e5@-->|verb + URI, stateless| RS
  RS e6@-.->|representation of the resource| PC
  class e1,e2,e3,e4,e7,e8 mainEdge
  class e5,e6 mainEdge
```

## Trade-offs

### Use when

- Internal calls where performance matters: RPC is often used here, because you can hand-craft native calls to fit your use cases.
- You know your target platform and want to control how your logic is accessed and how errors are handled: the primer says to choose a native library (SDK) in that case.
- A public API where you want low coupling between client and server, with stateless calls that scale horizontally: choose REST.

### Avoid when

- Avoid RPC when clients should not be tied to your implementation, or when you rely on existing tools such as caching servers to work out of the box.
- Avoid REST for operations that do not map to a few verbs, such as moving expired documents to an archive folder.
- Avoid REST when one screen needs deeply nested data: it takes multiple round trips, which hurts mobile clients on variable networks.
