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
    expect(
      screen.getByText(/Enter as a guest, train your players, or start a local 4v4 match/i)
    ).toBeTruthy();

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

  it("enters the branded dashboard and starts Phaser training directly as a guest", async () => {
    render(<App />);

    const hero = screen.getByRole("region", { name: "NGWU FC Hero" });
    fireEvent.click(within(hero).getByRole("button", { name: /^Play Now$/i }));

    expect(screen.getByRole("status").textContent).toMatch(/Loading your game/i);
    expect(await screen.findByRole("heading", { level: 1, name: "Welcome to NGWU FC" })).toBeTruthy();
    expect(screen.getByText("Guest play is active")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3, name: "Local 4v4 Match" })).toBeTruthy();
    expect(screen.getAllByText(/Match duration remains undecided/).length).toBeGreaterThan(0);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        session: { id: "session-123456", createdAt: 1234 },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    fireEvent.click(screen.getByRole("button", { name: "Play as Guest" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Training Ground" })).toBeTruthy();
    expect(await screen.findByRole("img", {
      name: "NGWU FC local training pitch for Team A",
    })).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: "Move player with the 360-degree joystick",
      })
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tackle" })).toBeTruthy();
    expect(screen.getByText("GUEST SESSION ACTIVE")).toBeTruthy();
    expect(screen.queryByText(/Local Match Setup/i)).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3001/api/v1/sessions",
      expect.objectContaining({ method: "POST" })
    );
  }, 15_000);

  it("keeps local training and 4v4 playable when the guest-session server is offline", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          session: { id: "session-reconnected", createdAt: 1234 },
        }),
      });
    vi.stubGlobal("fetch", fetchMock);
    render(<App />);

    fireEvent.click(
      within(screen.getByRole("region", { name: "NGWU FC Hero" })).getByRole(
        "button",
        { name: /^Play Now$/i }
      )
    );
    expect(await screen.findByRole("heading", {
      level: 1,
      name: "Welcome to NGWU FC",
    })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Play as Guest" }));

    expect(await screen.findByRole("img", {
      name: "NGWU FC local training pitch for Team A",
    })).toBeTruthy();
    expect(screen.getByText("LOCAL OFFLINE MODE")).toBeTruthy();
    expect(screen.getByText(/this session will not be recorded/i)).toBeTruthy();

    const teamAFormation = screen.getByRole("combobox", {
      name: "Team A formation",
    }) as HTMLSelectElement;
    const teamBFormation = screen.getByRole("combobox", {
      name: "Team B formation",
    }) as HTMLSelectElement;
    fireEvent.change(teamAFormation, { target: { value: "1-1-2" } });
    fireEvent.change(teamBFormation, { target: { value: "1-2-1" } });
    expect(teamAFormation.value).toBe("1-1-2");
    expect(teamBFormation.value).toBe("1-2-1");

    fireEvent.click(screen.getByRole("button", { name: "Start 4v4 Match" }));
    expect(screen.getByRole("img", {
      name: "NGWU FC local 4v4 match for Team A",
    })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Retry Server" }));
    expect(await screen.findByText("GUEST SESSION ACTIVE")).toBeTruthy();
    expect(screen.getByRole("img", {
      name: "NGWU FC local 4v4 match for Team A",
    })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("starts a 4v4 match and supports manual lineup changes at kickoff", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({
          session: { id: "session-4v4", createdAt: 1234 },
        }),
      })
    );
    render(<App />);
    fireEvent.click(
      within(screen.getByRole("region", { name: "NGWU FC Hero" })).getByRole(
        "button",
        { name: /^Play Now$/i }
      )
    );
    expect(await screen.findByRole("heading", {
      level: 1,
      name: "Welcome to NGWU FC",
    })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Play as Guest" }));
    expect(await screen.findByRole("heading", {
      level: 1,
      name: "Training Ground",
    })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Start 4v4 Match" }));
    expect(await screen.findByRole("heading", {
      level: 1,
      name: "Local 4v4 Match",
    })).toBeTruthy();
    expect(screen.getByRole("img", {
      name: "NGWU FC local 4v4 match for Team A",
    })).toBeTruthy();
    expect(screen.getByText(/elapsed clock only; match duration is undecided/i))
      .toBeTruthy();
    expect(screen.getByRole("button", { name: "Restart" })).toBeTruthy();

    const outgoing = screen.getByLabelText("Player to substitute off") as HTMLSelectElement;
    const incoming = screen.getByLabelText("Player to substitute on") as HTMLSelectElement;
    const outgoingNumber = outgoing.options[0].value;
    const incomingNumber = incoming.options[0].value;
    fireEvent.click(screen.getByRole("button", { name: "Make Manual Sub" }));
    const updatedOutgoing = screen.getByLabelText(
      "Player to substitute off"
    ) as HTMLSelectElement;
    const updatedIncoming = screen.getByLabelText(
      "Player to substitute on"
    ) as HTMLSelectElement;

    expect(
      Array.from(updatedOutgoing.options).some(
        (option) => option.value === incomingNumber
      )
    ).toBe(true);
    expect(
      Array.from(updatedIncoming.options).some(
        (option) => option.value === outgoingNumber
      )
    ).toBe(true);
  }, 15_000);

  it("blocks training in portrait and resumes the same game view in landscape", async () => {
    const originalWidth = window.innerWidth;
    const originalHeight = window.innerHeight;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 844 });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({
          session: { id: "session-orientation", createdAt: 1234 },
        }),
      })
    );

    try {
      render(<App />);
      fireEvent.click(
        within(screen.getByRole("region", { name: "NGWU FC Hero" })).getByRole(
          "button",
          { name: /^Play Now$/i }
        )
      );
      expect(await screen.findByRole("heading", {
        level: 1,
        name: "Welcome to NGWU FC",
      })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Play as Guest" }));

      expect(await screen.findByRole("alertdialog")).toBeTruthy();
      expect(screen.getByText("Rotate to landscape")).toBeTruthy();
      const pitch = await screen.findByRole("img", {
        name: "NGWU FC local training pitch for Team A",
      });

      Object.defineProperty(window, "innerWidth", { configurable: true, value: 844 });
      Object.defineProperty(window, "innerHeight", { configurable: true, value: 390 });
      fireEvent(window, new Event("resize"));

      expect(await screen.findByRole("heading", { level: 1, name: "Training Ground" })).toBeTruthy();
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(screen.getByRole("img", {
        name: "NGWU FC local training pitch for Team A",
      })).toBe(pitch);
    } finally {
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        value: originalWidth,
      });
      Object.defineProperty(window, "innerHeight", {
        configurable: true,
        value: originalHeight,
      });
    }
  }, 15_000);

  it("opens the multiplayer lobby and validates private room codes", async () => {
    render(<App />);

    const hero = screen.getByRole("region", { name: "NGWU FC Hero" });
    fireEvent.click(within(hero).getByRole("button", { name: /^Play Now$/i }));
    expect(await screen.findByRole("heading", { level: 1, name: "Welcome to NGWU FC" })).toBeTruthy();
    const friendCard = screen
      .getByRole("heading", { level: 3, name: "Friend Match" })
      .closest(".ngwu-dashboard-mode");
    if (!(friendCard instanceof HTMLElement)) {
      throw new Error("Friend match card is missing.");
    }
    fireEvent.click(within(friendCard).getByRole("button", { name: "Enter Game" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Play a Friend Online" })).toBeTruthy();

    const input = screen.getByLabelText("Room Code");
    fireEvent.change(input, { target: { value: "ab" } });
    fireEvent.click(screen.getByRole("button", { name: /Join Private Room/i }));
    expect(screen.getByRole("alert").textContent).toMatch(/6 character room code/i);
    expect(
      screen.getByRole("button", { name: /Create Private Room/i })
    ).toBeTruthy();
  });

  it("opens the squad roster inside the game and filters by team and search", async () => {
    render(<App />);

    fireEvent.click(
      within(screen.getByRole("region", { name: "NGWU FC Hero" })).getByRole("button", {
        name: /^Play Now$/i,
      })
    );
    expect(await screen.findByRole("heading", { level: 1, name: "Welcome to NGWU FC" })).toBeTruthy();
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
    expect(await screen.findByRole("heading", { level: 1, name: "Welcome to NGWU FC" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Match Settings" }));

    expect(
      screen.getByRole("heading", { level: 1, name: /Match Rules & Undecided Decisions/i })
    ).toBeTruthy();
    expect(screen.getAllByText("Undecided (Open)").length).toBeGreaterThanOrEqual(1);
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
    expect(await screen.findByRole("heading", { level: 1, name: "Welcome to NGWU FC" })).toBeTruthy();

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
      screen.getByRole("heading", { level: 1, name: "Welcome to NGWU FC" })
    ).toBeTruthy();
  });

  it("does not display placeholder room codes as live rooms", async () => {
    render(<App />);
    const hero = screen.getByRole("region", { name: "NGWU FC Hero" });
    fireEvent.click(within(hero).getByRole("button", { name: /^Play Now$/i }));
    await screen.findByRole("heading", { level: 1, name: "Welcome to NGWU FC" });
    window.location.hash = "#/join";
    fireEvent(window, new HashChangeEvent("hashchange"));

    expect(await screen.findByRole("heading", { level: 1, name: "Play a Friend Online" })).toBeTruthy();
    expect(screen.queryByTestId("preview-room-code")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Copy$/i })).toBeNull();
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
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({
          session: { id: "session-metadata", createdAt: 1234 },
        }),
      })
    );

    window.location.hash = "#/play/";
    fireEvent(window, new HashChangeEvent("hashchange"));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Training Ground" })
    ).toBeTruthy();
    expect(document.title).toBe("Training Ground | NGWU FC");
    expect(document.querySelector('meta[name="description"]')?.getAttribute("content")).toMatch(
      /local training experience/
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
