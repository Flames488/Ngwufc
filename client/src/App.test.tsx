import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  it("renders the Stage 1 foundation shell", () => {
    render(<App />);
    expect(screen.getByText("NGWU FC")).toBeTruthy();
    expect(screen.getByText("Stage 1 Foundation Ready")).toBeTruthy();
  });
});
