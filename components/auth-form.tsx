"use client";

import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { AuthError } from "@supabase/supabase-js";
import { safeNext } from "@/lib/safe-next";

// Loaded on submit, so prefetching /login from /welcome does not download Supabase (~69 KB).
const supabaseAuth = async () =>
  (await import("@/lib/supabase/client")).createClient().auth;

type Mode = "login" | "signup";

const input =
  "w-full rounded-md border border-border bg-surface px-3 py-2 text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const button =
  "w-full rounded-md px-4 py-2.5 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60";

function message(mode: Mode, err: AuthError | null | unknown): string {
  const status = (err as AuthError | null)?.status;
  if (status === 429)
    return "Too many attempts. Please wait a minute and try again.";
  if ((err as AuthError | null)?.code === "email_not_confirmed")
    return "Please confirm your email first. Check your inbox for the link.";
  if (mode === "login" && status === 400) return "Incorrect email or password.";
  if (
    err &&
    typeof (err as AuthError).message === "string" &&
    status &&
    status < 500
  ) {
    return (err as AuthError).message; // Supabase validation messages, e.g. weak password
  }
  return "Something went wrong. Please try again.";
}

export function AuthForm({ mode }: { mode: Mode }) {
  const params = useSearchParams();
  const callbackError = params.get("error");
  const next = safeNext(params.get("next"));
  const callback = () =>
    `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
  const [pending, setPending] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(
    callbackError
      ? "Sign-in failed or the link expired. Please try again."
      : null,
  );

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setPending(true);
    setError(null);
    try {
      const auth = await supabaseAuth();
      const { data, error } =
        mode === "login"
          ? await auth.signInWithPassword({ email, password })
          : await auth.signUp({
              email,
              password,
              options: { emailRedirectTo: callback() },
            });
      if (error) return setError(message(mode, error));
      if (!data.session) return setCheckEmail(true);
      // Full page load so no page cached while signed out is reused.
      window.location.assign(next);
    } catch (err) {
      setError(message(mode, err));
    } finally {
      setPending(false);
    }
  }

  async function onGoogle() {
    setPending(true);
    setError(null);
    try {
      const { error } = await (await supabaseAuth()).signInWithOAuth({
        provider: "google",
        options: { redirectTo: callback() },
      });
      if (error) throw error;
      // On success the browser navigates to Google; keep the pending state.
    } catch {
      setError("Google sign-in is unavailable right now. Please use email.");
      setPending(false);
    }
  }

  if (checkEmail) {
    return (
      <p role="status" className="text-text">
        Check your email for a confirmation link to finish creating your
        account.
      </p>
    );
  }

  const isLogin = mode === "login";
  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={onGoogle}
        disabled={pending}
        className={`${button} border border-border bg-surface text-text hover:bg-background`}
      >
        Continue with Google
      </button>

      <div className="flex items-center gap-3 text-sm text-text-secondary">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-sm font-medium text-text"
          >
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            aria-describedby={error ? "auth-error" : undefined}
            className={input}
          />
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="block text-sm font-medium text-text"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={isLogin ? "current-password" : "new-password"}
              required
              minLength={isLogin ? undefined : 10}
              maxLength={72}
              aria-describedby={error ? "auth-error" : undefined}
              className={`${input} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-controls="password"
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-text-secondary hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {showPassword ? (
                <EyeOff className="size-5" aria-hidden="true" />
              ) : (
                <Eye className="size-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {error && (
          <p
            id="auth-error"
            role="alert"
            className="text-sm font-medium text-danger"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className={`${button} bg-primary text-white hover:bg-primary-hover`}
        >
          {pending ? "Please wait…" : isLogin ? "Log in" : "Create account"}
        </button>
      </form>

      <p className="text-center text-sm text-text-secondary">
        {isLogin ? "New to Tripify? " : "Already have an account? "}
        <Link
          href={`${isLogin ? "/signup" : "/login"}${next === "/" ? "" : `?next=${encodeURIComponent(next)}`}`}
          className="font-semibold text-primary underline-offset-2 hover:underline dark:text-text"
        >
          {isLogin ? "Create an account" : "Log in"}
        </Link>
      </p>
    </div>
  );
}
