// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ProgressBar } from "./progress-bar";

describe("ProgressBar", () => {
  afterEach(cleanup);

  it("affiche 20 % avec aria-valuenow=20", () => {
    render(<ProgressBar value={20} />);
    expect(screen.getByText("20 %")).toBeDefined();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(
      "20",
    );
  });

  it("borne la valeur entre 0 et 100", () => {
    render(<ProgressBar value={130} />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(
      "100",
    );
  });
});
