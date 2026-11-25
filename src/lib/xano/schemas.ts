import { z } from "zod";

export const AuthTokenSchema = z.object({ authToken: z.string().min(1) });

export const MeSchema = z.object({
  id: z.number(),
  email: z.string(),
  first_name: z.string(),
  last_name: z.string(),
});
export type Me = z.infer<typeof MeSchema>;

export const CourseSummarySchema = z.object({
  id: z.number(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  progress: z.number().min(0).max(100),
  status: z.enum(["active", "completed"]),
});
export type CourseSummary = z.infer<typeof CourseSummarySchema>;

const ModuleSchema = z.object({
  id: z.number(),
  position: z.number(),
  title: z.string(),
  content: z.string(),
  completed: z.boolean(),
});

export const CourseDetailSchema = CourseSummarySchema.extend({
  modules: z.array(ModuleSchema),
});
export type CourseDetail = z.infer<typeof CourseDetailSchema>;

export const CompleteResultSchema = z.object({
  progress: z.number(),
  course_completed: z.boolean(),
  // false si le module était déjà terminé (double clic, second onglet).
  created: z.boolean(),
});
export type CompleteResult = z.infer<typeof CompleteResultSchema>;
