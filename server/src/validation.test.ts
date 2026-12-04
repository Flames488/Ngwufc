import { describe, expect, it } from "vitest";
import { isCreateSessionPayload } from "./validation.js";

describe("session payload validation", () => {
  it("accepts only an empty JSON object", () => {
    expect(isCreateSessionPayload({})).toBe(true);
    expect(isCreateSessionPayload({ playerName: "unexpected" })).toBe(false);
    expect(isCreateSessionPayload(null)).toBe(false);
    expect(isCreateSessionPayload([])).toBe(false);
    expect(isCreateSessionPayload("")).toBe(false);
  });
});
