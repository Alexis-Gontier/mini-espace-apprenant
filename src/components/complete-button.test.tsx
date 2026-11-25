import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/(learner)/courses/[slug]/actions", () => ({
  completeModuleAction: vi.fn(),
}));

import { completeModuleAction } from "@/app/(learner)/courses/[slug]/actions";
import { CompleteButton } from "./complete-button";

describe("CompleteButton", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("module terminé : affiche « Terminé », désactivé", () => {
    render(<CompleteButton moduleId={3} slug="s" completed />);
    const button = screen.getByRole("button", { name: "Terminé" });
    expect(button.hasAttribute("disabled")).toBe(true);
  });

  it("clic : appelle l'action une fois, bouton désactivé pendant l'envoi", async () => {
    let resolve: () => void = () => {};
    vi.mocked(completeModuleAction).mockReturnValue(
      new Promise((r) => {
        resolve = () =>
          r({ progress: 20, course_completed: false, created: true });
      }),
    );
    render(<CompleteButton moduleId={3} slug="s" completed={false} />);
    const button = screen.getByRole("button", {
      name: "Marquer comme terminé",
    });

    fireEvent.click(button);
    fireEvent.click(button);

    expect(completeModuleAction).toHaveBeenCalledTimes(1);
    expect(completeModuleAction).toHaveBeenCalledWith(3, "s");
    expect(button.hasAttribute("disabled")).toBe(true);
    await act(async () => resolve());
  });
});
