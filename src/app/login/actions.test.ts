import { beforeEach, describe, expect, it, vi } from "vitest";
import { RedirectError } from "@/test/navigation-mock";

vi.mock("next/navigation", () => import("@/test/navigation-mock"));
vi.mock("@/lib/analytics/after-response", () => ({
  captureAfterResponse: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ setSessionToken: vi.fn() }));
vi.mock("@/lib/xano/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/xano/client")>()),
  xano: { login: vi.fn() },
}));

import { captureAfterResponse } from "@/lib/analytics/after-response";
import { setSessionToken } from "@/lib/session";
import { XanoError, xano } from "@/lib/xano/client";
import { loginAction } from "./actions";

function form(email: string, password: string) {
  const data = new FormData();
  data.set("email", email);
  data.set("password", password);
  return data;
}

const initial = { error: null };

describe("loginAction", () => {
  beforeEach(() => vi.clearAllMocks());

  it("succès : pose le cookie puis redirige vers /", async () => {
    vi.mocked(xano.login).mockResolvedValue("t");
    await expect(
      loginAction(initial, form("test@example.com", "secret123")),
    ).rejects.toEqual(new RedirectError("/"));
    expect(xano.login).toHaveBeenCalledWith("test@example.com", "secret123");
    expect(setSessionToken).toHaveBeenCalledWith("t");
    expect(captureAfterResponse).toHaveBeenCalledWith("t", "login");
  });

  it.each([
    401, 400,
  ])("XanoError %i : identifiants incorrects", async (status) => {
    vi.mocked(xano.login).mockRejectedValue(new XanoError(status, "x"));
    expect(await loginAction(initial, form("a@b.fr", "secret123"))).toEqual({
      error: "Email ou mot de passe incorrect.",
    });
    expect(setSessionToken).not.toHaveBeenCalled();
    expect(captureAfterResponse).not.toHaveBeenCalled();
  });

  it.each([
    503, 500, 429,
  ])("XanoError %i : service indisponible", async (status) => {
    vi.mocked(xano.login).mockRejectedValue(new XanoError(status, "x"));
    expect(await loginAction(initial, form("a@b.fr", "secret123"))).toEqual({
      error: "Service indisponible, réessayez dans un instant.",
    });
  });

  it("champs vides : identifiants incorrects sans appel à Xano", async () => {
    expect(await loginAction(initial, form("", ""))).toEqual({
      error: "Email ou mot de passe incorrect.",
    });
    expect(xano.login).not.toHaveBeenCalled();
  });
});
