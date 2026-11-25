import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { config, proxy } from "./proxy";

function request(path: string, cookie?: string) {
  const req = new NextRequest(`http://localhost:3000${path}`);
  if (cookie) req.cookies.set("ema_session", cookie);
  return req;
}

describe("proxy", () => {
  it("redirige / vers /login sans cookie (307)", () => {
    const res = proxy(request("/"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
  });

  it("laisse passer / avec le cookie ema_session", () => {
    const res = proxy(request("/", "token"));
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("laisse passer /login sans cookie", () => {
    const res = proxy(request("/login"));
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("protège /courses/x sans cookie", () => {
    expect(proxy(request("/courses/x")).status).toBe(307);
  });
});

describe("proxy config.matcher", () => {
  const matches = (url: string) =>
    unstable_doesMiddlewareMatch({ config, url });

  it.each([
    "/",
    "/courses/automatiser-avec-make",
    "/loginx",
    "/courses/x.png",
  ])("s'applique à %s", (url) => {
    expect(matches(url)).toBe(true);
  });

  it.each([
    "/login",
    "/activate",
    "/logout",
    "/_next/static/chunk.js",
    "/_next/image",
    "/favicon.ico",
    "/next.svg",
  ])("ignore %s", (url) => {
    expect(matches(url)).toBe(false);
  });
});
