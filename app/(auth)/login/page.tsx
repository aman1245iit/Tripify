import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Log in · Tripify" };

export default function LoginPage() {
  return (
    <>
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-[0.2em] text-glow uppercase">
          Welcome back
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight">Log in</h1>
        <p className="text-sm text-ivory/75">
          Pick up where your group left off.
        </p>
      </header>
      <Suspense>
        <AuthForm
          mode="login"
          googleClientId={process.env.GOOGLE_CLIENT_ID}
        />
      </Suspense>
    </>
  );
}
