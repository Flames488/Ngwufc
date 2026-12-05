import { useEffect, useState, type ReactNode } from "react";
import type { AppRoute } from "../../types/navigation";
import { ClubCrest } from "../ui/ClubCrest";
import {
  HomeIcon,
  InfoIcon,
  PlayIcon,
  TrophyIcon,
  UsersIcon,
} from "../ui/Icons";
import { MobileBottomNav } from "./MobileBottomNav";

interface GameExperienceShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  children: ReactNode;
}

const GAME_NAVIGATION = [
  { route: "game", label: "Home", icon: <HomeIcon /> },
  { route: "play", label: "Play", icon: <PlayIcon /> },
  { route: "roster", label: "Squad Roster", icon: <TrophyIcon /> },
  { route: "rules", label: "Match Settings", icon: <InfoIcon /> },
] as const;

export function GameExperienceShell({
  activeRoute,
  onNavigate,
  children,
}: GameExperienceShellProps) {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    const timer = window.setTimeout(
      () => setShowSplash(false),
      prefersReducedMotion ? 120 : 620
    );
    return () => window.clearTimeout(timer);
  }, []);

  if (showSplash) {
    return (
      <section className="ngwu-game-splash" role="status" aria-live="polite">
        <ClubCrest size="lg" decorative />
        <p className="ngwu-game-splash-wordmark">NGWU <em>FC</em></p>
        <p>Loading your game</p>
        <div className="ngwu-game-splash-progress" aria-hidden="true">
          <span />
        </div>
      </section>
    );
  }

  return (
    <div
      className={`ngwu-game-app${activeRoute === "play" ? " ngwu-game-app--playing" : ""}`}
    >
      <header className="ngwu-game-topbar">
        <button
          type="button"
          className="ngwu-game-brand"
          onClick={() => onNavigate("game")}
          aria-label="NGWU FC game home"
        >
          <ClubCrest size="md" decorative />
          <span>
            <strong>NGWU <em>FC</em></strong>
            <small>ONE TEAM. ONE DREAM.</small>
          </span>
        </button>

        <div className="ngwu-game-topbar-actions">
          <div className="ngwu-game-wallet" role="status">
            <span>WALLET</span>
            <strong>Coming soon</strong>
          </div>
          <details className="ngwu-game-account">
            <summary>
              <UsersIcon width={17} height={17} />
              <span>Guest</span>
            </summary>
            <div className="ngwu-game-account-panel">
              <strong>Guest play is active</strong>
              <p>No account is required to enter the training game.</p>
              <p>Cloud saves and account linking are not available yet.</p>
            </div>
          </details>
          <button
            type="button"
            className="ngwu-game-settings-button"
            aria-label="Match settings"
            onClick={() => onNavigate("rules")}
          >
            <InfoIcon width={19} height={19} />
          </button>
        </div>
      </header>

      <div className="ngwu-game-shell-body">
        <aside className="ngwu-game-sidebar">
          <nav aria-label="Game navigation">
            {GAME_NAVIGATION.map((item) => (
              <button
                key={item.route}
                type="button"
                className="ngwu-game-nav-link"
                aria-current={activeRoute === item.route ? "page" : undefined}
                onClick={() => onNavigate(item.route)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
            <button type="button" className="ngwu-game-nav-link" disabled>
              <UsersIcon />
              <span>My Team</span>
              <small>Soon</small>
            </button>
            <button type="button" className="ngwu-game-nav-link" disabled>
              <TrophyIcon />
              <span>Rewards</span>
              <small>Soon</small>
            </button>
          </nav>
          <p className="ngwu-game-sidebar-note">
            Play as a guest. No sign-in required.
          </p>
        </aside>

        <div className={`ngwu-game-content${activeRoute === "play" ? " ngwu-game-content--playing" : ""}`}>
          {children}
        </div>
      </div>

      <MobileBottomNav activeRoute={activeRoute} onNavigate={onNavigate} />
    </div>
  );
}
