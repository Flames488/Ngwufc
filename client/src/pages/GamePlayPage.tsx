import { useEffect, useRef, useState } from "react";
import {
  TEAM_A_ROSTER,
  TEAM_B_ROSTER,
  type TeamSide,
} from "../data/roster";
import { LocalControls } from "../components/game/LocalControls";
import { PhaserPitch } from "../components/game/PhaserPitch";
import { createAnonymousSession, type AnonymousSession } from "../api/sessions";
import { ClubCrest } from "../components/ui/ClubCrest";
import { IDLE_CONTROL_INTENT, type LocalControlIntent } from "../game/input";
import { FIELD_BOUNDS } from "../game/pitchGeometry";
import {
  createMatchState,
  formatMatchClock,
  type MatchState,
} from "../game/matchRules";
import { releaseGameDisplay } from "../game/display";
import {
  createLineupActors,
  createFairLineup,
  createRestartReceiverOptions,
  setLineupFormation,
  substitutePlayer,
  type Formation,
  type TeamLineups,
} from "../game/teamManagement";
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

const FORMATION_OPTIONS: readonly {
  readonly value: Formation;
  readonly label: string;
}[] = [
  { value: "1-1-2", label: "1-1-2 · Keeper, defender, two forwards" },
  { value: "1-2-1", label: "1-2-1 · Keeper, two midfielders, forward" },
];

export function GamePlayPage({ onNavigate }: GamePlayPageProps) {
  const [gameMode, setGameMode] = useState<"training" | "match">("training");
  const [isPortrait, setIsPortrait] = useState(isPortraitViewport);
  const [controlIntent, setControlIntent] = useState<LocalControlIntent>(
    IDLE_CONTROL_INTENT
  );
  const [possessionTeamId, setPossessionTeamId] = useState<TeamSide | null>(
    null
  );
  const [session, setSession] = useState<AnonymousSession | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [offlineMode, setOfflineMode] = useState(false);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [lineups, setLineups] = useState<TeamLineups>(() => ({
    A: createFairLineup(TEAM_A_ROSTER),
    B: createFairLineup(TEAM_B_ROSTER),
  }));
  const [selectedRestartReceiverId, setSelectedRestartReceiverId] =
    useState<string | null>(null);
  const [kickoffTeam, setKickoffTeam] = useState<TeamSide>("A");
  const [matchState, setMatchState] = useState<MatchState>(() =>
    createMatchState("A", FIELD_BOUNDS)
  );
  const [isMatchFinished, setIsMatchFinished] = useState(false);
  const [subOut, setSubOut] = useState("");
  const [subIn, setSubIn] = useState("");
  const [substitutionError, setSubstitutionError] = useState<string | null>(null);
  const sessionRequestRef = useRef<Promise<AnonymousSession> | null>(null);

  useEffect(() => {
    let active = true;
    setSession(null);
    sessionRequestRef.current ??= createAnonymousSession();

    void sessionRequestRef.current
      .then((createdSession) => {
        if (active) {
          setSessionError(null);
          setOfflineMode(false);
          setSession(createdSession);
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.warn("Guest session service unavailable; enabling local-only play.", error);
        setOfflineMode(true);
        setSessionError(
          "The game server is unavailable. Local play works, but this session will not be recorded and online matches will remain unavailable."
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

  useEffect(() => {
    setSelectedRestartReceiverId(null);
  }, [matchState.restart, matchState.phase]);

  useEffect(() => () => releaseGameDisplay(), []);

  const leaveGame = () => {
    releaseGameDisplay();
    onNavigate("game");
  };

  const retrySession = () => {
    sessionRequestRef.current = null;
    setSessionAttempt((attempt) => attempt + 1);
  };

  const startLocalMatch = () => {
    const firstKickoff: TeamSide = "A";
    setControlIntent(IDLE_CONTROL_INTENT);
    setKickoffTeam(firstKickoff);
    setMatchState(createMatchState(firstKickoff, FIELD_BOUNDS));
    setIsMatchFinished(false);
    setSubstitutionError(null);
    setPossessionTeamId(null);
    setGameMode("match");
  };

  const makeManualSubstitution = () => {
    try {
      const outgoingNumber = selectedOutgoing;
      const incomingNumber = selectedIncoming;
      if (outgoingNumber === undefined || incomingNumber === undefined) {
        throw new Error("Choose an on-pitch player and a bench player.");
      }
      const nextLineup = substitutePlayer(
        lineups.A,
        outgoingNumber,
        incomingNumber,
        matchState.phase
      );
      setLineups({ ...lineups, A: nextLineup });
      setSubstitutionError(null);
      setSubOut("");
      setSubIn("");
    } catch (error: unknown) {
      setSubstitutionError(
        error instanceof Error ? error.message : "The substitution could not be applied."
      );
    }
  };

  const updateFormation = (team: TeamSide, value: string) => {
    const formation: Formation =
      value === "1-1-2" ? "1-1-2" : "1-2-1";
    setLineups((current) => ({
      ...current,
      [team]: setLineupFormation(current[team], formation),
    }));
  };

  const selectedOutgoing =
    lineups.A.starters.find(({ player }) => player.number === Number(subOut))
      ?.player.number ?? lineups.A.starters[0]?.player.number;
  const selectedIncoming =
    lineups.A.substitutes.find(({ number }) => number === Number(subIn))?.number ??
    lineups.A.substitutes[0]?.number;

  const localRestart =
    gameMode === "match" ? matchState.restart : null;
  const localRestartReceivers =
    localRestart?.kind === "throw-in"
      ? createRestartReceiverOptions(
          createLineupActors(lineups, FIELD_BOUNDS),
          localRestart
        )
      : [];

  return (
    <section
      className={`ngwu-direct-game${gameMode === "match" ? " ngwu-direct-game--match" : " ngwu-direct-game--setup"}`}
      aria-label={`NGWU FC ${gameMode === "match" ? "local 4v4 match" : "training game"}`}
    >
      <header className="ngwu-direct-game-header">
        <div className="ngwu-direct-game-brand">
          <ClubCrest size="sm" decorative />
          <span>
            <h1>{gameMode === "match" ? "Local 4v4 Match" : "Training Ground"}</h1>
            <small>
              {offlineMode ? "LOCAL OFFLINE · TEAM A" : "GUEST SESSION · TEAM A"}
            </small>
          </span>
        </div>
        {session ? (
          <span className="ngwu-direct-game-session" role="status">
            GUEST SESSION ACTIVE
          </span>
        ) : offlineMode ? (
          <span className="ngwu-direct-game-session" role="status">
            LOCAL OFFLINE MODE
          </span>
        ) : null}
        {gameMode === "match" ? (
          <span className="ngwu-match-score" role="status" aria-live="polite">
            TEAM A {matchState.score.A}–{matchState.score.B} TEAM B ·{" "}
            {formatMatchClock(matchState.elapsedSeconds)}
          </span>
        ) : null}
        <div className="ngwu-direct-game-actions">
          {gameMode === "training" ? (
            <button type="button" onClick={startLocalMatch}>
              Start 4v4 Match
            </button>
          ) : isMatchFinished ? (
            <button type="button" onClick={() => setGameMode("training")}>
              Return to Training
            </button>
          ) : (
            <button type="button" onClick={() => setIsMatchFinished(true)}>
              End Match
            </button>
          )}
        </div>
        <button
          type="button"
          className="ngwu-direct-game-leave"
          onClick={leaveGame}
        >
          Leave Game
        </button>
      </header>

      {gameMode === "training" ? (
        <section
          className="ngwu-match-setup"
          aria-label="Select starting formations"
        >
          <strong>4v4 formation setup</strong>
          {(["A", "B"] as const).map((team) => (
            <label key={team}>
              Team {team} formation
              <select
                aria-label={`Team ${team} formation`}
                value={lineups[team].formation}
                onChange={(event) => updateFormation(team, event.target.value)}
              >
                {FORMATION_OPTIONS.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </section>
      ) : null}

      {gameMode === "match" &&
      matchState.phase === "restartPending" &&
      matchState.restart ? (
        <section
          className="ngwu-match-management"
          aria-label="Manual lineup and substitution controls"
        >
          <div className="ngwu-match-management-copy">
            <strong>
              Team {matchState.restart.team} · {matchState.restart.kind}
            </strong>
            <span>
              {matchState.restart.kind === "kickoff" &&
              matchState.restartCountdownSeconds !== null
                ? `Kickoff starts automatically in ${Math.ceil(matchState.restartCountdownSeconds)} seconds; use Kickoff to start sooner.`
                : `${matchState.restart.kind === "throw-in" ? "Aim with the joystick and use Throw In" : "Take the restart"} or wait for the automatic restart.`}
            </span>
          </div>
          <label>
            Substitute off
            <select
              aria-label="Player to substitute off"
              value={selectedOutgoing ?? ""}
              onChange={(event) => setSubOut(event.target.value)}
            >
              {lineups.A.starters.map(({ player, role }) => (
                <option key={player.number} value={player.number}>
                  {player.number} · {player.name} ({role})
                </option>
              ))}
            </select>
          </label>
          <label>
            Substitute on
            <select
              aria-label="Player to substitute on"
              value={selectedIncoming ?? ""}
              onChange={(event) => setSubIn(event.target.value)}
            >
              {lineups.A.substitutes.map((player) => (
                <option key={player.number} value={player.number}>
                  {player.number} · {player.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={makeManualSubstitution}
            disabled={!selectedOutgoing || !selectedIncoming}
          >
            Make Manual Sub
          </button>
          {substitutionError ? (
            <p className="ngwu-match-management-error" role="alert">
              {substitutionError}
            </p>
          ) : null}
        </section>
      ) : null}

      <div className="ngwu-direct-game-stage">
        {session || offlineMode ? (
          <>
            {sessionError ? (
              <div className="ngwu-direct-game-offline" role="status">
                <span>{sessionError}</span>
                <button type="button" onClick={retrySession}>
                  Retry Server
                </button>
              </div>
            ) : null}
            <PhaserPitch
              key={gameMode}
              teamLabel="Team A"
              controlIntent={controlIntent}
              playerNumber={TEAM_A_ROSTER[0].number}
              playerTeam="A"
              isPaused={isPortrait}
              mode={gameMode}
              lineups={gameMode === "match" ? lineups : undefined}
              initialKickoffTeam={kickoffTeam}
              isMatchFinished={isMatchFinished}
              onMatchStateChange={setMatchState}
              onPossessionChange={setPossessionTeamId}
            />
            {gameMode === "match" &&
            matchState.phase === "restartPending" &&
            matchState.restart?.kind === "kickoff" &&
            (matchState.score.A > 0 || matchState.score.B > 0) ? (
              <div className="ngwu-goal-celebration" role="status" aria-live="polite">
                <strong>GOAL · TEAM {matchState.restart.team === "A" ? "B" : "A"}</strong>
                <span>
                  Team {matchState.restart.team} kickoff in{" "}
                  {Math.ceil(matchState.restartCountdownSeconds ?? 0)}
                </span>
              </div>
            ) : null}
            {!isPortrait &&
            (gameMode === "training" || !isMatchFinished) ? (
              <LocalControls
                intent={controlIntent}
                onIntentChange={setControlIntent}
                playerTeam="A"
                possessionTeamId={possessionTeamId}
                restartKind={
                  gameMode === "match" ? matchState.restart?.kind : null
                }
                restartTeam={
                  gameMode === "match" ? matchState.restart?.team : null
                }
                restartReceivers={localRestartReceivers}
                selectedRestartReceiverId={selectedRestartReceiverId}
                onRestartReceiverSelect={setSelectedRestartReceiverId}
                passLabel={
                  gameMode === "match" &&
                  matchState.phase === "restartPending"
                    ? "Restart"
                    : "Pass"
                }
              />
            ) : null}
          </>
        ) : (
          <p className="ngwu-direct-game-message" role="status">
            Connecting to the game server…
          </p>
        )}
      </div>

      <p className="ngwu-direct-game-footnote">
        {gameMode === "match"
          ? "Local 4v4 · 3 outfield and one feet-only goalkeeper · elapsed clock only; match duration is undecided."
          : "Local training is active. Use Start 4v4 Match to play with score, restarts, lineups, and manual substitutions."}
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
              NGWU FC {gameMode === "match" ? "matches" : "training"} are landscape-first.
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
