import { notFound } from "next/navigation";
import { EditTimesDialog } from "@/components/trips/edit-times-dialog";
import { InvitePanel } from "@/components/trips/invite-panel";
import { LeaveTripButton } from "@/components/trips/leave-trip-button";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { card } from "@/components/ui/styles";
import { createClient } from "@/lib/supabase/server";
import { getTripAccess, listMemberPeriods } from "@/server/trips";

export default async function MembersPage({
  params,
}: PageProps<"/trips/[tripId]/members">) {
  const { tripId } = await params;
  const access = await getTripAccess(tripId);
  if (!access) notFound();
  const { trip, userId, isAdmin, canChange } = access;
  const canManage = isAdmin && canChange;
  const periods = await listMemberPeriods(trip.id);

  let inviteCode: string | null = null;
  if (canManage) {
    // RLS lets only active Admins read invitations.
    const supabase = await createClient();
    const { data } = await supabase
      .from("invitations")
      .select("code")
      .eq("trip_id", trip.id)
      .is("revoked_at", null)
      .maybeSingle();
    inviteCode = data?.code ?? null;
  }

  return (
    <div className="space-y-6">
      {canManage && (
        <section className={card} aria-labelledby="invite-heading">
          <h2 id="invite-heading" className="text-lg font-semibold text-text">
            Invite people
          </h2>
          <p className="mt-1 mb-4 text-sm text-text-secondary">
            Anyone with the link or code can join after logging in. They&apos;re
            only included in expenses from the time they join.
          </p>
          <InvitePanel tripId={trip.id} initialCode={inviteCode} />
        </section>
      )}

      <section className={card} aria-labelledby="members-heading">
        <h2 id="members-heading" className="text-lg font-semibold text-text">
          Members
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          Each row is one stay on the trip. Someone who left and rejoined has
          two rows.
        </p>
        <ul className="mt-4 divide-y divide-border">
          {periods.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-medium text-text">
                  {p.display_name}
                  {p.user_id === userId && (
                    <span className="text-sm text-text-secondary">(you)</span>
                  )}
                  <span className="rounded-full border border-border px-2 py-0.5 text-xs font-medium text-text-secondary">
                    {p.role === "admin" ? "Admin" : "Member"}
                  </span>
                  {p.left_at && (
                    <span className="rounded-full bg-background px-2 py-0.5 text-xs font-medium text-text-secondary">
                      Left
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-sm text-text-secondary">
                  Joined <LocalDateTime iso={p.joined_at} />
                  {p.left_at ? (
                    <>
                      {" · "}Left <LocalDateTime iso={p.left_at} />
                    </>
                  ) : (
                    " · Current"
                  )}
                </p>
              </div>
              {canManage && (
                <EditTimesDialog
                  membershipId={p.id}
                  name={p.display_name}
                  joinedAt={p.joined_at}
                  leftAt={p.left_at}
                />
              )}
            </li>
          ))}
        </ul>
      </section>

      {canChange && (
        <section className={card} aria-labelledby="leave-heading">
          <h2 id="leave-heading" className="text-lg font-semibold text-text">
            Leave this trip
          </h2>
          <p className="mt-1 mb-4 text-sm text-text-secondary">
            {isAdmin
              ? "If you're the only Admin, you can't leave until another Admin exists."
              : "You can rejoin later with an invite link."}
          </p>
          <LeaveTripButton tripId={trip.id} tripName={trip.name} />
        </section>
      )}
    </div>
  );
}
