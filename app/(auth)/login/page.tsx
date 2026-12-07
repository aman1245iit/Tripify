import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Log in · Tripify" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-xl font-semibold text-text">Log in</h1>
      <Suspense>
        <AuthForm mode="login" />
      </Suspense>
    </>
  );
}
