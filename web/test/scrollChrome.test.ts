import { describe, expect, it } from "vitest";
import { barHidden, nextPeak, showBackToTop } from "../src/logic/scrollChrome";

describe("showBackToTop", () => {
  it("shows only past one screen", () => {
    expect(showBackToTop(0, 800)).toBe(false);
    expect(showBackToTop(800, 800)).toBe(false);
    expect(showBackToTop(801, 800)).toBe(true);
  });
});

describe("barHidden", () => {
  it("stays shown near the top, even when scrolling down", () => {
    expect(barHidden(false, 0, 50, 64)).toBe(false);
    expect(barHidden(false, 60, 64, 64)).toBe(false);
  });
  it("treats negative y (rubber-band) as the top", () => {
    expect(barHidden(true, 500, -30, 64)).toBe(false);
  });
  it("hides when scrolling down past the bar", () => {
    expect(barHidden(false, 100, 140, 64)).toBe(true);
  });
  it("returns after scrolling up by the reveal delta from the lowest point", () => {
    expect(barHidden(true, 500, 490, 64)).toBe(false);
    expect(barHidden(true, 500, 450, 64)).toBe(false);
  });
  it("ignores a sub-threshold reversal", () => {
    expect(barHidden(true, 500, 495, 64)).toBe(true);
    expect(barHidden(true, 500, 500, 64)).toBe(true);
  });
  it("a jump hides the bar below the top, even upward, and never above it", () => {
    expect(barHidden(false, 900, 300, 64, true)).toBe(true);
    expect(barHidden(true, 900, 30, 64, true)).toBe(false);
  });
  it("after an upward jump, scrolling down again keeps the bar hidden (peak restarts at the landing)", () => {
    const peak = nextPeak(true, 900, 300, true);
    expect(peak).toBe(300);
    expect(barHidden(true, peak, 340, 64)).toBe(true);
  });
  it("without a jump the peak only rises while hidden, and follows y while shown", () => {
    expect(nextPeak(true, 500, 480, false)).toBe(500);
    expect(nextPeak(true, 500, 520, false)).toBe(520);
    expect(nextPeak(false, 500, 480, false)).toBe(480);
  });
});
