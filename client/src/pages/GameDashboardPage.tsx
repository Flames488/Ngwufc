import type { AppRoute } from "../types/navigation";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import {
  ChevronRightIcon,
  PlayIcon,
  TrophyIcon,
  UsersIcon,
  BoltIcon,
} from "../components/ui/Icons";

interface GameDashboardPageProps {
  onNavigate: (route: AppRoute) => void;
}

const GAME_MODES = [
  {
    name: "Local 4v4 Match",
    description:
      "Play as a guest with four players per side, score tracking, and restart stoppages. Match duration remains undecided.",
    status: "Playable now",
    number: "02",
  },
  {
    name: "Cup Journey",
    description:
      "Build your run through an original NGWU FC tournament. Tournament progression is coming later.",
    status: "Coming soon",
    number: "03",
  },
  {
    name: "Friend Match",
    description:
      "Create a private room as a guest and play the opposing team online.",
    status: "Playable now",
    number: "04",
  },
] as const;

export function GameDashboardPage({ onNavigate }: GameDashboardPageProps) {
  return (
    <section className="ngwu-game-dashboard" aria-label="NGWU FC game dashboard">
      <div className="ngwu-dashboard-welcome">
        <div>
          <span className="ngwu-dashboard-kicker">YOUR CLUB. YOUR GAME.</span>
          <h1>Welcome to NGWU FC</h1>
          <p>Your football journey starts here. Pick a mode and get on the pitch.</p>
        </div>
        <Badge tone="forest" dot>Guest session</Badge>
      </div>

      <section className="ngwu-dashboard-hero" aria-labelledby="ngwu-dashboard-title">
        <div className="ngwu-dashboard-hero-art" aria-hidden="true">
          <img
            className="ngwu-dashboard-player"
            src="/player_face.jpeg"
            alt=""
            fetchPriority="high"
          />
        </div>
        <div className="ngwu-dashboard-hero-scrim" />
        <div className="ngwu-dashboard-hero-copy">
          <div className="ngwu-dashboard-hero-eyebrow">
            <span className="ngwu-dashboard-live-dot" />
            THE ULTIMATE FOOTBALL GAME
          </div>
          <h2 id="ngwu-dashboard-title">
            ONE TEAM.
            <br />
            <span>ONE DREAM.</span>
          </h2>
          <p>
            Take your place on the pitch. Train, master the controls, and get ready
            for the next chapter of NGWU FC.
          </p>
          <div className="ngwu-dashboard-hero-actions">
            <Button
              variant="primary"
              size="lg"
              leftIcon={<PlayIcon width={18} height={18} />}
              rightIcon={<ChevronRightIcon width={18} height={18} />}
              onClick={() => onNavigate("play")}
            >
              Play as Guest
            </Button>
            <span>No account required</span>
          </div>
          <div className="ngwu-dashboard-hero-footnote">
            <span>STAGE 10</span>
            <span>TRAINING + LOCAL 4V4</span>
            <span>KEYBOARD + TOUCH</span>
          </div>
        </div>
      </section>

      <section className="ngwu-dashboard-stat-strip" aria-label="Player account status">
        <div className="ngwu-dashboard-stat">
          <span className="ngwu-dashboard-stat-icon ngwu-dashboard-stat-icon--gold">◈</span>
          <span><small>COINS</small><strong>—</strong></span>
          <em>Not active</em>
        </div>
        <div className="ngwu-dashboard-stat">
          <span className="ngwu-dashboard-stat-icon ngwu-dashboard-stat-icon--blue">◆</span>
          <span><small>GEMS</small><strong>—</strong></span>
          <em>Not active</em>
        </div>
        <div className="ngwu-dashboard-stat">
          <span className="ngwu-dashboard-stat-icon ngwu-dashboard-stat-icon--green"><TrophyIcon /></span>
          <span><small>REWARDS</small><strong>Locked</strong></span>
          <em>Coming later</em>
        </div>
        <div className="ngwu-dashboard-stat ngwu-dashboard-stat--guest">
          <span className="ngwu-dashboard-stat-icon ngwu-dashboard-stat-icon--guest"><UsersIcon /></span>
          <span><small>ACCOUNT</small><strong>Guest</strong></span>
          <em>Playing instantly</em>
        </div>
      </section>

      <section className="ngwu-dashboard-section" aria-labelledby="ngwu-modes-title">
        <div className="ngwu-dashboard-section-heading">
          <div>
            <span className="ngwu-dashboard-kicker">CHOOSE YOUR NEXT MOVE</span>
            <h2 id="ngwu-modes-title">Game Modes</h2>
          </div>
          <span className="ngwu-dashboard-guest-note">Play without signing in</span>
        </div>

        <div className="ngwu-dashboard-mode-grid">
          <Card className="ngwu-dashboard-mode ngwu-dashboard-mode--available">
            <div className="ngwu-dashboard-mode-topline">
              <Badge tone="forest" dot>Playable now</Badge>
              <span className="ngwu-dashboard-mode-number">01</span>
            </div>
            <div className="ngwu-dashboard-mode-art ngwu-dashboard-mode-art--training">
              <BoltIcon />
              <span>TRAINING GROUND</span>
            </div>
            <h3>Training Ground</h3>
            <p>
              Get on the pitch and practise movement, passing, shooting, tackling,
              and switching between two home players with basic teammate and
              opponent AI.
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
                <span className="ngwu-dashboard-mode-number">{mode.number}</span>
              </div>
              <div className={`ngwu-dashboard-mode-art ngwu-dashboard-mode-art--${index + 2}`}>
                <span>{mode.number}</span>
              </div>
              <h3>{mode.name}</h3>
              <p>{mode.description}</p>
              {mode.status === "Playable now" ? (
                <Button
                  variant="secondary"
                  fullWidth
                  rightIcon={<ChevronRightIcon width={17} height={17} />}
                  onClick={() =>
                    onNavigate(mode.name === "Friend Match" ? "join" : "play")
                  }
                >
                  Enter Game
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

      <section className="ngwu-dashboard-lower-grid">
        <Card className="ngwu-dashboard-panel">
          <div className="ngwu-dashboard-section-heading">
            <div>
              <span className="ngwu-dashboard-kicker">PROGRESSION</span>
              <h2>Daily Quests</h2>
            </div>
            <Badge tone="open">Coming later</Badge>
          </div>
          <p>
            Daily challenges and rewards will be introduced when match results can
            be verified by the game server. No progress or currency is being awarded
            in this preview.
          </p>
        </Card>

        <Card className="ngwu-dashboard-panel">
          <div className="ngwu-dashboard-section-heading">
            <div>
              <span className="ngwu-dashboard-kicker">CLUB UPDATE</span>
              <h2>Welcome to NGWU FC</h2>
            </div>
            <Badge tone="gold">Latest</Badge>
          </div>
          <p>
            Local 4v4 play includes score tracking, kickoffs, restart stoppages,
            roster-based lineups, and manual substitutions. Match duration remains
            undecided; private online rooms are available, with two-device and weak-network
            verification still outstanding.
          </p>
        </Card>
      </section>
    </section>
  );
}
