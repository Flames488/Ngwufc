import { useCallback, useEffect, useState } from "react";
import { type AppRoute, parseRouteFromHash, routeToHash } from "../types/navigation";
import { requestGameDisplay } from "../game/display";

export function useNavigation() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== "undefined" ? parseRouteFromHash(window.location.hash) : "home"
  );

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(parseRouteFromHash(window.location.hash));
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    if (nextRoute === "play") requestGameDisplay();

    const targetHash = routeToHash(nextRoute);
    if (typeof window !== "undefined") {
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
      try {
        if (typeof window.scrollTo === "function") {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      } catch {
        // Ignore unimplemented scrollTo in test environments such as jsdom.
      }
    }
    setRoute(nextRoute);
  }, []);

  return { route, navigate };
}
