import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("./server", () => ({ captureServer: vi.fn() }));
vi.mock("@/lib/xano/client", () => ({ xano: { me: vi.fn() } }));

import { after } from "next/server";
import { xano } from "@/lib/xano/client";
import { captureAfterResponse } from "./after-response";
import { captureServer } from "./server";

async function runScheduled() {
  const callback = vi.mocked(after).mock.calls[0][0] as () => Promise<void>;
  await callback();
}

describe("captureAfterResponse", () => {
  beforeEach(() => vi.clearAllMocks());

  it("programme la capture après la réponse, avec l'id Xano", async () => {
    vi.mocked(xano.me).mockResolvedValue({
      id: 42,
      email: "a@b.fr",
      first_name: "A",
      last_name: "B",
    });
    captureAfterResponse("t", "login");
    expect(captureServer).not.toHaveBeenCalled();

    await runScheduled();
    expect(xano.me).toHaveBeenCalledWith("t");
    expect(captureServer).toHaveBeenCalledWith("42", "login", {});
  });

  it("si xano.me échoue : rien n'est capturé, aucune erreur", async () => {
    vi.mocked(xano.me).mockRejectedValue(new Error("429"));
    captureAfterResponse("t", "module_completed", { module_id: 3 });
    await expect(runScheduled()).resolves.toBeUndefined();
    expect(captureServer).not.toHaveBeenCalled();
  });
});
