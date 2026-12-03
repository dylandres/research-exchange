"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Save } from "lucide-react";
import { updateCompanyProfile } from "@/app/actions";
import { Counter, Field, inputClass, MAX_LENGTH } from "@/components/form";

type Profile = {
  about: string;
  website: string;
  stage: string;
  size: string;
  location: string;
  dataSharing: string;
  budget: string;
  engagementTypes: string[];
};

// The company edits what labs see about it (build plan #9b).
export function CompanyProfileForm({
  profile,
  stageOptions,
  engagementOptions,
}: {
  profile: Profile;
  stageOptions: string[];
  engagementOptions: string[];
}) {
  const [form, setForm] = useState(profile);
  const [saved, setSaved] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => {
    setForm({ ...form, [key]: value });
    setSaved("idle");
  };
  const changed = JSON.stringify(form) !== JSON.stringify(profile);
  const canSave = form.about.trim() !== "" && changed && !pending;

  const text = (key: Exclude<keyof Profile, "engagementTypes">, label: string, hint?: string) => (
    <Field label={label} htmlFor={key}>
      <input
        id={key}
        value={form[key]}
        onChange={(e) => set(key, e.target.value)}
        maxLength={MAX_LENGTH}
        className={inputClass}
      />
      {hint && <p className="mt-1.5 text-xs text-zinc-500">{hint}</p>}
    </Field>
  );

  return (
    <form
      className="rounded-xl border border-zinc-200 bg-white p-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!canSave) return;
        startTransition(async () => {
          try {
            await updateCompanyProfile(form);
            setSaved("saved");
          } catch {
            setSaved("error");
          }
        });
      }}
    >
      <h3 className="font-semibold text-zinc-900">Your profile</h3>
      <p className="mt-1 text-sm text-zinc-500">
        Labs see this before they say yes to your challenge. Saying who you are and how you work builds trust.
      </p>

      <div className="mt-5 flex flex-col gap-5">
        <Field label="What the company does" htmlFor="about" required>
          <textarea
            id="about"
            rows={2}
            value={form.about}
            onChange={(e) => set("about", e.target.value)}
            maxLength={MAX_LENGTH}
            required
            className={inputClass}
          />
          <Counter value={form.about} />
        </Field>

        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Stage" htmlFor="stage">
            <select id="stage" value={form.stage} onChange={(e) => set("stage", e.target.value)} className={inputClass}>
              <option value="">Choose...</option>
              {stageOptions.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          {text("size", "Size")}
          {text("location", "Location")}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {text("website", "Website")}
          {text("budget", "Budget", "A range is fine, e.g. $20k–$50k for a pilot.")}
        </div>

        {text("dataSharing", "Data sharing", "What data you can share, and on what terms.")}

        <div>
          <p className="mb-2 text-sm font-medium text-zinc-900">Open to</p>
          <div className="flex flex-wrap gap-2">
            {engagementOptions.map((type) => {
              const on = form.engagementTypes.includes(type);
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    set(
                      "engagementTypes",
                      on ? form.engagementTypes.filter((t) => t !== type) : [...form.engagementTypes, type],
                    )
                  }
                  className={`rounded-full border px-3 py-1 text-sm ${
                    on ? "border-brand bg-brand-50 text-brand" : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={!canSave}
            className="flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="size-4" />
            {pending ? "Saving..." : "Save Profile"}
          </button>
          {saved === "saved" && (
            <p role="status" className="flex items-center gap-1.5 text-sm text-emerald-700">
              <CheckCircle2 className="size-4" />
              Saved
            </p>
          )}
          {saved === "error" && (
            <p role="alert" className="text-sm text-red-700">
              Couldn&apos;t save. Say what the company does, then try again.
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
