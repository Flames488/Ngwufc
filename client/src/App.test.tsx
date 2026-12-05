import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

beforeEach(() => {
  window.location.hash = "#/";
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("NGWU FC guest-first public and game navigation", () => {
  it("renders the public hero, guest-first message, feature links, and official crest", () => {
    render(<App />);

    expect(screen.getByRole("img", { name: "NGWU FC official club crest" })).toBeTruthy();
    expect(screen.getByText("Football starts here")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: /NGWU FC/i })).toBeTruthy();
    expect(screen.getByText("One team. One dream.")).toBeTruthy();
    expect(screen.getByText(/Enter NGWU FC as a guest/i)).toBeTruthy();

    const hero = screen.getByRole("region", { name: "NGWU FC Hero" });
    expect(within(hero).getByRole("button", { name: /^Play Now$/i })).toBeTruthy();
    expect(within(hero).getByRole("button", { name: /Explore Features/i })).toBeTruthy();
    const publicNav = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(within(publicNav).getByRole("button", { name: "Features" })).toBeTruthy();
    expect(within(publicNav).getByRole("button", { name: "About" })).toBeTruthy();
    expect(within(publicNav).getByRole("button", { name: "Contact Us" })).toBeTruthy();
    expect(within(publicNav).queryByRole("button", { name: "Join a Match" })).toBeNull();

    expect(screen.getByText("Play as a Guest")).toBeTruthy();
    expect(screen.getByText("Training Is Ready")).toBeTruthy();
    expect(screen.getByText("More Modes Ahead")).toBeTruthy();
  });

  it("enters the branded game splash and starts training as a guest", async () => {
    render(<App />);

    const hero = screen.getByRole("region", { name: "NGWU FC Hero" });
    fireEvent.click(within(hero).getByRole("button", { name: /^Play Now$/i }));

    expect(screen.getByRole("status").textContent).toMatch(/Loading your game/i);
    expect(await screen.findByRole("heading", { level: 1, name: /ONE TEAM\. ONE DREAM\./i })).toBeTruthy();
    expect(screen.getByText("Guest play is active")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Start Training as Guest" }));
    expect(
      screen.getByRole("heading", { level: 1, name: /Play Now — Local Match Setup/i })
    ).toBeTruthy();
    expect(screen.getByText(/Emmanuel/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Team B \(Even/i }));
    expect(screen.getByText(/Ebube/)).toBeTruthy();
    expect(screen.getByText(/Undecided \(4-a-side working assumption/i)).toBeTruthy();

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        session: { id: "session-123456", createdAt: 1234 },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    fireEvent.click(screen.getByRole("button", { name: "Preview Team B Setup" }));
    expect(await screen.findByRole("img", {
      name: "NGWU FC top-down player control preview for Team B",
    })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Move up" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pass" })).toBeTruthy();
    expect(screen.getByText(/Server session session-/)).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3001/api/v1/sessions",
      expect.objectContaining({ method: "POST" })
    );
  }, 15_000);

  it("opens the multiplayer room preview from the game dashboard", async () => {
    render(<App />);

    const hero = screen.getByRole("region", { name: "NGWU FC Hero" });
    fireEvent.click(within(hero).getByRole("button", { name: /^Play Now$/i }));
    expect(await screen.findByRole("heading", { level: 1, name: /ONE TEAM\. ONE DREAM\./i })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /View room setup preview/i }));

    expect(
      screen.getByRole("heading", { level: 1, name: /Join a Private 1v1 Match/i })
    ).toBeTruthy();

    const input = screen.getByLabelText("Room Code");
    fireEvent.change(input, { target: { value: "ab" } });
    fireEvent.click(screen.getByRole("button", { name: /Validate & Preview Join/i }));
    expect(screen.getByRole("alert").textContent).toMatch(/4 to 8 character room code/i);

    fireEvent.change(input, { target: { value: "ng4a7k" } });
    fireEvent.click(screen.getByRole("button", { name: /Validate & Preview Join/i }));
    expect(screen.getByTestId("preview-room-code").textContent).toBe("NG4A7K");
  });

  it("opens the squad roster inside the game and filters by team and search", async () => {
    render(<App />);

    fireEvent.click(
      within(screen.getByRole("region", { name: "NGWU FC Hero" })).getByRole("button", {
        name: /^Play Now$/i,
      })
    );
    expect(await screen.findByRole("heading", { level: 1, name: /ONE TEAM\. ONE DREAM\./i })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Squad Roster" }));

    expect(
      screen.getByRole("heading", { level: 1, name: /NGWU FC Official Squad Roster/i })
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Team B — Even/i }));
    expect(screen.getByText("Mandela")).toBeTruthy();
    expect(screen.queryByText("Emmanuel")).toBeNull();

    const search = screen.getByLabelText("Find Player");
    fireEvent.change(search, { target: { value: "Repented" } });
    expect(screen.getByText("Repented")).toBeTruthy();
    expect(screen.queryByText("Mandela")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /All Players/i }));
    fireEvent.change(search, { target: { value: "#14" } });
    expect(screen.getByText("Mandela")).toBeTruthy();
    expect(screen.queryByText("Repented")).toBeNull();
  });

  it("opens match settings inside the game and keeps unconfirmed rules explicitly open", async () => {
    render(<App />);

    fireEvent.click(
      within(screen.getByRole("region", { name: "NGWU FC Hero" })).getByRole("button", {
        name: /^Play Now$/i,
      })
    );
    expect(await screen.findByRole("heading", { level: 1, name: /ONE TEAM\. ONE DREAM\./i })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Match Settings" }));

    expect(
      screen.getByRole("heading", { level: 1, name: /Match Rules & Undecided Decisions/i })
    ).toBeTruthy();
    expect(screen.getAllByText("Undecided (Open)").length).toBeGreaterThanOrEqual(4);
  });

  it("supports the public drawer, game navigation and mobile bottom navigation", async () => {
    render(<App />);

    const toggle = screen.getByRole("button", { name: "Open navigation menu" });
    fireEvent.click(toggle);
    expect(screen.getByRole("navigation", { name: "Mobile navigation drawer" })).toBeTruthy();
    expect(document.activeElement).toBe(
      within(screen.getByRole("navigation", { name: "Mobile navigation drawer" })).getByRole(
        "button",
        { name: "Features" }
      )
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("navigation", { name: "Mobile navigation drawer" })).toBeNull();
    expect(document.activeElement).toBe(toggle);

    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const drawer = screen.getByRole("navigation", { name: "Mobile navigation drawer" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Play Now" }));
    expect(await screen.findByRole("heading", { level: 1, name: /ONE TEAM\. ONE DREAM\./i })).toBeTruthy();

    const bottomNav = screen.getByRole("navigation", { name: "Mobile quick navigation" });
    fireEvent.click(within(bottomNav).getByRole("button", { name: "Squad" }));
    expect(
      screen.getByRole("heading", { level: 1, name: /NGWU FC Official Squad Roster/i })
    ).toBeTruthy();

    fireEvent.click(within(bottomNav).getByRole("button", { name: "Rules" }));
    expect(
      screen.getByRole("heading", { level: 1, name: /Match Rules & Undecided Decisions/i })
    ).toBeTruthy();

    fireEvent.click(within(bottomNav).getByRole("button", { name: "Home" }));
    expect(
      screen.getByRole("heading", { level: 1, name: /ONE TEAM\. ONE DREAM\./i })
    ).toBeTruthy();
  });

  it("handles unavailable clipboard gracefully without falsely reporting Copied", async () => {
    const originalClipboard = navigator.clipboard;
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });

    try {
      render(<App />);
      const hero = screen.getByRole("region", { name: "NGWU FC Hero" });
      fireEvent.click(within(hero).getByRole("button", { name: /^Play Now$/i }));
      expect(await screen.findByRole("heading", { level: 1, name: /ONE TEAM\. ONE DREAM\./i })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: /View room setup preview/i }));

      fireEvent.click(screen.getByRole("button", { name: /^Copy$/i }));
      expect(screen.queryByRole("button", { name: /^Copied$/i })).toBeNull();
      expect(screen.getByText(/Clipboard access is unavailable/i)).toBeTruthy();
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        value: originalClipboard,
        configurable: true,
      });
    }
  });

  it("updates active page when browser hashchange fires", async () => {
    render(<App />);

    window.location.hash = "#/roster";
    fireEvent(window, new HashChangeEvent("hashchange"));

    expect(
      await screen.findByRole("heading", { level: 1, name: /NGWU FC Official Squad Roster/i })
    ).toBeTruthy();
  });

  it("normalizes trailing slashes and updates page metadata for hash routes", async () => {
    render(<App />);

    window.location.hash = "#/play/";
    fireEvent(window, new HashChangeEvent("hashchange"));

    expect(
      await screen.findByRole("heading", { level: 1, name: /Play Now — Local Match Setup/i })
    ).toBeTruthy();
    expect(document.title).toBe("Local Match Setup Preview | NGWU FC");
    expect(document.querySelector('meta[name="description"]')?.getAttribute("content")).toMatch(
      /pitch and AI match are planned/
    );
  });

  it("provides a skip link and announces route changes", async () => {
    render(<App />);

    fireEvent.click(screen.getByRole("link", { name: "Skip to main content" }));
    expect(document.activeElement).toBe(document.getElementById("main-content"));

    window.location.hash = "#/roster";
    fireEvent(window, new HashChangeEvent("hashchange"));
    expect(
      await screen.findByText("Official Squad Roster | NGWU FC", { selector: "p" })
    ).toBeTruthy();
  });
});
