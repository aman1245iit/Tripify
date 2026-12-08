import { inputClass, labelClass } from "@/components/ui/styles";

/** "Paid by": people not on the trip at the expense time are disabled unless they may be included. */
export function PayerField({
  members,
  userId,
  isAdmin,
  value,
  onChange,
  eligible,
  canInclude,
}: {
  members: { id: string; name: string }[];
  userId: string;
  isAdmin: boolean;
  value: string;
  onChange: (id: string) => void;
  eligible: (id: string) => boolean;
  canInclude: (id: string) => boolean;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor="payer" className={labelClass}>
        Paid by
      </label>
      <select
        id="payer"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass} sm:max-w-sm`}
      >
        {members.map((m) => (
          <option
            key={m.id}
            value={m.id}
            disabled={!canInclude(m.id) && m.id !== value}
          >
            {m.name}
            {m.id === userId ? " (you)" : ""}
            {eligible(m.id) ? "" : " — not on the trip then"}
          </option>
        ))}
      </select>
      {!eligible(value) && (
        <p className="text-sm text-text-secondary">
          {isAdmin
            ? "They weren't on the trip at this time. Saving records this as an Admin override."
            : "They weren't on the trip at this time."}
        </p>
      )}
    </div>
  );
}
