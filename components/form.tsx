import type { ReactNode } from "react";
import { ChevronDown, X } from "lucide-react";
import { MAX_LENGTH } from "@/lib/matching";

// Form pieces shared by the company and researcher screens.

export { MAX_LENGTH };

export const inputClass =
  "w-full rounded-lg border border-zinc-200 px-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15";

export function Field({
  label,
  htmlFor,
  required,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-2 block text-sm font-medium text-zinc-900">
        {label}
        {required && <span className="text-red-700"> *</span>}
      </label>
      {children}
    </div>
  );
}

export function Counter({ value }: { value: string }) {
  return (
    <p className="mt-1 text-right text-xs text-zinc-400">
      {value.length}/{MAX_LENGTH}
    </p>
  );
}

// Selected areas as removable chips, plus a dropdown to add more.
export function AreaPicker({
  areas,
  options,
  onChange,
}: {
  areas: string[];
  options: string[];
  onChange: (areas: string[]) => void;
}) {
  const remaining = options.filter((a) => !areas.includes(a));

  return (
    <div className="flex min-h-11 flex-wrap items-center gap-2 rounded-lg border border-zinc-200 px-2 py-1.5">
      {areas.map((area) => (
        <span
          key={area}
          className="flex items-center gap-1.5 rounded-md bg-zinc-100 px-2.5 py-1 text-sm text-zinc-700"
        >
          {area}
          <button
            type="button"
            aria-label={`Remove ${area}`}
            onClick={() => onChange(areas.filter((a) => a !== area))}
            className="text-zinc-400 hover:text-zinc-700"
          >
            <X className="size-3.5" />
          </button>
        </span>
      ))}
      <label className={`relative ml-auto flex items-center ${areas.length ? "" : "flex-1"}`}>
        <span className="sr-only">Add a research area</span>
        <select
          value=""
          onChange={(e) => e.target.value && onChange([...areas, e.target.value])}
          disabled={remaining.length === 0}
          className={`cursor-pointer appearance-none [&>option]:text-zinc-900 bg-transparent py-1 pl-2 pr-6 text-sm outline-none ${
            areas.length ? "w-8 text-transparent" : "w-full text-zinc-500"
          }`}
        >
          <option value="">{areas.length ? "" : "Select areas"}</option>
          {remaining.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-1 size-4 text-zinc-500" />
      </label>
    </div>
  );
}
