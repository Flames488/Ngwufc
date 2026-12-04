import type { RoomRecord, SessionRecord } from "./models.js";

export interface SessionStore {
  create(session: SessionRecord): Promise<void>;
  get(id: string): Promise<SessionRecord | null>;
  delete(id: string): Promise<boolean>;
}

export interface RoomStore {
  create(room: RoomRecord): Promise<void>;
  get(id: string): Promise<RoomRecord | null>;
  delete(id: string): Promise<boolean>;
}

export class InMemorySessionStore implements SessionStore {
  private readonly records = new Map<string, SessionRecord>();

  async create(session: SessionRecord): Promise<void> {
    if (this.records.has(session.id)) {
      throw new Error(`Session already exists: ${session.id}`);
    }
    this.records.set(session.id, { ...session });
  }

  async get(id: string): Promise<SessionRecord | null> {
    const session = this.records.get(id);
    return session ? { ...session } : null;
  }

  async delete(id: string): Promise<boolean> {
    return this.records.delete(id);
  }
}

export class InMemoryRoomStore implements RoomStore {
  private readonly records = new Map<string, RoomRecord>();

  async create(room: RoomRecord): Promise<void> {
    if (this.records.has(room.id)) {
      throw new Error(`Room already exists: ${room.id}`);
    }
    this.records.set(room.id, { ...room });
  }

  async get(id: string): Promise<RoomRecord | null> {
    const room = this.records.get(id);
    return room ? { ...room } : null;
  }

  async delete(id: string): Promise<boolean> {
    return this.records.delete(id);
  }
}
