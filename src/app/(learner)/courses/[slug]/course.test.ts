import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotFoundError } from "@/test/navigation-mock";

vi.mock("next/navigation", () => import("@/test/navigation-mock"));
vi.mock("@/lib/session", () => ({
  getSessionToken: vi.fn(async () => "t"),
}));
vi.mock("@/lib/xano/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/xano/client")>()),
  xano: { course: vi.fn() },
}));

import { XanoError, xano } from "@/lib/xano/client";
import { getCourseOrNotFound } from "./course";

describe("getCourseOrNotFound", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renvoie la formation avec les modules triés par position", async () => {
    vi.mocked(xano.course).mockResolvedValue({
      id: 1,
      slug: "s",
      title: "T",
      description: "D",
      progress: 0,
      status: "active",
      modules: [
        { id: 12, position: 2, title: "B", content: "", completed: false },
        { id: 11, position: 1, title: "A", content: "", completed: false },
      ],
    });
    const course = await getCourseOrNotFound("s");
    expect(xano.course).toHaveBeenCalledWith("t", "s");
    expect(course.modules.map((m) => m.position)).toEqual([1, 2]);
  });

  it.each([403, 404])("XanoError %i : notFound()", async (status) => {
    vi.mocked(xano.course).mockRejectedValue(new XanoError(status, "x"));
    await expect(getCourseOrNotFound("s")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("toute autre erreur est relancée", async () => {
    const error = new XanoError(500, "x");
    vi.mocked(xano.course).mockRejectedValue(error);
    await expect(getCourseOrNotFound("s")).rejects.toBe(error);
  });
});
