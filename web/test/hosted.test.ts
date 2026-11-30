import { describe, expect, it } from "vitest";
import { isHostedCopy, syncAvailable, withoutSignInParams } from "../src/logic/hosted";

describe("syncAvailable", () => {
  const keys = { url: "https://abc.supabase.co", key: "anon" };
  const on = (href: string, k = keys) => syncAvailable(new URL(href), k.url, k.key);

  it("on http(s) pages with both keys set: the hosted copy and the dev server", () => {
    expect(on("https://danie1le.github.io/interview-quest/#/")).toBe(true);
    expect(on("http://localhost:5173/#/backup")).toBe(true);
  });

  it("never on a file opened from disk", () => {
    expect(on("file:///C:/interview-quest/web/dist/index.html")).toBe(false);
  });

  it("never while either key is empty", () => {
    expect(on("https://danie1le.github.io/", { url: "", key: "anon" })).toBe(false);
    expect(on("https://danie1le.github.io/", { url: keys.url, key: "" })).toBe(false);
  });
});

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

describe("withoutSignInParams", () => {
  it("removes what a return from Google adds, success or failure, and keeps the rest", () => {
    const back = "https://x.github.io/iq/?code=abc&sb_flow_id=f1&keep=1#/backup";
    expect(withoutSignInParams(back)).toBe("https://x.github.io/iq/?keep=1#/backup");
    const failed = "https://x.github.io/iq/?error=access_denied&error_code=403&error_description=No#/backup";
    expect(withoutSignInParams(failed)).toBe("https://x.github.io/iq/#/backup");
  });

  it("leaves an address without them as it is", () => {
    expect(withoutSignInParams("http://localhost:5173/#/")).toBe("http://localhost:5173/#/");
  });
});
