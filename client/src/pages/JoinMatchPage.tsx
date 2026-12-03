import { type FormEvent, useEffect, useRef, useState } from "react";
import { type AppRoute } from "../types/navigation";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { CheckIcon, CopyIcon, UsersIcon } from "../components/ui/Icons";

export interface JoinMatchPageProps {
  onNavigate: (route: AppRoute) => void;
}

const ROOM_CODE_PATTERN = /^[A-Z0-9]{4,8}$/;

function generatePreviewCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "NG";
  for (let i = 0; i < 4; i += 1) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

function fallbackCopyText(text: string): boolean {
  if (typeof document === "undefined" || typeof document.execCommand !== "function") {
    return false;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  let success = false;
  try {
    success = document.execCommand("copy");
  } catch {
    success = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return success;
}

export function JoinMatchPage({ onNavigate }: JoinMatchPageProps) {
  const [createdCode, setCreatedCode] = useState<string>("NG4A7K");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "unavailable">("idle");
  const [roomInput, setRoomInput] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinedPreviewCode, setJoinedPreviewCode] = useState<string | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const scheduleCopyReset = () => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = setTimeout(() => {
      setCopyStatus("idle");
    }, 2200);
  };

  const handleGenerateCode = () => {
    setCreatedCode(generatePreviewCode());
    setCopyStatus("idle");
  };

  const handleCopyCode = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(createdCode);
        setCopyStatus("copied");
        scheduleCopyReset();
        return;
      }

      const fallbackOk = fallbackCopyText(createdCode);
      setCopyStatus(fallbackOk ? "copied" : "unavailable");
      scheduleCopyReset();
    } catch {
      const fallbackOk = fallbackCopyText(createdCode);
      setCopyStatus(fallbackOk ? "copied" : "unavailable");
      scheduleCopyReset();
    }
  };

  const handleJoinSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = roomInput.trim().toUpperCase();
    if (!ROOM_CODE_PATTERN.test(normalized)) {
      setJoinedPreviewCode(null);
      setJoinError("Enter a valid 4 to 8 character room code (letters and numbers only).");
      return;
    }

    setJoinError(null);
    setJoinedPreviewCode(normalized);
  };

  return (
    <section className="ngwu-container ngwu-page" aria-label="Join a Match Lobby">
      <div className="ngwu-page-hero">
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          <Badge tone="forest">Private 1v1 Online Lobby</Badge>
          <Badge tone="open">Stage 2 UI Preview — Sync in Stage 10</Badge>
        </div>
        <h1 className="ngwu-page-title">Join a Private 1v1 Match</h1>
        <p className="ngwu-page-lead">
          Online matches connect two friends on separate phones using a private room
          code or invite link, backed by an authoritative server in Stage 10. Here you
          can preview the room creation and join flows.
        </p>
      </div>

      <div className="ngwu-two-col">
        <Card variant="highlight">
          <Badge tone="gold">Host a Friend</Badge>
          <h2 style={{ margin: "0.75rem 0 0.4rem", fontSize: "1.2rem" }}>
            Create Private Room (Preview)
          </h2>
          <p style={{ margin: "0 0 1rem", color: "var(--ngwu-muted-white)", fontSize: "0.92rem", lineHeight: 1.5 }}>
            In Stage 10, the server will issue authoritative room codes and enforce room
            capacity and reconnection tokens.
          </p>

          <div className="ngwu-room-code-box">
            <div>
              <div style={{ fontSize: "0.75rem", color: "var(--ngwu-subtle-white)" }}>
                PREVIEW ROOM CODE
              </div>
              <div className="ngwu-room-code" data-testid="preview-room-code">
                {createdCode}
              </div>
            </div>
            <Button
              variant="ghost"
              leftIcon={
                copyStatus === "copied" ? (
                  <CheckIcon width={16} height={16} />
                ) : (
                  <CopyIcon width={16} height={16} />
                )
              }
              onClick={handleCopyCode}
            >
              {copyStatus === "copied" ? "Copied" : "Copy"}
            </Button>
          </div>

          {copyStatus === "unavailable" ? (
            <p className="ngwu-form-error" role="status" style={{ marginTop: "0.55rem" }}>
              Clipboard access is unavailable in this browser context. Select and copy the code manually.
            </p>
          ) : null}

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "1rem" }}>
            <Button variant="secondary" onClick={handleGenerateCode}>
              Generate New Preview Code
            </Button>
            <Button variant="ghost" onClick={() => onNavigate("play")}>
              Practice Local vs AI
            </Button>
          </div>
        </Card>

        <Card>
          <Badge tone="forest">Join by Code</Badge>
          <h2 style={{ margin: "0.75rem 0 0.4rem", fontSize: "1.2rem" }}>
            Enter Friend&apos;s Room Code
          </h2>
          <p style={{ margin: "0 0 1rem", color: "var(--ngwu-muted-white)", fontSize: "0.92rem", lineHeight: 1.5 }}>
            Enter the room code shared by your opponent. Real-time Socket.IO room
            connection is deferred until Stage 10.
          </p>

          <form onSubmit={handleJoinSubmit} style={{ display: "grid", gap: "0.9rem" }} noValidate>
            <div className="ngwu-field">
              <label htmlFor="room-code-input" className="ngwu-label">
                Room Code
              </label>
              <input
                id="room-code-input"
                name="roomCode"
                type="text"
                className="ngwu-input"
                placeholder="e.g. NG4A7K"
                maxLength={8}
                autoCapitalize="characters"
                value={roomInput}
                onChange={(event) => {
                  setRoomInput(event.target.value);
                  if (joinError) setJoinError(null);
                }}
              />
            </div>

            {joinError ? (
              <p className="ngwu-form-error" role="alert">
                {joinError}
              </p>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              leftIcon={<UsersIcon width={19} height={19} />}
            >
              Validate &amp; Preview Join
            </Button>

            {joinedPreviewCode ? (
              <div
                role="status"
                style={{
                  padding: "0.85rem",
                  borderRadius: "0.6rem",
                  border: "1px solid var(--ngwu-border-forest)",
                  background: "rgba(19, 78, 46, 0.35)",
                  fontSize: "0.88rem",
                  lineHeight: 1.5,
                }}
              >
                Room code <strong>{joinedPreviewCode}</strong> passed client format
                validation. Live Socket.IO room joining will connect in{" "}
                <strong>Stage 10</strong>.
              </div>
            ) : null}
          </form>
        </Card>
      </div>
    </section>
  );
}
