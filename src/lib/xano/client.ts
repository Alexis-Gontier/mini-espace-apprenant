import "server-only";
import { z } from "zod";
import {
  AuthTokenSchema,
  type CompleteResult,
  CompleteResultSchema,
  type CourseDetail,
  CourseDetailSchema,
  type CourseSummary,
  CourseSummarySchema,
  type Me,
  MeSchema,
} from "./schemas";

export class XanoError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "XanoError";
  }
}

const REQUEST_TIMEOUT_MS = 10_000;

type RequestOptions = {
  method?: "GET" | "POST";
  body?: unknown;
  authToken?: string;
};

function baseUrl(): string {
  const url = process.env.XANO_BASE_URL;
  if (!url) throw new XanoError(500, "XANO_BASE_URL is not set");
  return url.replace(/\/$/, "");
}

async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  { method = "GET", body, authToken }: RequestOptions = {},
): Promise<T> {
  const headers = new Headers({ Accept: "application/json" });
  if (body !== undefined) headers.set("Content-Type", "application/json");
  if (authToken) headers.set("Authorization", `Bearer ${authToken}`);

  // Hors du try : une config manquante doit rester une 500, pas une 503.
  const url = `${baseUrl()}${path}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new XanoError(503, "Xano unreachable");
  }

  if (!response.ok) {
    throw new XanoError(response.status, `Xano error ${response.status}`);
  }

  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new XanoError(502, "Invalid Xano response");
  return parsed.data;
}

const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const xano = {
  async login(email: string, password: string): Promise<string> {
    const { authToken } = await request("/auth/login", AuthTokenSchema, {
      method: "POST",
      body: { email: normalizeEmail(email), password },
    });
    return authToken;
  },

  async activate(token: string, password: string): Promise<string> {
    const { authToken } = await request("/auth/activate", AuthTokenSchema, {
      method: "POST",
      body: { token, password },
    });
    return authToken;
  },

  me(authToken: string): Promise<Me> {
    return request("/auth/me", MeSchema, { authToken });
  },

  myCourses(authToken: string): Promise<CourseSummary[]> {
    return request("/me/courses", z.array(CourseSummarySchema), { authToken });
  },

  course(authToken: string, slug: string): Promise<CourseDetail> {
    return request(`/courses/${encodeURIComponent(slug)}`, CourseDetailSchema, {
      authToken,
    });
  },

  completeModule(authToken: string, moduleId: number): Promise<CompleteResult> {
    return request(`/modules/${moduleId}/complete`, CompleteResultSchema, {
      method: "POST",
      authToken,
    });
  },
};
