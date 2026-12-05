import heroFootballerUrl from "../assets/hero-footballer.jpg";
import type { AppRoute } from "../types/navigation";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { ChevronRightIcon, PlayIcon } from "../components/ui/Icons";

interface GameDashboardPageProps {
  onNavigate: (route: AppRoute) => void;
}

const GAME_MODES = [
  {
    name: "Quick Match",
    description: "A complete match will be available after ball physics and match rules are implemented.",
    status: "In development",
    previewAction: false,
  },
  {
    name: "Cup Journey",
    description: "Compete through an original NGWU FC tournament when match play is ready.",
    status: "Coming soon",
    previewAction: false,
  },
  {
    name: "Friend Match",
    description: "Private online rooms are not connected yet.",
    status: "Coming later",
    previewAction: true,
  },
] as const;

export function GameDashboardPage({ onNavigate }: GameDashboardPageProps) {
  return (
    <section className="ngwu-game-dashboard" aria-label="NGWU FC game dashboard">
      <section className="ngwu-dashboard-hero" aria-labelledby="ngwu-dashboard-title">
        <img
          className="ngwu-dashboard-player"
          src={heroFootballerUrl}
          alt=""
          aria-hidden="true"
        />
        <div className="ngwu-dashboard-hero-scrim" />
        <div className="ngwu-dashboard-hero-copy">
          <Badge tone="forest">GUEST PLAY · NO ACCOUNT REQUIRED</Badge>
          <h1 id="ngwu-dashboard-title">ONE TEAM. ONE DREAM.</h1>
          <p>
            Enter the NGWU FC game. Start with the player-control training preview;
            full matches and online modes are still in development.
          </p>
          <Button
            variant="primary"
            size="lg"
            leftIcon={<PlayIcon width={18} height={18} />}
            rightIcon={<ChevronRightIcon width={18} height={18} />}
            onClick={() => onNavigate("play")}
          >
            Start Training as Guest
          </Button>
        </div>
      </section>

      <section className="ngwu-dashboard-section" aria-labelledby="ngwu-modes-title">
        <div className="ngwu-dashboard-section-heading">
          <div>
            <span className="ngwu-dashboard-kicker">CHOOSE YOUR NEXT MOVE</span>
            <h2 id="ngwu-modes-title">Game Modes</h2>
          </div>
          <span className="ngwu-dashboard-guest-note">No sign-in to play</span>
        </div>
        <div className="ngwu-dashboard-mode-grid">
          <Card className="ngwu-dashboard-mode ngwu-dashboard-mode--available">
            <div className="ngwu-dashboard-mode-topline">
              <Badge tone="forest">Available</Badge>
              <span className="ngwu-dashboard-mode-number">01</span>
            </div>
            <h3>Training Ground</h3>
            <p>
              Move your selected player with keyboard or touch controls. This preview
              does not yet include a ball, teammates, or match results.
            </p>
            <Button
              variant="secondary"
              fullWidth
              rightIcon={<ChevronRightIcon width={17} height={17} />}
              onClick={() => onNavigate("play")}
            >
              Enter Training
            </Button>
          </Card>
          {GAME_MODES.map((mode, index) => (
            <Card key={mode.name} className="ngwu-dashboard-mode">
              <div className="ngwu-dashboard-mode-topline">
                <Badge tone="open">{mode.status}</Badge>
                <span className="ngwu-dashboard-mode-number">
                  {String(index + 2).padStart(2, "0")}
                </span>
              </div>
              <h3>{mode.name}</h3>
              <p>{mode.description}</p>
              {mode.previewAction ? (
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => onNavigate("join")}
                >
                  View room setup preview
                </Button>
              ) : (
                <button
                  type="button"
                  className="ngwu-dashboard-disabled-action"
                  disabled
                >
                  Not available yet
                </button>
              )}
            </Card>
          ))}
        </div>
      </section>

      <div className="ngwu-dashboard-lower-grid">
        <Card className="ngwu-dashboard-panel">
          <div className="ngwu-dashboard-section-heading">
            <div>
              <span className="ngwu-dashboard-kicker">PROGRESSION</span>
              <h2>Daily Quests</h2>
            </div>
            <Badge tone="open">Coming later</Badge>
          </div>
          <p>
            Quests and rewards will appear when match results can be verified by the
            server. No progress or currency is being awarded in this preview.
          </p>
        </Card>

        <Card className="ngwu-dashboard-panel">
          <div className="ngwu-dashboard-section-heading">
            <div>
              <span className="ngwu-dashboard-kicker">CLUB NEWS</span>
              <h2>Welcome to NGWU FC</h2>
            </div>
            <Badge tone="gold">Game update</Badge>
          </div>
          <p>
            Guest access is ready. Training is available now; squad management, the
            wallet, and full match modes will be introduced in later stages.
          </p>
        </Card>
      </div>
    </section>
  );
}
