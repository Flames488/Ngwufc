import { SERVER_URL } from "./config.js";

export interface AnonymousSession {
  id: string;
  createdAt: number;
}

export async function createAnonymousSession(): Promise<AnonymousSession> {
  const response = await fetch(`${SERVER_URL}/api/v1/sessions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });

  if (!response.ok) {
    throw new Error(`Session request failed with status ${response.status}`);
  }

  const payload: unknown = await response.json();
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("session" in payload) ||
    typeof payload.session !== "object" ||
    payload.session === null ||
    !("id" in payload.session) ||
    typeof payload.session.id !== "string" ||
    payload.session.id.length === 0 ||
    !("createdAt" in payload.session) ||
    typeof payload.session.createdAt !== "number" ||
    !Number.isFinite(payload.session.createdAt)
  ) {
    throw new Error("Session API returned an invalid response");
  }

  return {
    id: payload.session.id,
    createdAt: payload.session.createdAt,
  };
}
