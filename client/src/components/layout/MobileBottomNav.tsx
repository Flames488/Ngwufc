import type { ReactNode } from "react";
import { type AppRoute } from "../../types/navigation";
import { HomeIcon, InfoIcon, PlayIcon, TrophyIcon, UsersIcon } from "../ui/Icons";

export interface MobileBottomNavProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

const MOBILE_TABS: ReadonlyArray<{
  id: AppRoute;
  label: string;
  icon: ReactNode;
}> = [
  { id: "home", label: "Home", icon: <HomeIcon className="ngwu-bottom-nav-icon" /> },
  { id: "play", label: "Play", icon: <PlayIcon className="ngwu-bottom-nav-icon" /> },
  { id: "join", label: "Join", icon: <UsersIcon className="ngwu-bottom-nav-icon" /> },
  { id: "roster", label: "Squad", icon: <TrophyIcon className="ngwu-bottom-nav-icon" /> },
  { id: "rules", label: "Rules", icon: <InfoIcon className="ngwu-bottom-nav-icon" /> },
];

export function MobileBottomNav({ activeRoute, onNavigate }: MobileBottomNavProps) {
  return (
    <nav className="ngwu-bottom-nav" aria-label="Mobile quick navigation">
      {MOBILE_TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className="ngwu-bottom-nav-btn"
          aria-current={activeRoute === tab.id ? "page" : undefined}
          onClick={() => onNavigate(tab.id)}
        >
          {tab.icon}
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}
