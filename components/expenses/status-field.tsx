import { labelClass } from "@/components/ui/styles";

type Status = "planned" | "actual";

/** Paid or planned; an expense that is already paid can't go back to planned. */
export function StatusField({
  value,
  onChange,
  lockedActual,
}: {
  value: Status;
  onChange: (status: Status) => void;
  lockedActual: boolean;
}) {
  const radio = "size-4 accent-primary";
  return (
    <fieldset className="space-y-2">
      <legend className={labelClass}>Status</legend>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-text">
        <label className="inline-flex items-center gap-2">
          <input
            type="radio"
            name="status"
            className={radio}
            checked={value === "actual"}
            onChange={() => onChange("actual")}
          />
          Paid (counts in balances)
        </label>
        <label
          className={`inline-flex items-center gap-2 ${lockedActual ? "opacity-60" : ""}`}
        >
          <input
            type="radio"
            name="status"
            className={radio}
            checked={value === "planned"}
            disabled={lockedActual}
            onChange={() => onChange("planned")}
          />
          Planned (not counted yet)
        </label>
      </div>
    </fieldset>
  );
}
