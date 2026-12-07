import { io } from "next/cache";
import { Suspense } from "react";
import { SignOutButton } from "@/components/sign-out-button";
import { createClient } from "@/lib/supabase/server";

// Placeholder until the app shell (Phase 3). proxy.ts guarantees a signed-in user here.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8">
      <h1 className="text-3xl font-bold text-primary dark:text-text">
        Trip<span className="text-accent">ify</span>
      </h1>
      <Suspense fallback={<p className="text-text-secondary">Loading…</p>}>
        <Account />
      </Suspense>
    </main>
  );
}

async function Account() {
  await io(); // getClaims reads the clock to check token expiry; render per request, never prerender.
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims.email;
  return (
    <>
      <p className="text-text-secondary">
        Signed in{typeof email === "string" ? ` as ${email}` : ""}
      </p>
      <SignOutButton />
    </>
  );
}
