"use client";

import posthog from "posthog-js";
import { useEffect, useRef } from "react";

export function TrackCourseView({ slug }: { slug: string }) {
  // StrictMode monte deux fois en dev : on ne capture qu'une fois par slug.
  const trackedSlug = useRef<string | null>(null);

  useEffect(() => {
    if (!posthog.__loaded || trackedSlug.current === slug) return;
    trackedSlug.current = slug;
    posthog.capture("course_viewed", { slug });
  }, [slug]);

  return null;
}
