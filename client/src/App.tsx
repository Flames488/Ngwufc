import { Footer } from "./components/layout/Footer";
import { Header } from "./components/layout/Header";
import { GameExperienceShell } from "./components/layout/GameExperienceShell";
import { useNavigation } from "./hooks/useNavigation";
import { type MouseEvent, useEffect, useRef } from "react";
import { ROUTE_METADATA } from "./types/navigation";
import { HomePage } from "./pages/HomePage";
import { GameDashboardPage } from "./pages/GameDashboardPage";
import { JoinMatchPage } from "./pages/JoinMatchPage";
import { PlayLobbyPage } from "./pages/PlayLobbyPage";
import { RosterPage } from "./pages/RosterPage";
import { RulesPage } from "./pages/RulesPage";

/**
 * NGWU FC Stage 2 responsive frontend shell and multi-view navigation.
 * Phaser player movement (Stage 6) is available; match simulation and
 * Socket.IO multiplayer (Stages 7–10) remain deferred.
 */
export default function App() {
  const { route, navigate } = useNavigation();
  const previousRoute = useRef(route);

  useEffect(() => {
    const metadata = ROUTE_METADATA[route];
    document.title = metadata.title;

    let description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!description) {
      description = document.createElement("meta");
      description.name = "description";
      document.head.append(description);
    }
    description.content = metadata.description;

    if (previousRoute.current !== route) {
      document.getElementById("main-content")?.focus({ preventScroll: true });
    }
    previousRoute.current = route;
  }, [route]);

  const skipToContent = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    document.getElementById("main-content")?.focus();
  };

  const renderPage = () => {
    switch (route) {
      case "game":
        return <GameDashboardPage onNavigate={navigate} />;
      case "play":
        return <PlayLobbyPage onNavigate={navigate} />;
      case "join":
        return <JoinMatchPage onNavigate={navigate} />;
      case "roster":
        return <RosterPage />;
      case "rules":
        return <RulesPage />;
      case "home":
      default:
        return <HomePage onNavigate={navigate} />;
    }
  };

  return (
    <div className="ngwu-shell">
      <a className="ngwu-skip-link" href="#main-content" onClick={skipToContent}>
        Skip to main content
      </a>
      {route === "home" ? (
        <>
          <Header onNavigate={navigate} />
          <main className="ngwu-main" id="main-content" tabIndex={-1}>
            <p className="ngwu-sr-only" aria-live="polite" aria-atomic="true">
              {ROUTE_METADATA[route].title}
            </p>
            {renderPage()}
          </main>
          <Footer onNavigate={navigate} />
        </>
      ) : (
        <GameExperienceShell activeRoute={route} onNavigate={navigate}>
          <main className="ngwu-main ngwu-game-main" id="main-content" tabIndex={-1}>
            <p className="ngwu-sr-only" aria-live="polite" aria-atomic="true">
              {ROUTE_METADATA[route].title}
            </p>
            {renderPage()}
          </main>
        </GameExperienceShell>
      )}
    </div>
  );
}
