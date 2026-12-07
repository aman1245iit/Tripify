import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { ProfileForm } from "@/components/settings/profile-form";
import {
  DayCycleChoice,
  ThemeChoice,
} from "@/components/settings/theme-choice";
import { WorldChoice } from "@/components/settings/world-choice";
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
      <h1 className="text-h3 font-bold text-text">Settings</h1>
      <Section title="Appearance">
        <div className="space-y-8">
          <WorldChoice />
          <DayCycleChoice />
          <ThemeChoice />
        </div>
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
