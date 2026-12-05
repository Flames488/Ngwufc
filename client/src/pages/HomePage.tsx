import heroFootballerUrl from "../assets/hero-footballer.jpg";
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
                <span className="ngwu-eyebrow-pill">Football starts here</span>
              </div>
            </div>

            <h1 className="ngwu-hero-title">
              NGWU <span className="ngwu-hero-title-fc">FC</span>
            </h1>

            <p className="ngwu-hero-subtitle">
              One team. One dream.
            </p>

            <p className="ngwu-hero-description">
              Enter as a guest, train your players, or start a local 4v4 match.
              Online matches and tournaments are still in development.
            </p>

            <div className="ngwu-hero-ctas">
              <Button
                variant="primary"
                size="lg"
                leftIcon={<PlayIcon width={18} height={18} />}
                rightIcon={<ChevronRightIcon width={18} height={18} />}
                onClick={() => onNavigate("game")}
              >
                Play Now
              </Button>

              <Button
                variant="secondary"
                size="lg"
                leftIcon={<TrophyIcon width={19} height={19} />}
                onClick={() =>
                  document.getElementById("features")?.scrollIntoView({
                    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                      ? "auto"
                      : "smooth",
                  })
                }
              >
                Explore Features
              </Button>
            </div>
          </div>

          <div className="ngwu-feature-strip">
            <div className="ngwu-container ngwu-feature-grid">
              {[
                {
                  id: "guest",
                  title: "Play as a Guest",
                  description: "No account, email, or password is needed to start.",
                  icon: "users" as const,
                },
                {
                  id: "training",
                  title: "Training Is Ready",
                  description: "Move, pass, shoot, and tackle using keyboard or touch.",
                  icon: "bolt" as const,
                },
                {
                  id: "modes",
                  title: "More Modes Ahead",
                  description: "Local 4v4 is playable now; online matches and tournaments are coming later.",
                  icon: "trophy" as const,
                },
                {
                  id: "mobile",
                  title: "Made for Mobile",
                  description: "A responsive game interface with touch-friendly controls.",
                  icon: "phone" as const,
                },
              ].map((feature) => (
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

      <section id="features" className="ngwu-section ngwu-public-section">
        <div className="ngwu-container">
          <div className="ngwu-section-header">
            <div>
              <span className="ngwu-dashboard-kicker">STEP INTO THE GAME</span>
              <h2 className="ngwu-section-title">Your next match starts here</h2>
              <p className="ngwu-section-subtitle">
                Start in training or enter a local 4v4 match today. Online and
                tournament modes will arrive as their systems are completed.
              </p>
            </div>
          </div>
          <div className="ngwu-hub-grid">
            <Card variant="highlight" className="ngwu-hub-card">
              <div className="ngwu-hub-card-body">
                <Badge tone="forest">Available now</Badge>
                <h3 className="ngwu-hub-card-title">Player-control training</h3>
                <p className="ngwu-hub-card-copy">
                  Practise movement, passing, shooting, and tackling with keyboard
                  or touch. Start a separate local 4v4 match from the game dashboard.
                </p>
              </div>
              <Button
                variant="primary"
                fullWidth
                rightIcon={<ChevronRightIcon width={17} height={17} />}
                onClick={() => onNavigate("game")}
              >
                Enter the Game
              </Button>
            </Card>
            <Card className="ngwu-hub-card">
              <div className="ngwu-hub-card-body">
                <Badge tone="forest">Playable now</Badge>
                <h3 className="ngwu-hub-card-title">Local 4v4 Match</h3>
                <p className="ngwu-hub-card-copy">
                  Play with score tracking, kickoffs, restart stoppages, and manual
                  substitutions. Match duration remains undecided.
                </p>
              </div>
            </Card>
            <Card className="ngwu-hub-card">
              <div className="ngwu-hub-card-body">
                <Badge tone="open">Coming later</Badge>
                <h3 className="ngwu-hub-card-title">Friend Match</h3>
                <p className="ngwu-hub-card-copy">
                  Online rooms and account-based progression have not been connected.
                </p>
              </div>
            </Card>
          </div>
        </div>
      </section>

      <section id="about" className="ngwu-section ngwu-public-section ngwu-public-about">
        <div className="ngwu-container">
          <span className="ngwu-dashboard-kicker">ABOUT NGWU FC</span>
          <h2 className="ngwu-section-title">Football, built around play.</h2>
          <p className="ngwu-section-subtitle">
            NGWU FC is an original football gaming experience. The game opens in
            guest mode so players can enter without creating an account. Cloud saves,
            rewards, and online matches will only appear when their systems are ready.
          </p>
        </div>
      </section>

      <section id="contact" className="ngwu-section ngwu-public-section ngwu-public-contact">
        <div className="ngwu-container">
          <span className="ngwu-dashboard-kicker">CONTACT</span>
          <h2 className="ngwu-section-title">Stay in the game.</h2>
          <p className="ngwu-section-subtitle">
            Official support contact details are not configured yet. Guest play is
            available now; account support and cloud-save services are not.
          </p>
        </div>
      </section>
    </>
  );
}
