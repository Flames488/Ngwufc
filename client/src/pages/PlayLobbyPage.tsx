import { useEffect, useRef, useState } from "react";
import { TEAM_A_ROSTER, TEAM_B_ROSTER, type TeamSide } from "../data/roster";
import { type AppRoute } from "../types/navigation";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { ClubCrest } from "../components/ui/ClubCrest";
import { PlayerPortrait } from "../components/ui/PlayerPortrait";
import { ChevronRightIcon, PlayIcon } from "../components/ui/Icons";
import { PhaserPitch } from "../components/game/PhaserPitch";
import { LocalControls } from "../components/game/LocalControls";
import { createAnonymousSession } from "../api/sessions";
import { IDLE_CONTROL_INTENT, type LocalControlIntent } from "../game/input";

export interface PlayLobbyPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function PlayLobbyPage({ onNavigate }: PlayLobbyPageProps) {
  const previewRef = useRef<HTMLDivElement>(null);
  const [selectedTeam, setSelectedTeam] = useState<TeamSide>("A");
  const [kickoffPreviewOpen, setKickoffPreviewOpen] = useState(false);
  const [controlIntent, setControlIntent] = useState<LocalControlIntent>(
    IDLE_CONTROL_INTENT
  );
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isStartingSession, setIsStartingSession] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const selectedRoster = selectedTeam === "A" ? TEAM_A_ROSTER : TEAM_B_ROSTER;

  useEffect(() => {
    if (!kickoffPreviewOpen) return;

    const preview = previewRef.current;
    if (
      typeof preview?.scrollIntoView !== "function" ||
      navigator.userAgent.toLowerCase().includes("jsdom")
    ) {
      return;
    }

    const prefersReducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    preview.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  }, [kickoffPreviewOpen]);

  const handleKickoffPreview = async () => {
    if (kickoffPreviewOpen) {
      setKickoffPreviewOpen(false);
      return;
    }

    if (sessionId) {
      setKickoffPreviewOpen(true);
      return;
    }

    setSessionError(null);
    setIsStartingSession(true);
    try {
      const session = await createAnonymousSession();
      setSessionId(session.id);
      setKickoffPreviewOpen(true);
    } catch (error: unknown) {
      console.error("Unable to start a local match session:", error);
      setSessionError("Could not connect to the game server. Check that it is running and try again.");
    } finally {
      setIsStartingSession(false);
    }
  };

  return (
    <section className="ngwu-container ngwu-page" aria-label="Local Match Lobby">
      <div className="ngwu-page-hero">
        <div className="ngwu-page-hero-top">
          <div className="ngwu-stack">
            <div className="ngwu-badge-row">
              <Badge tone="gold">Local Match Setup</Badge>
              <Badge tone="open">Stage 7 Gameplay Preview</Badge>
            </div>
            <h1 className="ngwu-page-title">Play Now — Local Match Setup</h1>
            <p className="ngwu-page-lead">
              Enter the local gameplay preview with the official 14-player club
              allocation. Move, pass, shoot, tackle, and switch between controlled
              teammates; automated opposition and match rules remain future milestones.
            </p>
          </div>
          <ClubCrest size="md" decorative />
        </div>
      </div>

      <div className="ngwu-two-col">
        <Card variant="highlight">
          <div className="ngwu-step-kicker">Step 1</div>
          <h2 className="ngwu-card-title">Choose Your Side</h2>
          <p className="ngwu-card-subtitle">
            Roster numbering determines side allocation only: odd numbers play for Team
            A and even numbers play for Team B.
          </p>

          <div
            className="ngwu-tab-group"
            role="group"
            aria-label="Choose team side"
            style={{ marginTop: "1rem" }}
          >
            <button
              type="button"
              className="ngwu-tab"
              aria-pressed={selectedTeam === "A"}
              onClick={() => setSelectedTeam("A")}
            >
              Team A (Odd #1–#13)
            </button>
            <button
              type="button"
              className="ngwu-tab"
              aria-pressed={selectedTeam === "B"}
              onClick={() => setSelectedTeam("B")}
            >
              Team B (Even #2–#14)
            </button>
          </div>

          <div className="ngwu-squad-sheet-header">
            <h3 className="ngwu-squad-sheet-title">
              Eligible Club Pool — Team {selectedTeam} ({selectedRoster.length} Players)
            </h3>
            <Badge tone="forest">Fair Pool</Badge>
          </div>

          <div className="ngwu-squad-list">
            {selectedRoster.map((player) => (
              <div key={player.number} className="ngwu-squad-row">
                <div className="ngwu-squad-row-left">
                  <PlayerPortrait
                    player={player}
                    className="ngwu-squad-portrait"
                    decorative
                  />
                  <span className="ngwu-squad-num">#{player.number}</span>
                  <span className="ngwu-squad-name">{player.name}</span>
                </div>
                <span className="ngwu-squad-meta">{player.baseRatingLabel}</span>
              </div>
            ))}
          </div>
        </Card>

        <div className="ngwu-stack">
          <Card>
            <div className="ngwu-step-kicker">Step 2</div>
            <h2 className="ngwu-card-title">Match Rules &amp; Format Status</h2>
            <p className="ngwu-card-subtitle">
              Unconfirmed rules remain open until playtested and confirmed by the club
              owner.
            </p>
            <ul className="ngwu-rule-summary-list">
              <li>
                <strong>On-pitch count:</strong> Undecided (4-a-side working assumption
                awaiting confirmation)
              </li>
              <li>
                <strong>Match clock &amp; halves:</strong> Undecided (open for
                playtesting)
              </li>
              <li>
                <strong>Substitutions &amp; restarts:</strong> Undecided (no fixed
                starter/sub lock)
              </li>
              <li>
                <strong>Goalkeeper policy:</strong> Feet-only working concept (confirm
                across modes before Stage 9)
              </li>
            </ul>
            <Button
              variant="ghost"
              rightIcon={<ChevronRightIcon width={17} height={17} />}
              onClick={() => onNavigate("rules")}
            >
              Review All Open Rules
            </Button>
          </Card>

          <Card variant="highlight">
            <div className="ngwu-step-kicker">Step 3</div>
            <h2 className="ngwu-card-title">Kickoff Readiness</h2>
            <p className="ngwu-card-subtitle">
              Move the active player using the keyboard or touch controls below.
              Ball interactions are playable; automated teammate/opponent behavior
              and confirmed match rules are still future milestones.
            </p>
            <div className="ngwu-action-row">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                leftIcon={<PlayIcon width={18} height={18} />}
                onClick={() => void handleKickoffPreview()}
                disabled={isStartingSession}
              >
                {isStartingSession
                  ? "Connecting..."
                  : kickoffPreviewOpen
                    ? "Hide Kickoff Status"
                    : `Preview Team ${selectedTeam} Setup`}
              </Button>
            </div>

            {sessionError ? (
              <p className="ngwu-form-error" role="alert">
                {sessionError}
              </p>
            ) : null}

            {kickoffPreviewOpen ? (
              <>
                <div className="ngwu-status-banner" role="status">
                  <strong>Gameplay Preview:</strong> Team {selectedTeam} is selected.
                  Server session {sessionId?.slice(0, 8)} is ready. Local ball
                  interactions are active; goal detection does not award a score or
                  restart play automatically.
                </div>
                <div ref={previewRef} style={{ scrollMarginTop: "6rem" }}>
                  <PhaserPitch
                    teamLabel={`Team ${selectedTeam}`}
                    controlIntent={controlIntent}
                    playerNumber={selectedRoster[0].number}
                    playerTeam={selectedTeam}
                  />
                  <LocalControls
                    intent={controlIntent}
                    onIntentChange={setControlIntent}
                  />
                </div>
              </>
            ) : null}
          </Card>
        </div>
      </div>
    </section>
  );
}
