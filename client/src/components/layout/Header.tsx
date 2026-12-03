import { useEffect, useState } from "react";
import { type AppRoute, NAV_ITEMS } from "../../types/navigation";
import { Badge } from "../ui/Badge";
import { ClubBrand } from "../ui/ClubBrand";
import { ChevronRightIcon, CloseIcon, MenuIcon } from "../ui/Icons";

export interface HeaderProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function Header({ activeRoute, onNavigate }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  const handleSelect = (route: AppRoute) => {
    setMenuOpen(false);
    onNavigate(route);
  };

  return (
    <header className="ngwu-header">
      <div className="ngwu-container ngwu-header-inner">
        <ClubBrand onClick={() => handleSelect("home")} />

        <nav className="ngwu-desktop-nav" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="ngwu-nav-link"
              aria-current={activeRoute === item.id ? "page" : undefined}
              onClick={() => handleSelect(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="ngwu-header-actions">
          <Badge tone="ready" dot>
            Game Ready
          </Badge>

          <button
            type="button"
            className="ngwu-menu-toggle"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? (
              <CloseIcon width={20} height={20} />
            ) : (
              <MenuIcon width={20} height={20} />
            )}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav className="ngwu-mobile-drawer" aria-label="Mobile navigation drawer">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="ngwu-mobile-drawer-link"
              aria-current={activeRoute === item.id ? "page" : undefined}
              onClick={() => handleSelect(item.id)}
            >
              <span>{item.label}</span>
              <ChevronRightIcon width={18} height={18} />
            </button>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
