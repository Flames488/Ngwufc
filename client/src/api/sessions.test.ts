import { afterEach, describe, expect, it, vi } from "vitest";
import { createAnonymousSession } from "./sessions";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("anonymous session API", () => {
  it("creates a session through the backend and returns its validated data", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      {
        ok: true,
        status: 201,
        json: async () => ({ session: { id: "session-123", createdAt: 1234 } }),
      }
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(createAnonymousSession()).resolves.toEqual({
      id: "session-123",
      createdAt: 1234,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3001/api/v1/sessions",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      }
    );
  });

  it("surfaces failed responses and invalid response data", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn()
        .mockResolvedValueOnce({ ok: false, status: 503 })
        .mockResolvedValueOnce({ ok: true, status: 201, json: async () => ({ session: {} }) })
    );

    await expect(createAnonymousSession()).rejects.toThrow("status 503");
    await expect(createAnonymousSession()).rejects.toThrow("invalid response");
  });
});
