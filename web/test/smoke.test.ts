import { describe, expect, it } from "vitest";
import { parseRoute } from "../src/router";
import roadmap from "../../content/roadmap.json";

describe("scaffold smoke", () => {
  it("maps every hash route and falls back to Today", () => {
    expect(parseRoute("")).toEqual({ name: "today" });
    expect(parseRoute("#/")).toEqual({ name: "today" });
    expect(parseRoute("#/lesson/load-balancers")).toEqual({ name: "lesson", id: "load-balancers" });
    expect(parseRoute("#/warmup")).toEqual({ name: "warmup" });
    expect(parseRoute("#/roadmap")).toEqual({ name: "roadmap" });
    expect(parseRoute("#/neetcode")).toEqual({ name: "neetcode" });
    expect(parseRoute("#/backup")).toEqual({ name: "backup" });
    expect(parseRoute("#/nope")).toEqual({ name: "today" });
    expect(parseRoute("#/lesson/%")).toEqual({ name: "today" });
    expect(parseRoute("#/lesson/%E0%A4%A")).toEqual({ name: "today" });
  });

  it("roadmap has 8 Stages and 31 unique Lesson ids", () => {
    expect(roadmap.stages.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const ids = roadmap.stages.flatMap((s) => s.lessons.map((l) => l.id));
    expect(ids).toHaveLength(31);
    expect(new Set(ids).size).toBe(31);
  });

  it("roadmap matches spec section 9: per-Stage counts and ordered ids", () => {
    expect(roadmap.stages.map((s) => s.lessons.length)).toEqual([5, 5, 6, 2, 1, 3, 4, 5]);
    expect(roadmap.stages.flatMap((s) => s.lessons.map((l) => l.id))).toEqual([
      "interview-approach",
      "performance-scalability",
      "back-of-envelope",
      "cap-consistency",
      "availability-patterns",
      "dns",
      "cdn",
      "load-balancers",
      "reverse-proxy",
      "application-layer",
      "rdbms-acid",
      "replication",
      "federation-sharding",
      "denormalization-sql-tuning",
      "nosql-families",
      "sql-or-nosql",
      "where-to-cache",
      "cache-update-strategies",
      "queues-back-pressure",
      "http-tcp-udp",
      "rpc-vs-rest",
      "security-basics",
      "pastebin-url-shortener",
      "twitter-timeline-search",
      "web-crawler",
      "mint",
      "social-graph",
      "search-kv-store",
      "sales-rank",
      "scale-on-aws",
      "mock-interview",
    ]);
  });
});
