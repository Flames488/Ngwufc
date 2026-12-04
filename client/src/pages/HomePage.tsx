import heroFootballerUrl from "../assets/hero-footballer.jpg";
import { HOME_FEATURES } from "../data/rulesStatus";
import { type AppRoute } from "../types/navigation";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { ClubCrest } from "../components/ui/ClubCrest";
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
        <div className="ngwu-hero-stage">
          <div className="ngwu-hero-backdrop" aria-hidden="true">
            <img
              src={heroFootballerUrl}
              alt=""
              className="ngwu-hero-img"
              loading="eager"
              fetchPriority="high"
            />
            <div className="ngwu-hero-scrim" />
            <div className="ngwu-hero-floodlight" />
          </div>

          <div className="ngwu-container ngwu-hero-content">
            <div className="ngwu-hero-club-row">
              <ClubCrest size="lg" />
              <div className="ngwu-eyebrow-row">
                <span className="ngwu-eyebrow-slashes" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span className="ngwu-eyebrow-pill">Mobile-First Football Prototype</span>
              </div>
            </div>

            <h1 className="ngwu-hero-title">
              NGWU <span className="ngwu-hero-title-fc">FC</span>
            </h1>

            <p className="ngwu-hero-subtitle">
              Real Football. Pure Skill. Endless Action.
            </p>

            <p className="ngwu-hero-description">
              Explore the official club roster, review open match rules, and preview
              local and private match setup. Gameplay and online rooms are planned for
              later development.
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
                leftIcon={<UsersIcon width={19} height={19} />}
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
                Enter local match setup, private room lobbies, the 14-player club
                squad, and open match rules.
              </p>
            </div>
            <Badge tone="open">Rules Open for Confirmation</Badge>
          </div>

          <div className="ngwu-hub-grid">
            <Card variant="highlight" className="ngwu-hub-card">
              <div className="ngwu-hub-card-body">
                <div>
                  <Badge tone="gold">Local Prototype Priority</Badge>
                </div>
                <h3 className="ngwu-hub-card-title">Local Match Setup</h3>
                <p className="ngwu-hub-card-copy">
                  Select Team A or Team B, preview the fair 14-player club allocation,
                  and try the Stage 6 player movement preview.
                </p>
              </div>
              <Button
                variant="primary"
                fullWidth
                rightIcon={<ChevronRightIcon width={17} height={17} />}
                onClick={() => onNavigate("play")}
              >
                Open Match Lobby
              </Button>
            </Card>

            <Card className="ngwu-hub-card">
              <div className="ngwu-hub-card-body">
                <div>
                  <Badge tone="forest">Private 1v1 Entry</Badge>
                </div>
                <h3 className="ngwu-hub-card-title">Friend Room Lobby</h3>
                <p className="ngwu-hub-card-copy">
                  Preview private room code creation and room joining flows ahead of
                  Stage 10 authoritative online synchronization.
                </p>
              </div>
              <Button
                variant="secondary"
                fullWidth
                rightIcon={<ChevronRightIcon width={17} height={17} />}
                onClick={() => onNavigate("join")}
              >
                Enter Room Lobby
              </Button>
            </Card>

            <Card className="ngwu-hub-card">
              <div className="ngwu-hub-card-body">
                <div>
                  <Badge tone="open">14 Club Players</Badge>
                </div>
                <h3 className="ngwu-hub-card-title">Roster &amp; Match Info</h3>
                <p className="ngwu-hub-card-copy">
                  Browse Team A (odd) and Team B (even) allocations with equal base
                  ratings alongside undecided match rules.
                </p>
              </div>
              <div className="ngwu-hub-actions">
                <Button variant="ghost" fullWidth onClick={() => onNavigate("roster")}>
                  Squad
                </Button>
                <Button variant="ghost" fullWidth onClick={() => onNavigate("rules")}>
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
