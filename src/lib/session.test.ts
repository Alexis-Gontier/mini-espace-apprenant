import { beforeEach, describe, expect, it, vi } from "vitest";

const store = { get: vi.fn(), set: vi.fn(), delete: vi.fn() };
vi.mock("next/headers", () => ({ cookies: async () => store }));

import {
  clearSessionToken,
  getSessionToken,
  SESSION_COOKIE,
  setSessionToken,
} from "./session";

describe("session", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it("lit le token dans le cookie ema_session", async () => {
    store.get.mockReturnValue({ value: "t" });
    expect(await getSessionToken()).toBe("t");
    expect(store.get).toHaveBeenCalledWith(SESSION_COOKIE);
    expect(SESSION_COOKIE).toBe("ema_session");
  });

  it("renvoie null sans cookie", async () => {
    store.get.mockReturnValue(undefined);
    expect(await getSessionToken()).toBeNull();
  });

  it("pose un cookie httpOnly, lax, 7 jours, non secure hors prod", async () => {
    vi.stubEnv("NODE_ENV", "development");
    await setSessionToken("t");
    expect(store.set).toHaveBeenCalledWith("ema_session", "t", {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
      maxAge: 604800,
    });
  });

  it("pose un cookie secure en prod", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await setSessionToken("t");
    expect(store.set.mock.calls[0][2]).toMatchObject({ secure: true });
  });

  it("clearSessionToken supprime le cookie", async () => {
    await clearSessionToken();
    expect(store.delete).toHaveBeenCalledWith("ema_session");
  });
});
