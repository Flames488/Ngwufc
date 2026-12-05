export function requestGameDisplay(): void {
  const isMobile =
    window.matchMedia?.("(pointer: coarse)").matches === true ||
    window.innerWidth <= 768;
  if (!isMobile) return;

  const orientation = window.screen.orientation as ScreenOrientation & {
    lock?: (orientation: "landscape") => Promise<void>;
  };
  if (typeof orientation?.lock === "function") {
    void orientation.lock("landscape").catch((error: unknown) => {
      console.info("Landscape orientation lock is unavailable:", error);
    });
  }

  if (document.fullscreenEnabled && !document.fullscreenElement) {
    void document.documentElement.requestFullscreen().catch((error: unknown) => {
      console.info("Fullscreen mode is unavailable:", error);
    });
  }
}

export function releaseGameDisplay(): void {
  if (document.fullscreenElement) {
    void document.exitFullscreen().catch((error: unknown) => {
      console.info("Fullscreen mode could not be exited:", error);
    });
  }

  try {
    window.screen.orientation?.unlock();
  } catch (error: unknown) {
    console.info("Screen orientation could not be unlocked:", error);
  }
}
