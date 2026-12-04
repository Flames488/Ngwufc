import { MATCH_RULES_OVERVIEW } from "../data/rulesStatus";
import { Badge, type BadgeTone } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { ClubCrest } from "../components/ui/ClubCrest";
import { InfoIcon } from "../components/ui/Icons";

function statusTone(status: (typeof MATCH_RULES_OVERVIEW)[number]["status"]): BadgeTone {
  switch (status) {
    case "Confirmed Direction":
      return "forest";
    case "Working Concept":
      return "gold";
    case "Undecided (Open)":
      return "open";
  }
}

export function RulesPage() {
  const confirmedCount = MATCH_RULES_OVERVIEW.filter(
    (item) => item.status === "Confirmed Direction"
  ).length;
  const workingCount = MATCH_RULES_OVERVIEW.filter(
    (item) => item.status === "Working Concept"
  ).length;
  const undecidedCount = MATCH_RULES_OVERVIEW.filter(
    (item) => item.status === "Undecided (Open)"
  ).length;

  return (
    <section className="ngwu-container ngwu-page" aria-label="Match Rules and Project Status">
      <div className="ngwu-page-hero">
        <div className="ngwu-page-hero-top">
          <div className="ngwu-stack">
            <div className="ngwu-badge-row">
              <Badge tone="open">No Hardcoded Unconfirmed Rules</Badge>
              <Badge tone="ready" dot>
                100+ CCU Architecture Target
              </Badge>
            </div>
            <h1 className="ngwu-page-title">Match Rules &amp; Undecided Decisions</h1>
            <p className="ngwu-page-lead">
              Unconfirmed football rules remain open for owner approval and playtesting.
              Stage 2 displays rule status transparently without locking gameplay
              constants.
            </p>
          </div>
          <ClubCrest size="md" decorative />
        </div>
      </div>

      <div className="ngwu-stats-strip" aria-label="Rule confirmation summary">
        <div className="ngwu-stat-tile">
          <div className="ngwu-stat-value">{confirmedCount}</div>
          <div className="ngwu-stat-label">Confirmed Direction</div>
        </div>
        <div className="ngwu-stat-tile">
          <div className="ngwu-stat-value">{workingCount}</div>
          <div className="ngwu-stat-label">Working Concepts</div>
        </div>
        <div className="ngwu-stat-tile">
          <div className="ngwu-stat-value">{undecidedCount}</div>
          <div className="ngwu-stat-label">Undecided (Open)</div>
        </div>
        <div className="ngwu-stat-tile">
          <div className="ngwu-stat-value">0</div>
          <div className="ngwu-stat-label">Locked Unconfirmed Rules</div>
        </div>
      </div>

      <div className="ngwu-rules-list">
        {MATCH_RULES_OVERVIEW.map((rule) => (
          <Card
            key={rule.id}
            variant={rule.status === "Undecided (Open)" ? "default" : "highlight"}
          >
            <div className="ngwu-rule-header">
              <h2 className="ngwu-rule-title">
                <InfoIcon width={18} height={18} />
                <span>{rule.title}</span>
              </h2>
              <Badge tone={statusTone(rule.status)}>{rule.status}</Badge>
            </div>
            <p className="ngwu-rule-copy">{rule.summary}</p>
          </Card>
        ))}
      </div>
    </section>
  );
}
