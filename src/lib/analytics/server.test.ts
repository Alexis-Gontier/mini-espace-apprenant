import { beforeEach, describe, expect, it, vi } from "vitest";

const { client, PostHog } = vi.hoisted(() => {
  const client = { capture: vi.fn(), shutdown: vi.fn() };
  const PostHog = vi.fn(function PostHog() {
    return client;
  });
  return { client, PostHog };
});
vi.mock("posthog-node", () => ({ PostHog }));

import { captureServer } from "./server";

describe("captureServer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it("sans POSTHOG_KEY : aucun client créé, l'appel se résout", async () => {
    vi.stubEnv("POSTHOG_KEY", "");
    await expect(captureServer("1", "login")).resolves.toBeUndefined();
    expect(PostHog).not.toHaveBeenCalled();
  });

  it("cas nominal : capture puis vide la file", async () => {
    vi.stubEnv("POSTHOG_KEY", "phc_test");
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_HOST", "https://eu.i.posthog.com");
    await captureServer("42", "module_completed", { module_id: 3 });
    expect(PostHog).toHaveBeenCalledWith("phc_test", {
      host: "https://eu.i.posthog.com",
      flushAt: 1,
      flushInterval: 0,
    });
    expect(client.capture).toHaveBeenCalledWith({
      distinctId: "42",
      event: "module_completed",
      properties: { module_id: 3 },
    });
    expect(client.shutdown).toHaveBeenCalledOnce();
  });

  it("si le client throw, captureServer se résout quand même", async () => {
    vi.stubEnv("POSTHOG_KEY", "phc_test");
    client.capture.mockImplementationOnce(() => {
      throw new Error("boom");
    });
    await expect(captureServer("1", "login")).resolves.toBeUndefined();
  });

  it("si shutdown rejette, captureServer se résout quand même", async () => {
    vi.stubEnv("POSTHOG_KEY", "phc_test");
    client.shutdown.mockRejectedValueOnce(new Error("réseau"));
    await expect(captureServer("1", "login")).resolves.toBeUndefined();
  });
});
