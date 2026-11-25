"use server";

import { redirect } from "next/navigation";
import { captureAfterResponse } from "@/lib/analytics/after-response";
import { type FormState, formError } from "@/lib/form";
import { setSessionToken } from "@/lib/session";
import { xano } from "@/lib/xano/client";
import { INVALID_LINK } from "./messages";

const MIN_PASSWORD_LENGTH = 8;

export async function activateAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: "Le mot de passe doit contenir au moins 8 caractères." };
  }
  if (password !== confirm) {
    return { error: "Les mots de passe ne correspondent pas." };
  }
  if (!token) return { error: INVALID_LINK };

  let authToken: string;
  try {
    authToken = await xano.activate(token, password);
  } catch (error) {
    return formError(error, { 400: INVALID_LINK });
  }

  await setSessionToken(authToken);
  captureAfterResponse(authToken, "login");
  redirect("/");
}
