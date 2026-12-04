import { type FormEvent, useEffect, useRef, useState } from "react";
import { type AppRoute } from "../types/navigation";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { ClubCrest } from "../components/ui/ClubCrest";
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
        <div className="ngwu-page-hero-top">
          <div className="ngwu-stack">
            <div className="ngwu-badge-row">
              <Badge tone="forest">Private 1v1 Online Lobby</Badge>
              <Badge tone="open">Stage 2 UI Preview — Sync in Stage 10</Badge>
            </div>
            <h1 className="ngwu-page-title">Join a Private 1v1 Match</h1>
            <p className="ngwu-page-lead">
              Private 1v1 online play is planned for a later stage. Preview room-code
              creation and validation below; no rooms are created or connected yet.
            </p>
          </div>
          <ClubCrest size="md" decorative />
        </div>
      </div>

      <div className="ngwu-two-col">
        <Card variant="highlight">
          <div className="ngwu-step-kicker">Host Room</div>
          <h2 className="ngwu-card-title">Create Private Room (Preview)</h2>
          <p className="ngwu-card-subtitle">
            In Stage 10, the server will issue authoritative room codes and enforce room
            capacity and reconnection tokens.
          </p>

          <div className="ngwu-room-code-box">
            <div>
              <div className="ngwu-room-code-label">Preview Room Code</div>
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
            <p className="ngwu-form-error" role="status" style={{ marginTop: "0.65rem" }}>
              Clipboard access is unavailable in this browser context. Select and copy
              the code manually.
            </p>
          ) : null}

          <div className="ngwu-action-row">
            <Button variant="secondary" onClick={handleGenerateCode}>
              Generate New Preview Code
            </Button>
            <Button variant="ghost" onClick={() => onNavigate("play")}>
              View Local Match Setup
            </Button>
          </div>
        </Card>

        <Card>
          <div className="ngwu-step-kicker">Enter Room</div>
          <h2 className="ngwu-card-title">Enter Friend&apos;s Room Code</h2>
          <p className="ngwu-card-subtitle">
            Enter the room code shared by your opponent. Real-time Socket.IO room
            connection is deferred until Stage 10.
          </p>

          <form className="ngwu-form" onSubmit={handleJoinSubmit} noValidate>
            <div className="ngwu-field">
              <label htmlFor="room-code-input" className="ngwu-label">
                Room Code
              </label>
              <input
                id="room-code-input"
                name="roomCode"
                type="text"
                className="ngwu-input ngwu-input--code"
                placeholder="e.g. NG4A7K"
                maxLength={8}
                autoCapitalize="characters"
                autoComplete="off"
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
              <div className="ngwu-status-banner ngwu-status-banner--forest" role="status">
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
