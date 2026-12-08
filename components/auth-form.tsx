"use client";

import { ArrowRight, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { AuthError } from "@supabase/supabase-js";
import { safeNext } from "@/lib/safe-next";
import { GoogleSignIn } from "./google-sign-in";

// Loaded on submit, so prefetching /login from /welcome does not download Supabase (~69 KB).
const supabaseAuth = async () =>
  (await import("@/lib/supabase/client")).createClient().auth;

type Mode = "login" | "signup";

const input =
  "w-full rounded-md border border-ivory/20 bg-ivory/5 px-3 py-2.5 text-ivory transition-colors hover:border-ivory/35 focus-visible:border-glow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glow";
const button =
  "inline-flex w-full items-center justify-center gap-2 rounded-md px-4 py-3 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glow disabled:cursor-not-allowed disabled:opacity-60";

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

export function AuthForm({
  mode,
  googleClientId,
}: {
  mode: Mode;
  googleClientId?: string;
}) {
  const params = useSearchParams();
  const callbackError = params.get("error");
  const next = safeNext(params.get("next"));
  const callback = () =>
    `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
  const [pending, setPending] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(
    callbackError === "demo"
      ? "Guest access is busy right now. Please try again in a few minutes, or sign up."
      : callbackError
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
      const { data, error } = await (
        await supabaseAuth()
      ).signInWithOAuth({
        provider: "google",
        options: { redirectTo: callback(), skipBrowserRedirect: true },
      });
      if (error) throw error;
      // A disabled or misconfigured provider answers 400 JSON instead of redirecting to Google; don't strand the user on it.
      const probe = await fetch(data.url, { redirect: "manual" });
      if (probe.type !== "opaqueredirect")
        throw new Error(String(probe.status));
      window.location.assign(data.url);
      // The browser navigates to Google; keep the pending state.
    } catch {
      setError("Google sign-in is unavailable right now. Please use email.");
      setPending(false);
    }
  }

  async function onGoogleToken(token: string, nonce: string) {
    setPending(true);
    setError(null);
    try {
      const { error } = await (
        await supabaseAuth()
      ).signInWithIdToken({ provider: "google", token, nonce });
      if (error) throw error;
      window.location.assign(next);
    } catch {
      setError("Google sign-in failed. Please try again or use email.");
      setPending(false);
    }
  }

  if (checkEmail) {
    return (
      <p role="status" className="text-ivory/90">
        Check your email for a confirmation link to finish creating your
        account.
      </p>
    );
  }

  const isLogin = mode === "login";
  return (
    <div className="space-y-5">
      {next.startsWith("/join/") && (
        // Invite links: a judge or friend can join without making an account (DECISIONS "Join as guest").
        <form action="/auth/demo" method="post" className="space-y-2">
          <input type="hidden" name="next" value={next} />
          <button
            type="submit"
            className={`${button} bg-ivory text-night hover:bg-white`}
          >
            Join as a guest, no account needed
          </button>
          <p className="text-center text-xs text-ivory/70">
            Or sign in below to keep the trip in your own account.
          </p>
        </form>
      )}
      <GoogleSignIn
        clientId={googleClientId}
        label={isLogin ? "signin_with" : "signup_with"}
        onToken={onGoogleToken}
        fallback={
          <button
            type="button"
            onClick={onGoogle}
            disabled={pending}
            className={`${button} border border-ivory/40 text-ivory hover:bg-ivory/10`}
          >
            Continue with Google
          </button>
        }
      />

      <div className="flex items-center gap-3 text-sm text-ivory/70">
        <span className="h-px flex-1 bg-ivory/15" />
        or
        <span className="h-px flex-1 bg-ivory/15" />
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-sm font-medium text-ivory/90"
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
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "auth-error" : undefined}
            className={input}
          />
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="block text-sm font-medium text-ivory/90"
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
              aria-invalid={error ? true : undefined}
              aria-describedby={
                [isLogin ? "" : "password-hint", error ? "auth-error" : ""]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
              className={`${input} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-controls="password"
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-ivory/70 hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glow"
            >
              {showPassword ? (
                <EyeOff className="size-5" aria-hidden="true" />
              ) : (
                <Eye className="size-5" aria-hidden="true" />
              )}
            </button>
          </div>
          {!isLogin && (
            <p id="password-hint" className="text-xs text-ivory/75">
              At least 10 characters.
            </p>
          )}
        </div>

        {error && (
          <p
            id="auth-error"
            role="alert"
            className="rounded-md border border-danger/60 bg-danger/15 px-3 py-2 text-sm font-medium text-ivory"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className={`${button} bg-ivory text-night hover:bg-white`}
        >
          {pending ? "Please wait…" : isLogin ? "Log in" : "Create account"}
          {!pending && <ArrowRight aria-hidden className="size-4" />}
        </button>
      </form>

      <p className="text-center text-sm text-ivory/75">
        {isLogin ? "New to Tripify? " : "Already have an account? "}
        <Link
          href={`${isLogin ? "/signup" : "/login"}${next === "/" ? "" : `?next=${encodeURIComponent(next)}`}`}
          className="rounded font-semibold text-glow underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glow"
        >
          {isLogin ? "Create an account" : "Log in"}
        </Link>
      </p>
    </div>
  );
}
