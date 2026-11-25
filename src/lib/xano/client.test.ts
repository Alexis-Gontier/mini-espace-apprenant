import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { XanoError, xano } from "./client";

const BASE = "https://xano.test/api:app";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("xano client", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubEnv("XANO_BASE_URL", BASE);
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("login returns authToken on 200", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ authToken: "t" }));
    await expect(xano.login("a@x.com", "pw")).resolves.toBe("t");
    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE}/auth/login`);
  });

  it("login normalizes email", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ authToken: "t" }));
    await xano.login(" Alice@X.com ", "pw");
    const init = fetchMock.mock.calls[0][1];
    expect(JSON.parse(String(init?.body))).toEqual({
      email: "alice@x.com",
      password: "pw",
    });
  });

  it("sends bearer header", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        id: 1,
        email: "a@x.com",
        first_name: "A",
        last_name: "B",
      }),
    );
    await xano.me("t");
    const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
    expect(headers.get("Authorization")).toBe("Bearer t");
  });

  it("maps HTTP errors to XanoError", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: "nope" }, 401));
    const error = await xano.me("bad").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(XanoError);
    expect(error).toMatchObject({ status: 401 });
  });

  it("rejects invalid payload as 502", async () => {
    fetchMock.mockResolvedValue(jsonResponse([{ id: "x" }]));
    const error = await xano.myCourses("t").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(XanoError);
    expect(error).toMatchObject({
      status: 502,
      message: "Invalid Xano response",
    });
  });

  it("maps network failure to 503", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const error = await xano.me("t").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(XanoError);
    expect(error).toMatchObject({ status: 503 });
  });
});
