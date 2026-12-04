const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3001"
).replace(/\/+$/, "");

export interface AnonymousSession {
  id: string;
  createdAt: number;
}

export async function createAnonymousSession(): Promise<AnonymousSession> {
  const response = await fetch(`${API_BASE_URL}/api/v1/sessions`, {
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
