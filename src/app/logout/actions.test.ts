import { describe, expect, it, vi } from "vitest";
import { RedirectError } from "@/test/navigation-mock";

const store = { delete: vi.fn() };
vi.mock("next/headers", () => ({ cookies: async () => store }));
vi.mock("next/navigation", () => import("@/test/navigation-mock"));

import { logoutAction } from "./actions";

describe("logoutAction", () => {
  it("supprime le cookie puis redirige vers /login", async () => {
    await expect(logoutAction()).rejects.toEqual(new RedirectError("/login"));
    expect(store.delete).toHaveBeenCalledWith("ema_session");
  });
});
