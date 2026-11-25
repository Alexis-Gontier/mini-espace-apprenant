"use server";

import { redirect } from "next/navigation";
import { captureAfterResponse } from "@/lib/analytics/after-response";
import { type FormState, formError } from "@/lib/form";
import { setSessionToken } from "@/lib/session";
import { xano } from "@/lib/xano/client";

const INVALID_CREDENTIALS = "Email ou mot de passe incorrect.";

export async function loginAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!email.trim() || !password) return { error: INVALID_CREDENTIALS };

  let token: string;
  try {
    token = await xano.login(email, password);
  } catch (error) {
    return formError(error, {
      400: INVALID_CREDENTIALS,
      401: INVALID_CREDENTIALS,
    });
  }

  await setSessionToken(token);
  captureAfterResponse(token, "login");
  redirect("/");
}
