import { describe, expect, it } from "vitest";
import { revealRadius } from "../src/themeTransition";

describe("revealRadius", () => {
  it("reaches the farthest corner", () => {
    expect(revealRadius(0, 0, 300, 400)).toBe(500);
    expect(revealRadius(300, 400, 300, 400)).toBe(500);
    expect(revealRadius(150, 200, 300, 400)).toBe(250);
  });
  it("uses the far side from an off-centre point", () => {
    expect(revealRadius(290, 10, 300, 400)).toBeCloseTo(Math.hypot(290, 390));
  });
});
