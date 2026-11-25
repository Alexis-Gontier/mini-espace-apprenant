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

  it("reports missing XANO_BASE_URL as 500, not 503", async () => {
    vi.stubEnv("XANO_BASE_URL", "");
    const error = await xano.me("t").catch((e: unknown) => e);
    expect(error).toMatchObject({
      status: 500,
      message: "XANO_BASE_URL is not set",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sets a request timeout", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        id: 1,
        email: "a@x.com",
        first_name: "A",
        last_name: "B",
      }),
    );
    await xano.me("t");
    expect(fetchMock.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it("activate posts token and password, returns authToken", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ authToken: "t2" }));
    await expect(xano.activate("tok", "pw")).resolves.toBe("t2");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/auth/activate`);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
      token: "tok",
      password: "pw",
    });
  });

  it("course gets the encoded slug", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        id: 1,
        slug: "a b",
        title: "T",
        description: "D",
        progress: 0,
        status: "active",
        modules: [],
      }),
    );
    await xano.course("t", "a b");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/courses/a%20b`);
    expect(init?.method).toBe("GET");
  });

  it("completeModule posts to the module route", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ progress: 20, course_completed: false, created: true }),
    );
    await expect(xano.completeModule("t", 3)).resolves.toEqual({
      progress: 20,
      course_completed: false,
      created: true,
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/modules/3/complete`);
    expect(init?.method).toBe("POST");
  });

  it("maps network failure to 503", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const error = await xano.me("t").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(XanoError);
    expect(error).toMatchObject({ status: 503 });
  });
});
