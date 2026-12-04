import { useMemo } from "react";
import type { RosterPlayer } from "../../data/roster";
import { createPlayerSpriteDataUri } from "../../game/playerArt";

interface PlayerPortraitProps {
  player: Pick<RosterPlayer, "number" | "name" | "team">;
  className?: string;
  frame?: number;
  decorative?: boolean;
}

export function PlayerPortrait({
  player,
  className = "",
  frame = 0,
  decorative = false,
}: PlayerPortraitProps) {
  const src = useMemo(
    () => createPlayerSpriteDataUri(player.number, player.team, frame),
    [player.number, player.team, frame]
  );

  return (
    <img
      className={className}
      src={src}
      alt={decorative ? "" : `${player.name}, Team ${player.team}, squad number ${player.number}`}
      width={160}
      height={192}
      loading="lazy"
      decoding="async"
      draggable={false}
    />
  );
}
