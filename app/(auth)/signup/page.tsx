import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Create account · Tripify" };

export default function SignupPage() {
  return (
    <>
      <h1 className="text-xl font-semibold text-text">Create your account</h1>
      <Suspense>
        <AuthForm mode="signup" />
      </Suspense>
    </>
  );
}
