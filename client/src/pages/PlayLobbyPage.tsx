import { useState } from "react";
import { TEAM_A_ROSTER, TEAM_B_ROSTER, type TeamSide } from "../data/roster";
import { type AppRoute } from "../types/navigation";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { ChevronRightIcon, PlayIcon } from "../components/ui/Icons";

export interface PlayLobbyPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function PlayLobbyPage({ onNavigate }: PlayLobbyPageProps) {
  const [selectedTeam, setSelectedTeam] = useState<TeamSide>("A");
  const [kickoffPreviewOpen, setKickoffPreviewOpen] = useState(false);

  const selectedRoster = selectedTeam === "A" ? TEAM_A_ROSTER : TEAM_B_ROSTER;

  return (
    <section className="ngwu-container ngwu-page" aria-label="Local Match Lobby">
      <div className="ngwu-page-hero">
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          <Badge tone="gold">Local Match vs AI</Badge>
          <Badge tone="open">Stage 2 Lobby Preview</Badge>
        </div>
        <h1 className="ngwu-page-title">Play Now — Local Match Setup</h1>
        <p className="ngwu-page-lead">
          First milestone focus: a responsive local match against AI on mobile and
          desktop. Team selection and lineup preview use the official 14-player club
          allocation while keeping unconfirmed match rules open.
        </p>
      </div>

      <div className="ngwu-two-col">
        <Card variant="highlight">
          <h2 style={{ margin: "0 0 0.75rem", fontSize: "1.2rem" }}>
            1. Choose Your Side
          </h2>
          <p style={{ margin: "0 0 1rem", color: "var(--ngwu-muted-white)", fontSize: "0.92rem" }}>
            Roster numbering determines side allocation only: odd numbers play for Team
            A and even numbers play for Team B.
          </p>

          <div className="ngwu-tab-group" role="group" aria-label="Choose team side">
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

          <div style={{ marginTop: "1.25rem" }}>
            <h3 style={{ margin: "0 0 0.65rem", fontSize: "0.95rem", color: "var(--ngwu-gold-bright)" }}>
              Eligible Club Pool — Team {selectedTeam} ({selectedRoster.length} Players)
            </h3>
            <div style={{ display: "grid", gap: "0.45rem" }}>
              {selectedRoster.map((player) => (
                <div
                  key={player.number}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "0.55rem 0.75rem",
                    borderRadius: "0.5rem",
                    background: "rgba(255, 255, 255, 0.04)",
                    border: "1px solid var(--ngwu-border-subtle)",
                  }}
                >
                  <span>
                    <strong>#{player.number}</strong> {player.name}
                  </span>
                  <span style={{ fontSize: "0.78rem", color: "var(--ngwu-subtle-white)" }}>
                    {player.baseRatingLabel}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          <Card>
            <Badge tone="open">Provisional Match Settings</Badge>
            <h2 style={{ margin: "0.75rem 0 0.5rem", fontSize: "1.2rem" }}>
              2. Match Rules &amp; Format Status
            </h2>
            <ul
              style={{
                margin: "0 0 1rem",
                paddingLeft: "1.15rem",
                color: "var(--ngwu-muted-white)",
                lineHeight: 1.65,
                fontSize: "0.92rem",
              }}
            >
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
            <h2 style={{ margin: "0 0 0.5rem", fontSize: "1.2rem" }}>
              3. Kickoff Readiness
            </h2>
            <p style={{ margin: "0 0 1rem", color: "var(--ngwu-muted-white)", fontSize: "0.92rem" }}>
              Phaser 3 pitch rendering arrives in Stage 4 and local AI simulation in
              later stages. Preview the Stage 2 kickoff handoff below.
            </p>
            <Button
              variant="primary"
              size="lg"
              fullWidth
              leftIcon={<PlayIcon width={18} height={18} />}
              onClick={() => setKickoffPreviewOpen((prev) => !prev)}
            >
              {kickoffPreviewOpen
                ? "Hide Kickoff Status"
                : `Prepare Match (Team ${selectedTeam} vs AI)`}
            </Button>

            {kickoffPreviewOpen ? (
              <div
                role="status"
                style={{
                  marginTop: "0.9rem",
                  padding: "0.85rem",
                  borderRadius: "0.6rem",
                  border: "1px solid var(--ngwu-border-gold)",
                  background: "rgba(212, 175, 55, 0.1)",
                  fontSize: "0.88rem",
                  lineHeight: 1.5,
                }}
              >
                <strong>Stage 2 Boundary:</strong> Team {selectedTeam} is selected in UI
                state. Live 2D pitch mounting starts in <strong>Stage 4</strong> once
                Phaser 3 is integrated.
              </div>
            ) : null}
          </Card>
        </div>
      </div>
    </section>
  );
}
