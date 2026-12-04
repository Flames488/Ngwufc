import { describe, expect, it } from "vitest";
import { InMemoryRoomStore, InMemorySessionStore } from "./stores.js";

describe("in-memory data stores", () => {
  it("creates, reads, and deletes session records", async () => {
    const store = new InMemorySessionStore();
    const session = { id: "session-1", createdAt: 123 };

    await store.create(session);
    expect(await store.get(session.id)).toEqual(session);
    expect(await store.delete(session.id)).toBe(true);
    expect(await store.get(session.id)).toBeNull();
    expect(await store.delete(session.id)).toBe(false);
  });

  it("creates, reads, and deletes room records without imposing match rules", async () => {
    const store = new InMemoryRoomStore();
    const room = { id: "room-1", createdAt: 456 };

    await store.create(room);
    expect(await store.get(room.id)).toEqual(room);
    expect(await store.delete(room.id)).toBe(true);
    expect(await store.get(room.id)).toBeNull();
  });

  it("rejects duplicate record identifiers", async () => {
    const store = new InMemorySessionStore();
    const session = { id: "session-1", createdAt: 123 };

    await store.create(session);
    await expect(store.create(session)).rejects.toThrow("Session already exists");
  });
});
