import { Footer } from "./components/layout/Footer";
import { Header } from "./components/layout/Header";
import { MobileBottomNav } from "./components/layout/MobileBottomNav";
import { useNavigation } from "./hooks/useNavigation";
import { HomePage } from "./pages/HomePage";
import { JoinMatchPage } from "./pages/JoinMatchPage";
import { PlayLobbyPage } from "./pages/PlayLobbyPage";
import { RosterPage } from "./pages/RosterPage";
import { RulesPage } from "./pages/RulesPage";

/**
 * NGWU FC Stage 2 responsive frontend shell and multi-view navigation.
 * Phaser 3 (Stage 4) and Socket.IO multiplayer (Stage 10) remain deferred.
 */
export default function App() {
  const { route, navigate } = useNavigation();

  const renderPage = () => {
    switch (route) {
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
      <Header activeRoute={route} onNavigate={navigate} />
      <main className="ngwu-main">{renderPage()}</main>
      <Footer />
      <MobileBottomNav activeRoute={route} onNavigate={navigate} />
    </div>
  );
}
