import { notFound } from "next/navigation";
import Markdown from "react-markdown";
import { CompleteButton } from "@/components/complete-button";
import { ProgressBar } from "@/components/progress-bar";
import { withAuth } from "@/lib/auth";
import { XanoError, xano } from "@/lib/xano/client";

export default async function CoursePage({
  params,
}: PageProps<"/courses/[slug]">) {
  const { slug } = await params;

  // Formation inconnue (404) ou non suivie (403) : même page 404, on ne révèle rien.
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

  const modules = [...course.modules].sort((a, b) => a.position - b.position);

  return (
    <>
      <h1 className="text-2xl font-semibold text-zinc-900">{course.title}</h1>
      <p className="mt-1 mb-4 text-zinc-600">{course.description}</p>
      <ProgressBar value={course.progress} />
      {course.status === "completed" && (
        <p className="mt-3 font-medium text-emerald-700">
          Formation terminée 🎉
        </p>
      )}

      <ol className="mt-8 flex flex-col gap-6">
        {modules.map((module) => (
          <li
            key={module.id}
            className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <h2 className="mb-3 text-lg font-medium text-zinc-900">
              {module.position}. {module.title}
            </h2>
            <div className="mb-5 text-sm leading-6 text-zinc-700 [&_li]:ml-5 [&_ol]:list-decimal [&_p]:mb-3 [&_strong]:font-semibold [&_ul]:list-disc">
              <Markdown>{module.content}</Markdown>
            </div>
            <CompleteButton
              moduleId={module.id}
              slug={course.slug}
              completed={module.completed}
            />
          </li>
        ))}
      </ol>
    </>
  );
}
