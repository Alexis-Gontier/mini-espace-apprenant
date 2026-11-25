import { beforeEach, describe, expect, it, vi } from "vitest";
import { RedirectError } from "@/test/navigation-mock";

vi.mock("next/navigation", () => import("@/test/navigation-mock"));
vi.mock("@/lib/analytics/after-response", () => ({
  captureAfterResponse: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ setSessionToken: vi.fn() }));
vi.mock("@/lib/xano/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/xano/client")>()),
  xano: { activate: vi.fn() },
}));

import { captureAfterResponse } from "@/lib/analytics/after-response";
import { setSessionToken } from "@/lib/session";
import { XanoError, xano } from "@/lib/xano/client";
import { activateAction } from "./actions";

const INVALID_LINK =
  "Ce lien d'activation est invalide ou a expiré. Contactez l'équipe pédagogique.";

function form(password: string, confirm = password, token = "tok") {
  const data = new FormData();
  data.set("token", token);
  data.set("password", password);
  data.set("confirm", confirm);
  return data;
}

const initial = { error: null };

describe("activateAction", () => {
  beforeEach(() => vi.clearAllMocks());

  it("mot de passe de 7 caractères : refusé sans appel à Xano", async () => {
    expect(await activateAction(initial, form("1234567"))).toEqual({
      error: "Le mot de passe doit contenir au moins 8 caractères.",
    });
    expect(xano.activate).not.toHaveBeenCalled();
  });

  it("confirmation différente : refusée sans appel à Xano", async () => {
    expect(await activateAction(initial, form("12345678", "12345679"))).toEqual(
      { error: "Les mots de passe ne correspondent pas." },
    );
    expect(xano.activate).not.toHaveBeenCalled();
  });

  it("XanoError 400 : lien invalide", async () => {
    vi.mocked(xano.activate).mockRejectedValue(new XanoError(400, "x"));
    expect(await activateAction(initial, form("12345678"))).toEqual({
      error: INVALID_LINK,
    });
    expect(setSessionToken).not.toHaveBeenCalled();
    expect(captureAfterResponse).not.toHaveBeenCalled();
  });

  it("token absent : lien invalide sans appel à Xano", async () => {
    expect(
      await activateAction(initial, form("12345678", "12345678", "")),
    ).toEqual({ error: INVALID_LINK });
    expect(xano.activate).not.toHaveBeenCalled();
  });

  it.each([503, 429])("XanoError %i : service indisponible", async (status) => {
    vi.mocked(xano.activate).mockRejectedValue(new XanoError(status, "x"));
    expect(await activateAction(initial, form("12345678"))).toEqual({
      error: "Service indisponible, réessayez dans un instant.",
    });
  });

  it("succès : active, pose le cookie puis redirige vers /", async () => {
    vi.mocked(xano.activate).mockResolvedValue("t");
    await expect(activateAction(initial, form("12345678"))).rejects.toEqual(
      new RedirectError("/"),
    );
    expect(xano.activate).toHaveBeenCalledWith("tok", "12345678");
    expect(setSessionToken).toHaveBeenCalledWith("t");
    expect(captureAfterResponse).toHaveBeenCalledWith("t", "login");
  });
});
