import { describe, expect, it } from "vitest";
import { MAX_IMPORT_BYTES, NOT_SAVED, SAFETY_COPY_FAILED, resultMessage, tooLarge } from "../src/logic/backup";

describe("tooLarge", () => {
  it("rejects only files over the limit", () => {
    expect(tooLarge(MAX_IMPORT_BYTES)).toBe(false);
    expect(tooLarge(MAX_IMPORT_BYTES + 1)).toBe(true);
  });
});

describe("resultMessage", () => {
  it("is plain success when saved with a safety copy", () => {
    expect(resultMessage("Done.", "key", true)).toEqual({
      text: "Done.",
      error: false,
    });
  });
  it("flags a failed save as an error", () => {
    expect(resultMessage("Done.", "key", false)).toEqual({
      text: `Done. ${NOT_SAVED}`,
      error: true,
    });
  });
  it("flags a missing safety copy", () => {
    expect(resultMessage("Done.", null, true)).toEqual({
      text: `Done. ${SAFETY_COPY_FAILED}`,
      error: true,
    });
  });
  it("reports both problems", () => {
    expect(resultMessage("Done.", null, false).text).toBe(`Done. ${SAFETY_COPY_FAILED} ${NOT_SAVED}`);
  });
});
