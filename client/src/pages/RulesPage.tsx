import { MATCH_RULES_OVERVIEW } from "../data/rulesStatus";
import { Badge, type BadgeTone } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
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
  return (
    <section className="ngwu-container ngwu-page" aria-label="Match Rules and Project Status">
      <div className="ngwu-page-hero">
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          <Badge tone="open">No Hardcoded Unconfirmed Rules</Badge>
          <Badge tone="ready" dot>
            100+ CCU Architecture Target
          </Badge>
        </div>
        <h1 className="ngwu-page-title">Match Rules &amp; Undecided Decisions</h1>
        <p className="ngwu-page-lead">
          Unconfirmed football rules remain open for owner approval and playtesting.
          Stage 2 displays status transparently without locking gameplay constants.
        </p>
      </div>

      <div style={{ display: "grid", gap: "0.95rem" }}>
        {MATCH_RULES_OVERVIEW.map((rule) => (
          <Card key={rule.id} variant={rule.status === "Undecided (Open)" ? "default" : "highlight"}>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.6rem",
                marginBottom: "0.5rem",
              }}
            >
              <h2
                style={{
                  margin: 0,
                  fontSize: "1.1rem",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.45rem",
                }}
              >
                <InfoIcon width={18} height={18} />
                <span>{rule.title}</span>
              </h2>
              <Badge tone={statusTone(rule.status)}>{rule.status}</Badge>
            </div>
            <p style={{ margin: 0, color: "var(--ngwu-muted-white)", lineHeight: 1.55 }}>
              {rule.summary}
            </p>
          </Card>
        ))}
      </div>
    </section>
  );
}
