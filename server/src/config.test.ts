import { describe, expect, it } from "vitest";
import { getClientOrigins } from "./config.js";

describe("client origin configuration", () => {
  it("allows the production Vercel app by default", () => {
    expect(getClientOrigins({ nodeEnv: "production" })).toEqual([
      "https://ngwufc.vercel.app",
    ]);
  });

  it("keeps a configured production origin and the canonical Vercel app allowed", () => {
    expect(
      getClientOrigins({
        configuredOrigin: "http://localhost:5173",
        nodeEnv: "production",
      })
    ).toEqual(["http://localhost:5173", "https://ngwufc.vercel.app"]);
  });

  it("uses localhost for development by default", () => {
    expect(getClientOrigins({ nodeEnv: "development" })).toEqual([
      "http://localhost:5173",
    ]);
  });
});
