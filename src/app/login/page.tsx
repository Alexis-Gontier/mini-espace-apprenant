import { AuthCard } from "@/components/auth-card";
import { ResetAnalytics } from "@/components/reset-analytics";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { expired } = await searchParams;

  return (
    <AuthCard title="Connexion">
      <ResetAnalytics />
      {expired === "1" && (
        <p className="mb-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Votre session a expiré, reconnectez-vous.
        </p>
      )}
      <LoginForm />
    </AuthCard>
  );
}
