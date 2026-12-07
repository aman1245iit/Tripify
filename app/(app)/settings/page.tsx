import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { ProfileForm } from "@/components/settings/profile-form";
import { ThemeChoice } from "@/components/settings/theme-choice";
import { SignOutButton } from "@/components/sign-out-button";
import { getProfile } from "@/server/profile";
import Loading from "../loading";

export const metadata: Metadata = { title: "Settings · Tripify" };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="mb-4 text-lg font-semibold text-text">{title}</h2>
      {children}
    </section>
  );
}

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text sm:text-3xl">Settings</h1>
      <Section title="Appearance">
        <ThemeChoice />
      </Section>
      <Suspense fallback={<Loading />}>
        <AccountSections />
      </Suspense>
    </div>
  );
}

async function AccountSections() {
  const profile = await getProfile();
  if (!profile) return null; // proxy.ts already redirects signed-out users
  return (
    <>
      <Section title="Profile">
        <ProfileForm displayName={profile.displayName} />
      </Section>
      <Section title="Account">
        <p className="mb-4 text-sm text-text-secondary">
          Signed in as{" "}
          <span className="font-medium text-text">{profile.email ?? "—"}</span>
        </p>
        <SignOutButton />
      </Section>
    </>
  );
}
