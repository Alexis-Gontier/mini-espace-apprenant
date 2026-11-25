import { beforeEach, describe, expect, it, vi } from "vitest";
import { RedirectError } from "@/test/navigation-mock";

vi.mock("next/navigation", () => import("@/test/navigation-mock"));
vi.mock("@/lib/session", () => ({
  getSessionToken: vi.fn(),
  clearSessionToken: vi.fn(),
}));

import { clearSessionToken, getSessionToken } from "@/lib/session";
import { XanoError } from "@/lib/xano/client";
import { withAuth, withAuthAction } from "./auth";

describe("withAuth", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sans cookie : redirige vers /login", async () => {
    vi.mocked(getSessionToken).mockResolvedValue(null);
    const fn = vi.fn();
    await expect(withAuth(fn)).rejects.toEqual(new RedirectError("/login"));
    expect(fn).not.toHaveBeenCalled();
  });

  it("passe le token et renvoie le résultat", async () => {
    vi.mocked(getSessionToken).mockResolvedValue("t");
    expect(await withAuth(async (token) => `ok:${token}`)).toBe("ok:t");
  });

  it("XanoError 401 : redirige vers /logout?expired=1", async () => {
    vi.mocked(getSessionToken).mockResolvedValue("t");
    await expect(
      withAuth(async () => {
        throw new XanoError(401, "expired");
      }),
    ).rejects.toEqual(new RedirectError("/logout?expired=1"));
  });

  it("toute autre erreur est relancée", async () => {
    vi.mocked(getSessionToken).mockResolvedValue("t");
    const error = new XanoError(404, "not found");
    await expect(
      withAuth(async () => {
        throw error;
      }),
    ).rejects.toBe(error);
  });
});

describe("withAuthAction", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sans cookie : redirige vers /login", async () => {
    vi.mocked(getSessionToken).mockResolvedValue(null);
    await expect(withAuthAction(vi.fn())).rejects.toEqual(
      new RedirectError("/login"),
    );
  });

  it("XanoError 401 : supprime le cookie puis redirige vers /login?expired=1", async () => {
    vi.mocked(getSessionToken).mockResolvedValue("t");
    await expect(
      withAuthAction(async () => {
        throw new XanoError(401, "expired");
      }),
    ).rejects.toEqual(new RedirectError("/login?expired=1"));
    expect(clearSessionToken).toHaveBeenCalledOnce();
  });

  it("toute autre erreur est relancée, cookie gardé", async () => {
    vi.mocked(getSessionToken).mockResolvedValue("t");
    const error = new XanoError(403, "x");
    await expect(
      withAuthAction(async () => {
        throw error;
      }),
    ).rejects.toBe(error);
    expect(clearSessionToken).not.toHaveBeenCalled();
  });
});
