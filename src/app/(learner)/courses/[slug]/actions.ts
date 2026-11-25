"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { captureAfterResponse } from "@/lib/analytics/after-response";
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

  const result = await withAuthAction(async (token) => {
    const completion = await xano.completeModule(token, input.moduleId);
    // Un seul event par completion réelle, comme le webhook Make côté Xano.
    if (completion.created) {
      captureAfterResponse(token, "module_completed", {
        module_id: input.moduleId,
        slug: input.slug,
        progress: completion.progress,
        course_completed: completion.course_completed,
      });
    }
    return completion;
  });

  revalidatePath("/");
  revalidatePath(`/courses/${input.slug}`);
  return result;
}
