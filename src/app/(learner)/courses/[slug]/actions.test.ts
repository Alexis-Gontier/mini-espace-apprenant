import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => import("@/test/navigation-mock"));
vi.mock("@/lib/analytics/after-response", () => ({
  captureAfterResponse: vi.fn(),
}));
vi.mock("@/lib/session", () => ({
  getSessionToken: vi.fn(async () => "t"),
}));
vi.mock("@/lib/xano/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/xano/client")>()),
  xano: { completeModule: vi.fn() },
}));

import { revalidatePath } from "next/cache";
import { captureAfterResponse } from "@/lib/analytics/after-response";
import { XanoError, xano } from "@/lib/xano/client";
import { completeModuleAction } from "./actions";

describe("completeModuleAction", () => {
  beforeEach(() => vi.clearAllMocks());

  it("succès : appelle Xano puis revalide / et la page formation", async () => {
    vi.mocked(xano.completeModule).mockResolvedValue({
      progress: 20,
      course_completed: false,
      created: true,
    });
    expect(await completeModuleAction(3, "automatiser-avec-make")).toEqual({
      progress: 20,
      course_completed: false,
      created: true,
    });
    expect(xano.completeModule).toHaveBeenCalledWith("t", 3);
    expect(captureAfterResponse).toHaveBeenCalledWith("t", "module_completed", {
      module_id: 3,
      slug: "automatiser-avec-make",
      progress: 20,
      course_completed: false,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/courses/automatiser-avec-make",
    );
  });

  it("module déjà terminé (created false) : pas de module_completed", async () => {
    vi.mocked(xano.completeModule).mockResolvedValue({
      progress: 20,
      course_completed: false,
      created: false,
    });
    await completeModuleAction(3, "s");
    expect(captureAfterResponse).not.toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });

  it("XanoError 403 : relancée, rien n'est revalidé", async () => {
    const error = new XanoError(403, "x");
    vi.mocked(xano.completeModule).mockRejectedValue(error);
    await expect(completeModuleAction(3, "s")).rejects.toBe(error);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(captureAfterResponse).not.toHaveBeenCalled();
  });

  it.each([
    [0, "s"],
    [1.5, "s"],
    [3, "../admin"],
    [3, ""],
  ])("entrée invalide (%s, %s) : refusée sans appel à Xano", async (id, slug) => {
    await expect(completeModuleAction(id, slug)).rejects.toThrow();
    expect(xano.completeModule).not.toHaveBeenCalled();
  });
});
