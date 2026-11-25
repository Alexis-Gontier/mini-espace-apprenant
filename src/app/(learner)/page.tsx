import Link from "next/link";
import { ProgressBar } from "@/components/progress-bar";
import { withAuth } from "@/lib/auth";
import { xano } from "@/lib/xano/client";

export default async function DashboardPage() {
  const courses = await withAuth((token) => xano.myCourses(token));

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold text-zinc-900">
        Mes formations
      </h1>
      {courses.length === 0 ? (
        <p className="text-zinc-600">Aucune formation pour le moment.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {courses.map((course) => (
            <li key={course.id}>
              <Link
                href={`/courses/${course.slug}`}
                className="block rounded-xl border border-zinc-200 bg-white p-5 shadow-sm transition-colors hover:border-zinc-400"
              >
                <h2 className="text-lg font-medium text-zinc-900">
                  {course.title}
                </h2>
                <p className="mt-1 mb-4 text-sm text-zinc-600">
                  {course.description}
                </p>
                <ProgressBar value={course.progress} />
                {course.status === "completed" && (
                  <p className="mt-3 text-sm font-medium text-emerald-700">
                    Formation terminée 🎉
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
