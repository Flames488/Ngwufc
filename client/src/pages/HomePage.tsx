import heroFootballerUrl from "../assets/hero-footballer.jpg";
import { HOME_FEATURES } from "../data/rulesStatus";
import { type AppRoute } from "../types/navigation";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import {
  BoltIcon,
  ChevronRightIcon,
  PhoneIcon,
  PlayIcon,
  TrophyIcon,
  UsersIcon,
} from "../components/ui/Icons";

export interface HomePageProps {
  onNavigate: (route: AppRoute) => void;
}

function renderFeatureIcon(icon: "bolt" | "users" | "trophy" | "phone") {
  switch (icon) {
    case "bolt":
      return <BoltIcon className="ngwu-feature-icon ngwu-feature-icon--gold" />;
    case "users":
      return <UsersIcon className="ngwu-feature-icon ngwu-feature-icon--green" />;
    case "trophy":
      return <TrophyIcon className="ngwu-feature-icon ngwu-feature-icon--gold" />;
    case "phone":
      return <PhoneIcon className="ngwu-feature-icon ngwu-feature-icon--green" />;
  }
}

export function HomePage({ onNavigate }: HomePageProps) {
  return (
    <>
      <section className="ngwu-hero-section" aria-label="NGWU FC Hero">
        <div className="ngwu-hero-media">
          <div className="ngwu-hero-backdrop" aria-hidden="true">
            <img
              src={heroFootballerUrl}
              alt=""
              className="ngwu-hero-img"
              loading="eager"
              decoding="async"
            />
            <div className="ngwu-hero-scrim" />
            <div className="ngwu-floodlight-left" />
          </div>

          <div className="ngwu-container ngwu-hero-content">
            <div className="ngwu-eyebrow-row">
              <span className="ngwu-eyebrow-slashes" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              <span className="ngwu-eyebrow-pill">The Ultimate Football Game</span>
            </div>

            <h1 className="ngwu-hero-title">
              NGWU <span className="ngwu-hero-title-fc">FC</span>
            </h1>

            <p className="ngwu-hero-subtitle">
              Real Football. Pure Skill. Endless Action.
            </p>

            <p className="ngwu-hero-description">
              Experience fast-paced small-sided community football built for mobile
              browsers and desktop. Sharpen your game against AI, then challenge
              friends in private 1v1 matches.
            </p>

            <div className="ngwu-hero-ctas">
              <Button
                variant="primary"
                size="lg"
                leftIcon={<PlayIcon width={18} height={18} />}
                rightIcon={<ChevronRightIcon width={18} height={18} />}
                onClick={() => onNavigate("play")}
              >
                Play Now
              </Button>

              <Button
                variant="secondary"
                size="lg"
                leftIcon={<UsersIcon width={20} height={20} />}
                onClick={() => onNavigate("join")}
              >
                Join a Match
              </Button>
            </div>
          </div>

          <div className="ngwu-feature-strip">
            <div className="ngwu-container ngwu-feature-grid">
              {HOME_FEATURES.map((feature) => (
                <div key={feature.id} className="ngwu-feature-cell">
                  {renderFeatureIcon(feature.icon)}
                  <span className="ngwu-feature-title">{feature.title}</span>
                  <span className="ngwu-feature-desc">{feature.description}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="ngwu-section" aria-label="Club Hub">
        <div className="ngwu-container">
          <div className="ngwu-section-header">
            <div>
              <h2 className="ngwu-section-title">Club Matchday Hub</h2>
              <p className="ngwu-section-subtitle">
                Explore Stage 2 lobby entry points, the 14-player club roster, and open
                match rule status.
              </p>
            </div>
            <Badge tone="open">Rules Open for Confirmation</Badge>
          </div>

          <div className="ngwu-hub-grid">
            <Card variant="highlight">
              <Badge tone="gold">Local Prototype Priority</Badge>
              <h3 style={{ margin: "0.75rem 0 0.4rem" }}>Match vs AI Lobby</h3>
              <p style={{ margin: "0 0 1rem", color: "var(--ngwu-muted-white)", fontSize: "0.92rem", lineHeight: 1.5 }}>
                Pick Team A or Team B, preview the fair squad allocation, and prepare
                for the Stage 4 top-down pitch.
              </p>
              <Button
                variant="primary"
                fullWidth
                rightIcon={<ChevronRightIcon width={18} height={18} />}
                onClick={() => onNavigate("play")}
              >
                Open Match Lobby
              </Button>
            </Card>

            <Card>
              <Badge tone="forest">Private 1v1 Entry</Badge>
              <h3 style={{ margin: "0.75rem 0 0.4rem" }}>Friend Room Lobby</h3>
              <p style={{ margin: "0 0 1rem", color: "var(--ngwu-muted-white)", fontSize: "0.92rem", lineHeight: 1.5 }}>
                Preview private room code creation and room joining UI ahead of Stage 10
                authoritative online sync.
              </p>
              <Button
                variant="secondary"
                fullWidth
                rightIcon={<ChevronRightIcon width={18} height={18} />}
                onClick={() => onNavigate("join")}
              >
                Enter Room Lobby
              </Button>
            </Card>

            <Card>
              <Badge tone="open">14 Club Players</Badge>
              <h3 style={{ margin: "0.75rem 0 0.4rem" }}>Roster &amp; Match Info</h3>
              <p style={{ margin: "0 0 1rem", color: "var(--ngwu-muted-white)", fontSize: "0.92rem", lineHeight: 1.5 }}>
                View Team A (odd) and Team B (even) allocations with equal base ratings,
                plus undecided rules tracking.
              </p>
              <div style={{ display: "flex", gap: "0.6rem" }}>
                <Button
                  variant="ghost"
                  fullWidth
                  onClick={() => onNavigate("roster")}
                >
                  Squad
                </Button>
                <Button
                  variant="ghost"
                  fullWidth
                  onClick={() => onNavigate("rules")}
                >
                  Match Info
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </section>
    </>
  );
}
