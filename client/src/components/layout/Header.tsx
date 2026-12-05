import { useEffect, useRef, useState } from "react";
import { type AppRoute } from "../../types/navigation";
import { Button } from "../ui/Button";
import { ClubBrand } from "../ui/ClubBrand";
import { ChevronRightIcon, CloseIcon, MenuIcon } from "../ui/Icons";

export interface HeaderProps {
  onNavigate: (route: AppRoute) => void;
}

const PUBLIC_LINKS = [
  { label: "Features", target: "features" },
  { label: "About", target: "about" },
  { label: "Contact Us", target: "contact" },
] as const;

export function Header({ onNavigate }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    drawerRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuToggleRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  const handleSectionSelect = (target: string) => {
    setMenuOpen(false);
    const section = document.getElementById(target);
    section?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  };

  return (
    <header className="ngwu-header">
      <div className="ngwu-container ngwu-header-inner">
        <ClubBrand onClick={() => onNavigate("home")} />

        <nav className="ngwu-desktop-nav" aria-label="Primary navigation">
          {PUBLIC_LINKS.map((item) => (
            <button
              key={item.target}
              type="button"
              className="ngwu-nav-link"
              onClick={() => handleSectionSelect(item.target)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="ngwu-header-actions">
          <Button
            variant="primary"
            onClick={() => onNavigate("game")}
            className="ngwu-public-play-button"
          >
            Play Now
          </Button>

          <button
            ref={menuToggleRef}
            type="button"
            className="ngwu-menu-toggle"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="ngwu-mobile-navigation"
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

      <nav
        ref={drawerRef}
        id="ngwu-mobile-navigation"
        className="ngwu-mobile-drawer"
        aria-label="Mobile navigation drawer"
        hidden={!menuOpen}
      >
        {PUBLIC_LINKS.map((item) => (
          <button
            key={item.target}
            type="button"
            className="ngwu-mobile-drawer-link"
            onClick={() => handleSectionSelect(item.target)}
          >
            <span>{item.label}</span>
            <ChevronRightIcon width={18} height={18} />
          </button>
        ))}
        <button
          type="button"
          className="ngwu-mobile-drawer-link ngwu-mobile-drawer-play"
          onClick={() => {
            setMenuOpen(false);
            onNavigate("game");
          }}
        >
          <span>Play Now</span>
          <ChevronRightIcon width={18} height={18} />
        </button>
      </nav>
    </header>
  );
}
