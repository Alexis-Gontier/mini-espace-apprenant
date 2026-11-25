import "server-only";
import { notFound } from "next/navigation";
import { withAuth } from "@/lib/auth";
import { XanoError, xano } from "@/lib/xano/client";
import type { CourseDetail } from "@/lib/xano/schemas";

// Formation inconnue (404) ou non suivie (403) : même page 404, on ne révèle rien.
export async function getCourseOrNotFound(slug: string): Promise<CourseDetail> {
  const course = await withAuth((token) => xano.course(token, slug)).catch(
    (error: unknown) => {
      if (
        error instanceof XanoError &&
        (error.status === 403 || error.status === 404)
      ) {
        notFound();
      }
      throw error;
    },
  );

  return {
    ...course,
    modules: [...course.modules].sort((a, b) => a.position - b.position),
  };
}
