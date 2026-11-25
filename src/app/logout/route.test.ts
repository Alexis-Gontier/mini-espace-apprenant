import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const store = { delete: vi.fn() };
vi.mock("next/headers", () => ({ cookies: async () => store }));

import { GET } from "./route";

describe("GET /logout", () => {
  beforeEach(() => vi.clearAllMocks());

  it("supprime le cookie et redirige vers /login", async () => {
    const res = await GET(new NextRequest("http://localhost:3000/logout"));
    expect(store.delete).toHaveBeenCalledWith("ema_session");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
  });

  it("garde expired=1", async () => {
    const res = await GET(
      new NextRequest("http://localhost:3000/logout?expired=1"),
    );
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/login?expired=1",
    );
  });
});
