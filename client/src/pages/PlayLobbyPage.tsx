import { useState } from "react";
import { TEAM_A_ROSTER, TEAM_B_ROSTER, type TeamSide } from "../data/roster";
import { type AppRoute } from "../types/navigation";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { ClubCrest } from "../components/ui/ClubCrest";
import { ChevronRightIcon, PlayIcon } from "../components/ui/Icons";
import { PhaserPitch } from "../components/game/PhaserPitch";
import { LocalControls } from "../components/game/LocalControls";
import { IDLE_CONTROL_INTENT, type LocalControlIntent } from "../game/input";

export interface PlayLobbyPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function PlayLobbyPage({ onNavigate }: PlayLobbyPageProps) {
  const [selectedTeam, setSelectedTeam] = useState<TeamSide>("A");
  const [kickoffPreviewOpen, setKickoffPreviewOpen] = useState(false);
  const [controlIntent, setControlIntent] = useState<LocalControlIntent>(
    IDLE_CONTROL_INTENT
  );

  const selectedRoster = selectedTeam === "A" ? TEAM_A_ROSTER : TEAM_B_ROSTER;

  return (
    <section className="ngwu-container ngwu-page" aria-label="Local Match Lobby">
      <div className="ngwu-page-hero">
        <div className="ngwu-page-hero-top">
          <div className="ngwu-stack">
            <div className="ngwu-badge-row">
              <Badge tone="gold">Local Match vs AI</Badge>
              <Badge tone="open">Stage 2 Lobby Preview</Badge>
            </div>
            <h1 className="ngwu-page-title">Play Now — Local Match Setup</h1>
            <p className="ngwu-page-lead">
              Preview the planned local-match setup on phones and desktop. Team
              selection uses the official 14-player club allocation; the pitch and AI
              match are not available yet.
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
              The responsive Stage 4 pitch shell is mounted below for visual preview.
              Match simulation and AI remain deferred to later stages.
            </p>
            <div className="ngwu-action-row">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                leftIcon={<PlayIcon width={18} height={18} />}
                onClick={() => setKickoffPreviewOpen((prev) => !prev)}
              >
                {kickoffPreviewOpen
                  ? "Hide Kickoff Status"
                  : `Preview Team ${selectedTeam} Setup`}
              </Button>
            </div>

            {kickoffPreviewOpen ? (
              <>
                <div className="ngwu-status-banner" role="status">
                  <strong>Stage 4 Pitch Preview:</strong> Team {selectedTeam} is selected
                  in UI state only. No live match is running.
                </div>
                <PhaserPitch
                  teamLabel={`Team ${selectedTeam}`}
                  controlIntent={controlIntent}
                />
                <LocalControls
                  intent={controlIntent}
                  onIntentChange={setControlIntent}
                />
              </>
            ) : null}
          </Card>
        </div>
      </div>
    </section>
  );
}
