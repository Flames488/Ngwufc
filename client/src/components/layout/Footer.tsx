import { type AppRoute } from "../../types/navigation";
import { ClubCrest } from "../ui/ClubCrest";
import { Button } from "../ui/Button";

export interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="ngwu-footer">
      <div className="ngwu-container ngwu-footer-inner">
        <div className="ngwu-footer-brand">
          <ClubCrest size="md" decorative />
          <div>
            <div className="ngwu-footer-title">NGWU FC &bull; One Team. One Dream.</div>
            <div className="ngwu-footer-meta">
              Standalone football game &bull; Guest play, no sign-in
            </div>
          </div>
        </div>

        <nav className="ngwu-footer-links" aria-label="Footer navigation">
          {[
            { label: "Features", target: "features" },
            { label: "About", target: "about" },
            { label: "Contact", target: "contact" },
          ].map((item) => (
            <button
              key={item.target}
              type="button"
              className="ngwu-footer-link"
              onClick={() => {
                document.getElementById(item.target)?.scrollIntoView({
                  behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                    ? "auto"
                    : "smooth",
                });
              }}
            >
              {item.label}
            </button>
          ))}
          <Button variant="primary" onClick={() => onNavigate("game")}>
            Play Now
          </Button>
        </nav>
      </div>
    </footer>
  );
}
