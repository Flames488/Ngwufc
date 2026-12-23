import { describe, expect, it } from "vitest";
import { resolveServerUrl } from "./config";

describe("server URL configuration", () => {
  it("uses the hosted game server in production by default", () => {
    expect(resolveServerUrl({ isProduction: true })).toBe(
      "https://ngwufc.onrender.com"
    );
  });

  it("uses localhost in development by default", () => {
    expect(resolveServerUrl({ isProduction: false })).toBe(
      "http://localhost:3001"
    );
  });

  it("normalizes a configured server URL", () => {
    expect(
      resolveServerUrl({
        configuredUrl: "https://api.example.test///",
        isProduction: true,
      })
    ).toBe("https://api.example.test");
  });
});
