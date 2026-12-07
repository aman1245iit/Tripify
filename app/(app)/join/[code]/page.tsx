import { CalendarDays, LinkIcon } from "lucide-react";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { JoinButton } from "@/components/trips/join-button";
import { buttonPrimary, card } from "@/components/ui/styles";
import { formatDay } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { inviteCodeSchema } from "@/lib/validation/trip";

export const metadata: Metadata = { title: "Join trip · Tripify" };

type Preview = {
  trip_id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_member: boolean;
};

export default async function JoinPage({ params }: PageProps<"/join/[code]">) {
  const { code } = await params;
  await io(); // the Supabase client reads the clock
  let preview: Preview | undefined;
  if (inviteCodeSchema.safeParse(code).success) {
    const supabase = await createClient();
    // Returns only name and dates for an active code (docs/DECISIONS.md "Invite preview").
    const { data, error } = await supabase.rpc("preview_invitation", {
      p_code: code,
    });
    if (error) throw new Error("Could not load invitation");
    preview = (data as Preview[])[0];
  }

  if (!preview) {
    return (
      <EmptyState icon={LinkIcon} title="This invite link doesn't work">
        It may have been replaced by a new link. Ask the trip Admin to share the
        current one.
      </EmptyState>
    );
  }

  return (
    <div className={`${card} mx-auto max-w-md space-y-4 text-center`}>
      <p className="text-sm text-text-secondary">You&apos;ve been invited to</p>
      <h1 className="text-2xl font-bold text-text">{preview.name}</h1>
      <p className="inline-flex items-center gap-1.5 text-sm text-text-secondary tabular-nums">
        <CalendarDays className="size-4" aria-hidden="true" />
        {formatDay(preview.start_date)} – {formatDay(preview.end_date)}
      </p>
      {preview.is_member ? (
        <div className="space-y-3">
          <p className="text-sm text-text">
            You&apos;re already a member of this trip.
          </p>
          <Link href={`/trips/${preview.trip_id}`} className={buttonPrimary}>
            Open trip
          </Link>
        </div>
      ) : (
        <>
          <p className="text-sm text-text-secondary">
            You&apos;ll be included in expenses from the moment you join, not
            before.
          </p>
          <div className="flex justify-center">
            <JoinButton code={code} />
          </div>
        </>
      )}
    </div>
  );
}
