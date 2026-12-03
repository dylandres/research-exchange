"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Save } from "lucide-react";
import { updateLabProfile } from "@/app/actions";
import { AreaPicker, Counter, Field, inputClass, MAX_LENGTH } from "@/components/form";

type Profile = { focus: string; areas: string[]; capacity: string; engagementTypes: string[] };

// The lab edits its own profile. Companies see it, and the research areas decide which
// new challenges the lab is matched to.
export function LabProfileForm({
  profile,
  areaOptions,
  engagementOptions,
}: {
  profile: Profile;
  areaOptions: string[];
  engagementOptions: string[];
}) {
  const [focus, setFocus] = useState(profile.focus);
  const [areas, setAreas] = useState(profile.areas);
  const [capacity, setCapacity] = useState(profile.capacity);
  const [engagement, setEngagement] = useState(profile.engagementTypes);
  const [saved, setSaved] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();

  const changed =
    focus !== profile.focus ||
    capacity !== profile.capacity ||
    areas.join() !== profile.areas.join() ||
    engagement.join() !== profile.engagementTypes.join();
  const canSave = focus.trim() !== "" && areas.length > 0 && changed && !pending;
  const edit = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setSaved("idle");
  };

  return (
    <form
      className="rounded-xl border border-zinc-200 bg-white p-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!canSave) return;
        startTransition(async () => {
          try {
            await updateLabProfile({ focus, areas, capacity, engagementTypes: engagement });
            setSaved("saved");
          } catch {
            setSaved("error");
          }
        });
      }}
    >
      <h3 className="font-semibold text-zinc-900">Your profile</h3>
      <p className="mt-1 text-sm text-zinc-500">
        Companies see this when you say yes to their challenge. Your research areas decide which new
        challenges we match you to.
      </p>

      <div className="mt-5 flex flex-col gap-5">
        <Field label="Research Focus" htmlFor="focus" required>
          <textarea
            id="focus"
            rows={3}
            value={focus}
            onChange={(e) => edit(setFocus)(e.target.value)}
            maxLength={MAX_LENGTH}
            required
            className={inputClass}
          />
          <Counter value={focus} />
        </Field>

        <Field label="Research Areas" required>
          <AreaPicker areas={areas} options={areaOptions} onChange={edit(setAreas)} />
        </Field>

        <Field label="Lab Capacity" htmlFor="capacity">
          <input
            id="capacity"
            value={capacity}
            onChange={(e) => edit(setCapacity)(e.target.value)}
            maxLength={MAX_LENGTH}
            className={inputClass}
          />
          <p className="mt-1.5 text-xs text-zinc-500">Who could work on a project, and when.</p>
        </Field>

        <div>
          <p className="mb-2 text-sm font-medium text-zinc-900">Engagement Types</p>
          <div className="flex flex-wrap gap-2">
            {engagementOptions.map((type) => {
              const on = engagement.includes(type);
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={on}
                  onClick={() => edit(setEngagement)(on ? engagement.filter((t) => t !== type) : [...engagement, type])}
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
              Couldn&apos;t save. Check the focus and research areas, then try again.
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
