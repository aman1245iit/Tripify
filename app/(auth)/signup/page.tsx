import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Create account · Tripify" };

export default function SignupPage() {
  return (
    <>
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-[0.2em] text-glow uppercase">
          Group travel, without the spreadsheet
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Create your account
        </h1>
        <p className="text-sm text-ivory/75">
          Plan the journey. Share the cost.
        </p>
      </header>
      <Suspense>
        <AuthForm
          mode="signup"
          googleClientId={process.env.GOOGLE_CLIENT_ID}
        />
      </Suspense>
    </>
  );
}
