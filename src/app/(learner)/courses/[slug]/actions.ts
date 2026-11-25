"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { withAuthAction } from "@/lib/auth";
import { xano } from "@/lib/xano/client";
import type { CompleteResult } from "@/lib/xano/schemas";

// Une Server Action est un endpoint public : on valide ses arguments.
const InputSchema = z.object({
  moduleId: z.number().int().positive(),
  slug: z.string().regex(/^[a-z0-9-]+$/),
});

export async function completeModuleAction(
  moduleId: number,
  slug: string,
): Promise<CompleteResult> {
  const input = InputSchema.parse({ moduleId, slug });

  const result = await withAuthAction((token) =>
    xano.completeModule(token, input.moduleId),
  );

  revalidatePath("/");
  revalidatePath(`/courses/${input.slug}`);
  return result;
}
