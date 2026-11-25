// Tests de contrat : vérifient que le vrai Xano respecte ce qu'attend le client.
// Prérequis : Xano configuré (xano/README.md) et .env.local rempli.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { XanoError, xano } from "./client";

// Le plan Free de Xano limite le débit (429 au-delà d'environ 10 requêtes / 20 s).
// On espace donc chaque requête, celles du client comme celles du test.
const MIN_INTERVAL_MS = 2_100;
const realFetch = globalThis.fetch;
let nextSlot = 0;
vi.stubGlobal("fetch", async (...args: Parameters<typeof fetch>) => {
  const wait = nextSlot - Date.now();
  nextSlot = Math.max(Date.now(), nextSlot) + MIN_INTERVAL_MS;
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  return realFetch(...args);
});

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} manquant dans .env.local`);
  return value;
}

const email = requireEnv("E2E_EMAIL");
const password = requireEnv("E2E_PASSWORD");
const internalBase = requireEnv("XANO_INTERNAL_BASE_URL").replace(/\/$/, "");
const internalKey = requireEnv("INTERNAL_KEY");

function resetTestUser(key: string | null = internalKey) {
  return fetch(`${internalBase}/test/reset`, {
    method: "POST",
    headers: key ? { "X-Internal-Key": key } : {},
  });
}

async function statusOf(promise: Promise<unknown>): Promise<number> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(XanoError);
  return (error as XanoError).status;
}

describe("contrat Xano", () => {
  let token: string;

  beforeAll(async () => {
    const res = await resetTestUser();
    expect(res.status).toBe(200);
    token = await xano.login(email, password);
  });

  afterAll(async () => {
    await resetTestUser();
  });

  it("login renvoie un token", () => {
    expect(token.length).toBeGreaterThan(0);
  });

  it("login accepte un email avec espaces et majuscules", async () => {
    const t = await xano.login(`  ${email.toUpperCase()} `, password);
    expect(t.length).toBeGreaterThan(0);
  });

  it("login avec un mauvais mot de passe → 401", async () => {
    expect(await statusOf(xano.login(email, "mauvais-mot-de-passe"))).toBe(401);
  });

  it("me renvoie le user de test", async () => {
    const me = await xano.me(token);
    expect(me.email).toBe(email);
  });

  it("me avec un token invalide → 401", async () => {
    expect(await statusOf(xano.me("bad"))).toBe(401);
  });

  it("myCourses contient automatiser-avec-make à 0 %", async () => {
    const courses = await xano.myCourses(token);
    const course = courses.find((c) => c.slug === "automatiser-avec-make");
    expect(course).toMatchObject({ progress: 0, status: "active" });
  });

  it("formation non suivie → 403", async () => {
    expect(await statusOf(xano.course(token, "ia-generative-au-travail"))).toBe(
      403,
    );
  });

  it("formation inexistante → 404", async () => {
    expect(await statusOf(xano.course(token, "inexistant"))).toBe(404);
  });

  it("terminer deux fois le même module est idempotent (20 %)", async () => {
    const course = await xano.course(token, "automatiser-avec-make");
    expect(course.modules.map((m) => m.position)).toEqual([1, 2, 3, 4, 5]);
    const first = course.modules[0];

    expect(await xano.completeModule(token, first.id)).toEqual({
      progress: 20,
      course_completed: false,
    });
    expect(await xano.completeModule(token, first.id)).toEqual({
      progress: 20,
      course_completed: false,
    });

    const after = await xano.course(token, "automatiser-avec-make");
    expect(after.progress).toBe(20);
    expect(after.modules[0].completed).toBe(true);
  });

  it("activate avec un token inconnu → 400", async () => {
    expect(
      await statusOf(xano.activate("token-inconnu", "un-mot-de-passe")),
    ).toBe(400);
  });

  it("API interne sans clé → 401", async () => {
    expect((await resetTestUser(null)).status).toBe(401);
  });
});
