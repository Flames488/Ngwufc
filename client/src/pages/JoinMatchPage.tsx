import { type FormEvent, useEffect, useRef, useState } from "react";
import {
  createRestartReceiverOptions,
  IDLE_CONTROL_INTENT,
  formatMatchClock,
  type LocalControlIntent,
  type OnlineRoomResponse,
  type OnlineRoomSnapshot,
  type OnlineSeatCredentials,
  type TeamSide,
} from "@ngwu/game-core";
import {
  applyOnlineRoomTick,
  type OnlineSocket,
  createOnlineSocket,
} from "../api/onlineMatch";
import { LocalControls } from "../components/game/LocalControls";
import { OnlinePhaserPitch } from "../components/game/OnlinePhaserPitch";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { ClubCrest } from "../components/ui/ClubCrest";
import { CheckIcon, CopyIcon, UsersIcon } from "../components/ui/Icons";
import type { AppRoute } from "../types/navigation";

export interface JoinMatchPageProps {
  onNavigate: (route: AppRoute) => void;
}

const ROOM_CODE_PATTERN = /^[A-Z0-9]{6}$/;

type ConnectionState = "disconnected" | "connecting" | "connected" | "reconnecting" | "error";

function requestRoom(
  socket: OnlineSocket,
  action: "create" | "join",
  code?: string
): Promise<OnlineRoomResponse> {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(
      () => reject(new Error("The room server did not respond. Try again.")),
      8_000
    );
    const receive = (response: OnlineRoomResponse) => {
      window.clearTimeout(timeout);
      resolve(response);
    };
    if (action === "create") {
      socket.emit("room:create", receive);
    } else {
      socket.emit("room:join", { code: code ?? "" }, receive);
    }
  });
}

export function JoinMatchPage({ onNavigate }: JoinMatchPageProps) {
  const [roomInput, setRoomInput] = useState("");
  const [seat, setSeat] = useState<OnlineSeatCredentials | null>(null);
  const [snapshot, setSnapshot] = useState<OnlineRoomSnapshot | null>(null);
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("disconnected");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "unavailable">(
    "idle"
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [controlIntent, setControlIntent] =
    useState<LocalControlIntent>(IDLE_CONTROL_INTENT);
  const [selectedRestartReceiverId, setSelectedRestartReceiverId] =
    useState<string | null>(null);
  const socketRef = useRef<OnlineSocket | null>(null);
  const credentialsRef = useRef<OnlineSeatCredentials | null>(null);
  const controlIntentRef = useRef(controlIntent);

  useEffect(() => {
    controlIntentRef.current = controlIntent;
  }, [controlIntent]);

  useEffect(() => {
    setSelectedRestartReceiverId(null);
  }, [snapshot?.game?.match.phase, snapshot?.game?.match.restart]);

  useEffect(() => {
    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!seat || snapshot?.status !== "playing") return;
    const interval = window.setInterval(() => {
      const socket = socketRef.current;
      if (socket?.connected) {
        socket.emit("room:input", controlIntentRef.current);
      }
    }, 50);
    return () => window.clearInterval(interval);
  }, [seat, snapshot?.status]);

  const getSocket = (): OnlineSocket => {
    if (socketRef.current) return socketRef.current;
    const socket = createOnlineSocket();
    socket.on("connect", () => setConnectionState("connected"));
    socket.on("disconnect", () => {
      setConnectionState(credentialsRef.current ? "reconnecting" : "disconnected");
    });
    socket.on("connect_error", (error) => {
      setConnectionState("error");
      setActionError(`Unable to connect to the room server: ${error.message}`);
    });
    socket.on("room:state", setSnapshot);
    socket.on("room:tick", (tick) => {
      setSnapshot((current) => applyOnlineRoomTick(current, tick));
    });
    socket.on("room:reconnected", (response) => {
      if (!response.ok) return;
      credentialsRef.current = response.seat;
      setSeat(response.seat);
      setSnapshot(response.snapshot);
      setConnectionState("connected");
      setActionError(null);
    });
    socket.on("room:closed", ({ reason }) => {
      credentialsRef.current = null;
      setSeat(null);
      setSnapshot(null);
      setConnectionState("disconnected");
      setActionError(reason);
      socket.auth = {};
      socket.disconnect();
    });
    socketRef.current = socket;
    return socket;
  };

  const connect = async (socket: OnlineSocket): Promise<void> => {
    if (socket.connected) return;
    setConnectionState("connecting");
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        socket.off("connect", onConnect);
        socket.off("connect_error", onError);
        reject(new Error("Connection timed out. Check your connection and retry."));
      }, 9_000);
      const onConnect = () => {
        window.clearTimeout(timeout);
        socket.off("connect_error", onError);
        resolve();
      };
      const onError = (error: Error) => {
        window.clearTimeout(timeout);
        socket.off("connect", onConnect);
        reject(new Error(error.message));
      };
      socket.once("connect", onConnect);
      socket.once("connect_error", onError);
      socket.connect();
    });
  };

  const applyResponse = (
    socket: OnlineSocket,
    response: OnlineRoomResponse
  ) => {
    if (!response.ok) {
      setActionError(response.error);
      return;
    }
    credentialsRef.current = response.seat;
    socket.auth = {
      code: response.seat.code,
      reconnectToken: response.seat.reconnectToken,
    };
    setSeat(response.seat);
    setSnapshot(response.snapshot);
    setControlIntent(IDLE_CONTROL_INTENT);
    setActionError(null);
    setCopyStatus("idle");
  };

  const handleCreateRoom = async () => {
    setIsSubmitting(true);
    setActionError(null);
    try {
      const socket = getSocket();
      await connect(socket);
      applyResponse(socket, await requestRoom(socket, "create"));
    } catch (error: unknown) {
      setActionError(
        error instanceof Error ? error.message : "The private room could not be created."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleJoinSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = roomInput.trim().toUpperCase();
    if (!ROOM_CODE_PATTERN.test(code)) {
      setActionError("Enter a valid 6 character room code (letters and numbers only).");
      return;
    }

    setIsSubmitting(true);
    setActionError(null);
    try {
      const socket = getSocket();
      await connect(socket);
      applyResponse(socket, await requestRoom(socket, "join", code));
    } catch (error: unknown) {
      setActionError(
        error instanceof Error ? error.message : "Unable to join that room."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const leaveRoom = () => {
    socketRef.current?.disconnect();
    socketRef.current = null;
    credentialsRef.current = null;
    setSeat(null);
    setSnapshot(null);
    setControlIntent(IDLE_CONTROL_INTENT);
    setConnectionState("disconnected");
    setActionError(null);
    setCopyStatus("idle");
  };

  const endMatch = () => {
    const socket = socketRef.current;
    if (!socket?.connected) {
      setActionError("Reconnect before ending the match.");
      return;
    }
    socket.emit("room:end", (response) => {
      if (!response.ok) {
        setActionError(response.error ?? "The match could not be ended.");
      } else {
        setActionError(null);
      }
    });
  };

  const copyRoomCode = async () => {
    if (!seat) return;
    try {
      await navigator.clipboard.writeText(seat.code);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("unavailable");
    }
    window.setTimeout(() => setCopyStatus("idle"), 2_200);
  };

  const game = snapshot?.game;
  const possessionTeam = game?.actors.find(
    (actor) => actor.id === game.engine.ball.carrierId
  )?.teamId;
  const possessionTeamId: TeamSide | null =
    possessionTeam === "A" || possessionTeam === "B" ? possessionTeam : null;
  const onlineRestartReceivers =
    game?.match.restart?.kind === "throw-in" && game.actors
      ? createRestartReceiverOptions(
          game.actors,
          game.match.restart
        )
      : [];

  return (
    <section className="ngwu-container ngwu-page" aria-label="Private online match lobby">
      <div className="ngwu-page-hero">
        <div className="ngwu-page-hero-top">
          <div className="ngwu-stack">
            <div className="ngwu-badge-row">
              <Badge tone="forest">Private 1v1 Online Match</Badge>
              <Badge tone={connectionState === "connected" ? "forest" : "open"}>
                {connectionState === "connected"
                  ? "Server connected"
                  : connectionState === "reconnecting"
                    ? "Reconnecting"
                    : "Guest play"}
              </Badge>
            </div>
            <h1 className="ngwu-page-title">Play a Friend Online</h1>
            <p className="ngwu-page-lead">
              Create a private room or join a friend. The server runs match rules
              and scores; each guest controls one team.
            </p>
          </div>
          <ClubCrest size="md" decorative />
        </div>
      </div>

      {actionError ? (
        <p className="ngwu-form-error" role="alert">{actionError}</p>
      ) : null}

      {!seat ? (
        <div className="ngwu-two-col">
          <Card variant="highlight">
            <div className="ngwu-step-kicker">Host Room</div>
            <h2 className="ngwu-card-title">Create a Private Room</h2>
            <p className="ngwu-card-subtitle">
              The server will generate a private room code. Share it with one
              friend to start a guest 4v4 match.
            </p>
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => void handleCreateRoom()}
              disabled={isSubmitting}
            >
              {isSubmitting ? "Connecting…" : "Create Private Room"}
            </Button>
          </Card>

          <Card>
            <div className="ngwu-step-kicker">Join a Friend</div>
            <h2 className="ngwu-card-title">Enter a Room Code</h2>
            <form className="ngwu-form" onSubmit={(event) => void handleJoinSubmit(event)}>
              <div className="ngwu-field">
                <label htmlFor="room-code-input" className="ngwu-label">
                  Room Code
                </label>
                <input
                  id="room-code-input"
                  name="roomCode"
                  type="text"
                  className="ngwu-input ngwu-input--code"
                  placeholder="e.g. NG4A7K"
                  maxLength={6}
                  autoCapitalize="characters"
                  autoComplete="off"
                  value={roomInput}
                  onChange={(event) => setRoomInput(event.target.value)}
                />
              </div>
              <Button
                type="submit"
                variant="secondary"
                size="lg"
                fullWidth
                leftIcon={<UsersIcon width={19} height={19} />}
                disabled={isSubmitting}
              >
                {isSubmitting ? "Connecting…" : "Join Private Room"}
              </Button>
            </form>
          </Card>
        </div>
      ) : snapshot?.status === "waiting" ? (
        <Card variant="highlight">
          <div className="ngwu-step-kicker">Room Ready · Team {seat.team}</div>
          <h2 className="ngwu-card-title">Waiting for your friend</h2>
          <p className="ngwu-card-subtitle">
            Share this code. The match begins when one guest joins.
          </p>
          <div className="ngwu-room-code-box">
            <div>
              <div className="ngwu-room-code-label">Private Room Code</div>
              <div className="ngwu-room-code" data-testid="room-code">
                {seat.code}
              </div>
            </div>
            <Button
              variant="ghost"
              leftIcon={
                copyStatus === "copied" ? (
                  <CheckIcon width={16} height={16} />
                ) : (
                  <CopyIcon width={16} height={16} />
                )
              }
              onClick={() => void copyRoomCode()}
            >
              {copyStatus === "copied" ? "Copied" : "Copy"}
            </Button>
          </div>
          {copyStatus === "unavailable" ? (
            <p className="ngwu-form-error" role="status">
              Clipboard access is unavailable. Select and copy the code manually.
            </p>
          ) : null}
          <p role="status">
            {snapshot.seats.find((roomSeat) => roomSeat.team === "B")?.connected
              ? "Both players connected. Starting the match…"
              : "Room is private and ready for one guest."}
          </p>
          <Button variant="ghost" onClick={leaveRoom}>Leave Room</Button>
        </Card>
      ) : game && seat ? (
        <section
          className="ngwu-direct-game ngwu-direct-game--match"
          aria-label="Private 4v4 online match"
        >
          <header className="ngwu-direct-game-header">
            <div className="ngwu-direct-game-brand">
              <ClubCrest size="sm" decorative />
              <span>
                <h2>Private Match · Team {seat.team}</h2>
                <small>GUEST SESSION · SERVER AUTHORITATIVE</small>
              </span>
            </div>
            <span className="ngwu-match-score" role="status" aria-live="polite">
              TEAM A {game.match.score.A}–{game.match.score.B} TEAM B ·{" "}
              {formatMatchClock(game.match.elapsedSeconds)}
            </span>
            {game.match.phase !== "finished" ? (
              <button type="button" onClick={endMatch}>End Match</button>
            ) : null}
            <button type="button" className="ngwu-direct-game-leave" onClick={leaveRoom}>
              Leave Match
            </button>
          </header>
          {game.match.phase === "finished" ? (
            <p className="ngwu-match-management-copy" role="status">
              Match ended · final server score {game.match.score.A}–{game.match.score.B}.
            </p>
          ) : null}
          {game.match.phase === "restartPending" && game.match.restart ? (
            <p className="ngwu-match-management-copy" role="status">
              Team {game.match.restart.team} · {game.match.restart.kind}. Use the
              restart action when it is your turn; play resumes automatically.
            </p>
          ) : null}
          {snapshot.seats.some((roomSeat) => !roomSeat.connected) ? (
            <p className="ngwu-form-error" role="status">
              Opponent disconnected. Waiting up to 20 seconds for reconnection.
            </p>
          ) : null}
          <div className="ngwu-direct-game-stage">
            <OnlinePhaserPitch snapshot={snapshot} teamSide={seat.team} />
            {connectionState === "connected" && game.match.phase !== "finished" ? (
              <LocalControls
                intent={controlIntent}
                onIntentChange={setControlIntent}
                playerTeam={seat.team}
                possessionTeamId={possessionTeamId}
                restartKind={game.match.restart?.kind}
                restartTeam={game.match.restart?.team}
                restartReceivers={onlineRestartReceivers}
                selectedRestartReceiverId={selectedRestartReceiverId}
                onRestartReceiverSelect={setSelectedRestartReceiverId}
                passLabel={
                  game.match.phase === "restartPending" ? "Restart" : "Pass"
                }
              />
            ) : null}
          </div>
          <p className="ngwu-direct-game-footnote">
            Private online 4v4 · the server validates match state and score · no
            account required.
          </p>
        </section>
      ) : null}

      {!seat ? (
        <div className="ngwu-action-row">
          <Button variant="ghost" onClick={() => onNavigate("game")}>
            Return to Game Home
          </Button>
        </div>
      ) : null}
    </section>
  );
}
