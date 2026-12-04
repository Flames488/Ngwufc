import { type AppRoute, NAV_ITEMS } from "../../types/navigation";
import { ClubCrest } from "../ui/ClubCrest";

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
            <div className="ngwu-footer-title">NGWU FC &bull; Football Unites Us</div>
            <div className="ngwu-footer-meta">
              Akwuke, Enugu &bull; Mobile-First Small-Sided Football
            </div>
          </div>
        </div>

        <nav className="ngwu-footer-links" aria-label="Footer navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="ngwu-footer-link"
              onClick={() => onNavigate(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>
    </footer>
  );
}
