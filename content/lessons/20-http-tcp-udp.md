---
id: http-tcp-udp
stage: 6
order: 20
kind: concept
title: HTTP, TCP, UDP
minutes: 30
summary: What HTTP asks for, and how TCP and UDP trade reliability against speed underneath it.
primer:
  - label: Communication
    url: https://github.com/donnemartin/system-design-primer#communication
  - label: Hypertext transfer protocol (HTTP)
    url: https://github.com/donnemartin/system-design-primer#hypertext-transfer-protocol-http
  - label: Transmission control protocol (TCP)
    url: https://github.com/donnemartin/system-design-primer#transmission-control-protocol-tcp
  - label: User datagram protocol (UDP)
    url: https://github.com/donnemartin/system-design-primer#user-datagram-protocol-udp
recall:
  - id: http-basics
    q: What is HTTP, and what does it sit on top of?
    a: A request/response protocol for encoding and transporting data between a client and a server. A basic request is a verb plus a resource. It is an application layer protocol that relies on lower-level protocols such as TCP and UDP.
  - id: idempotent-verbs
    q: Which common HTTP verbs are idempotent, and what does idempotent mean?
    a: GET, PUT and DELETE are idempotent. POST and PATCH are not. Idempotent means it can be called many times without different outcomes.
  - id: tcp-guarantees
    q: How does TCP guarantee packets arrive in order and uncorrupted?
    a: Sequence numbers and checksum fields on each packet, plus acknowledgement packets and automatic retransmission. If the sender gets no correct response it resends, and after multiple timeouts the connection is dropped.
  - id: tcp-cost
    q: What does TCP cost you?
    a: Its guarantees cause delays and generally make it less efficient than UDP. Web servers keep many TCP connections open for high throughput, which uses high memory. Connection pooling can help, and so can UDP where it fits.
  - id: pick-udp
    q: Name the three primer conditions for choosing UDP over TCP.
    a: You need the lowest latency, late data is worse than loss of data, or you want to implement your own error correction.
interview:
  prompt: "A multiplayer game needs account signup and live player positions. Which transport would you use for each, and why?"
  points:
    - Signup is HTTP over TCP. You need all the data to arrive intact, and TCP resends lost packets and keeps them in order.
    - Live positions suit UDP. The primer lists realtime multiplayer games as a UDP fit, where lowest latency matters and late data is worse than loss. Positions fit that rule because the next update replaces an old one (own reasoning, applying the primer's rule).
    - TCP's guarantees cause delays and make it less efficient than UDP, which is the price of reliability.
    - UDP gives only datagram-level guarantees. Datagrams might arrive out of order or not at all, so you may need your own error correction.
    - Signup is a POST, which is not idempotent. Retrying it after a timeout could create two accounts (own inference, not from the primer).
---

## Idea

HTTP is a request/response protocol. A client sends a request, which is a verb and a resource, and the server sends back a response with the content and completion status. Because each message is self-contained, it can pass through many routers and servers that do load balancing, caching, encryption and compression.

The verbs you should know: GET reads and is idempotent and safe. POST creates a resource or triggers a process and is not idempotent. PUT creates or replaces and is idempotent. PATCH partially updates and is not idempotent. DELETE deletes and is idempotent. Idempotent means it can be called many times without different outcomes.

HTTP is an application layer protocol that relies on TCP and UDP below it.

TCP is connection-oriented. It uses a handshake to open and close, and guarantees packets reach the destination in order and uncorrupted, using sequence numbers, checksums, acknowledgements and resending. That costs delay.

UDP is connectionless. Datagrams might arrive out of order or not at all, and there is no congestion control. With fewer guarantees it is generally more efficient. Use UDP for real time cases such as VoIP, video chat, streaming and multiplayer games.

## Picture it

```mermaid
%% alt: A client sends TCP packets with sequence numbers and checksums to a server, which acknowledges them; with no correct response the client resends, and after multiple timeouts the connection is dropped. A separate UDP datagram goes to a receiver with no guarantee.
flowchart LR
  C[client]:::main
  S[server]:::main
  C e1@-->|TCP: packets with sequence numbers and checksums| S
  S e2@-->|acknowledgement| C
  C e3@-.->|no correct response: resend| S
  C e4@-.->|multiple timeouts| D[connection dropped]:::fail
  C e5@-->|UDP: datagram, no guarantee| U[receiver]
  class e1,e2,e5 mainEdge
  class e3,e4 failEdge
```

## Trade-offs

### Use when

- You need all the data to arrive intact, for example a web server, database info, SMTP, FTP or SSH: choose TCP.
- You want TCP to make a best estimate use of the network throughput for you.
- You need the lowest latency, or late data is worse than loss, such as a voice call or realtime game: choose UDP.

### Avoid when

- Avoid UDP when you cannot afford missing or reordered data and do not want to write your own error correction.
- Avoid TCP when its delays are unacceptable for a real time use case, because its guarantees cost efficiency.
- Many open TCP connections use high memory, for example between web server threads and a cache server. Connection pooling can help, and so can UDP where it fits.
