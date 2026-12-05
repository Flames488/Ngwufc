import { useEffect, useRef, useState } from "react";
import { TEAM_A_ROSTER } from "../data/roster";
import { LocalControls } from "../components/game/LocalControls";
import { PhaserPitch } from "../components/game/PhaserPitch";
import { createAnonymousSession, type AnonymousSession } from "../api/sessions";
import { ClubCrest } from "../components/ui/ClubCrest";
import { IDLE_CONTROL_INTENT, type LocalControlIntent } from "../game/input";
import { releaseGameDisplay } from "../game/display";
import type { AppRoute } from "../types/navigation";

interface GamePlayPageProps {
  onNavigate: (route: AppRoute) => void;
}

function isPortraitViewport(): boolean {
  return (
    window.matchMedia?.("(orientation: portrait)").matches ??
    window.innerHeight > window.innerWidth
  );
}

export function GamePlayPage({ onNavigate }: GamePlayPageProps) {
  const [isPortrait, setIsPortrait] = useState(isPortraitViewport);
  const [controlIntent, setControlIntent] = useState<LocalControlIntent>(
    IDLE_CONTROL_INTENT
  );
  const [session, setSession] = useState<AnonymousSession | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const sessionRequestRef = useRef<Promise<AnonymousSession> | null>(null);

  useEffect(() => {
    let active = true;
    setSessionError(null);
    setSession(null);
    sessionRequestRef.current ??= createAnonymousSession();

    void sessionRequestRef.current
      .then((createdSession) => {
        if (active) setSession(createdSession);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Unable to start a guest training session:", error);
        setSessionError(
          "The game server could not start a guest session. Check your connection and try again."
        );
      });

    return () => {
      active = false;
    };
  }, [sessionAttempt]);

  useEffect(() => {
    const updateOrientation = () => setIsPortrait(isPortraitViewport());
    window.addEventListener("resize", updateOrientation);
    window.addEventListener("orientationchange", updateOrientation);
    window.screen.orientation?.addEventListener("change", updateOrientation);
    return () => {
      window.removeEventListener("resize", updateOrientation);
      window.removeEventListener("orientationchange", updateOrientation);
      window.screen.orientation?.removeEventListener("change", updateOrientation);
    };
  }, []);

  useEffect(() => {
    if (isPortrait) setControlIntent(IDLE_CONTROL_INTENT);
  }, [isPortrait]);

  useEffect(() => () => releaseGameDisplay(), []);

  const leaveGame = () => {
    releaseGameDisplay();
    onNavigate("game");
  };

  const retrySession = () => {
    sessionRequestRef.current = null;
    setSessionAttempt((attempt) => attempt + 1);
  };

  return (
    <section className="ngwu-direct-game" aria-label="NGWU FC training game">
      <header className="ngwu-direct-game-header">
        <div className="ngwu-direct-game-brand">
          <ClubCrest size="sm" decorative />
          <span>
            <h1>Training Ground</h1>
            <small>GUEST SESSION · TEAM A</small>
          </span>
        </div>
        {session ? (
          <span className="ngwu-direct-game-session" role="status">
            GUEST SESSION ACTIVE
          </span>
        ) : null}
        <button
          type="button"
          className="ngwu-direct-game-leave"
          onClick={leaveGame}
        >
          Leave Game
        </button>
      </header>

      <div className="ngwu-direct-game-stage">
        {session ? (
          <>
            <PhaserPitch
              teamLabel="Team A"
              controlIntent={controlIntent}
              playerNumber={TEAM_A_ROSTER[0].number}
              playerTeam="A"
              isPaused={isPortrait}
            />
            {!isPortrait ? (
              <LocalControls
                intent={controlIntent}
                onIntentChange={setControlIntent}
              />
            ) : null}
          </>
        ) : sessionError ? (
          <div className="ngwu-direct-game-message" role="alert">
            <h1>Training could not start</h1>
            <p>{sessionError}</p>
            <button type="button" onClick={retrySession}>
              Try Again
            </button>
          </div>
        ) : (
          <p className="ngwu-direct-game-message" role="status">
            Connecting to the game server…
          </p>
        )}
      </div>

      <p className="ngwu-direct-game-footnote">
        Local training is active. Match scoring, restarts, and online play are not
        enabled.
      </p>

      {isPortrait ? (
        <div
          className="ngwu-orientation-overlay"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="ngwu-orientation-title"
        >
          <div className="ngwu-orientation-card">
            <span className="ngwu-orientation-device" aria-hidden="true">
              <span />
            </span>
            <p className="ngwu-dashboard-kicker">READY WHEN YOU ARE</p>
            <h1 id="ngwu-orientation-title">Rotate to landscape</h1>
            <p>
              NGWU FC training is landscape-first.
              <br />
              Rotate your phone to continue.
              <br />
              Play resumes when you turn it back.
            </p>
            <button type="button" onClick={leaveGame}>
              Leave Game
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
