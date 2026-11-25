import { cleanup, render } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { posthog } = vi.hoisted(() => ({
  posthog: {
    __loaded: true,
    identify: vi.fn(),
    capture: vi.fn(),
    reset: vi.fn(),
    get_distinct_id: vi.fn(() => "anonyme"),
  },
}));
vi.mock("posthog-js", () => ({ default: posthog }));

import { IdentifyUser } from "./identify-user";
import { ResetAnalytics } from "./reset-analytics";
import { TrackCourseView } from "./track-course-view";

describe("composants analytics", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    posthog.__loaded = true;
  });

  it("IdentifyUser identifie l'apprenant avec son id Xano", () => {
    render(<IdentifyUser id={42} email="a@b.fr" />);
    expect(posthog.identify).toHaveBeenCalledWith("42", { email: "a@b.fr" });
  });

  it("IdentifyUser ne réidentifie pas un apprenant déjà identifié", () => {
    posthog.get_distinct_id.mockReturnValueOnce("42");
    render(<IdentifyUser id={42} email="a@b.fr" />);
    expect(posthog.identify).not.toHaveBeenCalled();
  });

  it("TrackCourseView capture course_viewed une seule fois (StrictMode)", () => {
    render(
      <StrictMode>
        <TrackCourseView slug="automatiser-avec-make" />
      </StrictMode>,
    );
    expect(posthog.capture).toHaveBeenCalledOnce();
    expect(posthog.capture).toHaveBeenCalledWith("course_viewed", {
      slug: "automatiser-avec-make",
    });
  });

  it("ResetAnalytics oublie l'apprenant précédent", () => {
    render(<ResetAnalytics />);
    expect(posthog.reset).toHaveBeenCalledOnce();
  });

  it("PostHog non initialisé (pas de clé) : aucun appel", () => {
    posthog.__loaded = false;
    render(
      <>
        <IdentifyUser id={42} email="a@b.fr" />
        <TrackCourseView slug="s" />
        <ResetAnalytics />
      </>,
    );
    expect(posthog.identify).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
    expect(posthog.reset).not.toHaveBeenCalled();
  });
});
