import { describe, expect, it } from "vitest";
import { isHostedCopy } from "../src/logic/hosted";

const at = (href: string) => isHostedCopy(new URL(href));

describe("isHostedCopy", () => {
  it("local copy: the built file opened from disk", () => {
    expect(at("file:///C:/Users/me/interview-quest/web/dist/index.html#/")).toBe(false);
  });

  it("local copy: the dev server on localhost, 127.0.0.1 or [::1]", () => {
    expect(at("http://localhost:5173/#/roadmap")).toBe(false);
    expect(at("http://127.0.0.1:4173/")).toBe(false);
    expect(at("http://[::1]:5173/")).toBe(false);
  });

  it("hosted copy: served over https or http from any other host", () => {
    expect(at("https://danie1le.github.io/interview-quest/#/")).toBe(true);
    expect(at("http://example.org/interview-quest/")).toBe(true);
  });
});
