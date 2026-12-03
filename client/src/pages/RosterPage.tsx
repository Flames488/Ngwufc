import { useMemo, useState } from "react";
import { CLUB_ROSTER, type TeamSide } from "../data/roster";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";

type TeamFilter = "ALL" | TeamSide;

export function RosterPage() {
  const [teamFilter, setTeamFilter] = useState<TeamFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredPlayers = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();
    const numericQuery = normalizedSearch.replace(/^#/, "");
    return CLUB_ROSTER.filter((player) => {
      if (teamFilter !== "ALL" && player.team !== teamFilter) {
        return false;
      }
      if (!normalizedSearch) {
        return true;
      }
      return (
        player.name.toLowerCase().includes(normalizedSearch) ||
        (numericQuery.length > 0 && String(player.number) === numericQuery)
      );
    });
  }, [teamFilter, searchQuery]);

  return (
    <section className="ngwu-container ngwu-page" aria-label="NGWU FC Squad Roster">
      <div className="ngwu-page-hero">
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          <Badge tone="gold">14 Eligible Players</Badge>
          <Badge tone="forest">Equal Base Ratings</Badge>
        </div>
        <h1 className="ngwu-page-title">NGWU FC Official Squad Roster</h1>
        <p className="ngwu-page-lead">
          Odd roster numbers belong to Team A and even numbers belong to Team B.
          Numbering decides side allocation only—never position, base rating, or
          permanent starter/substitute status.
        </p>
      </div>

      <Card>
        <div className="ngwu-filter-row">
          <div className="ngwu-tab-group" role="group" aria-label="Filter squad by team">
            <button
              type="button"
              className="ngwu-tab"
              aria-pressed={teamFilter === "ALL"}
              onClick={() => setTeamFilter("ALL")}
            >
              All Players (14)
            </button>
            <button
              type="button"
              className="ngwu-tab"
              aria-pressed={teamFilter === "A"}
              onClick={() => setTeamFilter("A")}
            >
              Team A — Odd (7)
            </button>
            <button
              type="button"
              className="ngwu-tab"
              aria-pressed={teamFilter === "B"}
              onClick={() => setTeamFilter("B")}
            >
              Team B — Even (7)
            </button>
          </div>

          <div className="ngwu-field" style={{ minWidth: "14rem" }}>
            <label htmlFor="roster-search" className="ngwu-label">
              Find Player
            </label>
            <input
              id="roster-search"
              type="search"
              className="ngwu-input"
              placeholder="Search name or #..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </div>
        </div>
      </Card>

      {filteredPlayers.length === 0 ? (
        <Card>
          <p style={{ margin: 0, color: "var(--ngwu-muted-white)" }}>
            No squad players matched your search filter.
          </p>
        </Card>
      ) : (
        <div className="ngwu-roster-grid">
          {filteredPlayers.map((player) => (
            <div key={player.number} className="ngwu-player-card">
              <div className={`ngwu-player-number ngwu-player-number--${player.team}`}>
                #{player.number}
              </div>
              <div className="ngwu-player-meta">
                <div className="ngwu-player-name">{player.name}</div>
                <div className="ngwu-player-sub">
                  Team {player.team} &bull; {player.baseRatingLabel}
                </div>
                <div className="ngwu-player-sub">{player.permanentRole}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
