"use client";

import { useOptimistic, useState, useTransition } from "react";
import { CheckCircle2, FileLock2, Lock } from "lucide-react";
import { saveDataDetails, signNda } from "@/app/actions";
import { RoleChangedNotice } from "@/components/auto-refresh";
import { inputClass } from "@/components/form";
import type { Role } from "@/lib/demo-data";
import { formatDay } from "@/lib/format";
import { canShareData, dataFields, ndaSigned, ndaTerms, type DataDetails, type Signatures } from "@/lib/nda";

type Props = {
  matchId: string;
  status: string;
  viewer: Role;
  identity: string;
  viewerName: string; // prefilled signer name
  counterpart: string; // "Dr. Morgan", "Dylan"
  signatures: Signatures;
  data: DataDetails;
};

// Scoping, step one (build plan #16 part B): both sides sign the mutual NDA, then the company
// shares data details that only this lab sees.
export function NdaCard({ matchId, status, viewer, identity, viewerName, counterpart, signatures, data }: Props) {
  const [signed, addSignature] = useOptimistic(signatures, (current: Signatures, name: string) => ({
    ...current,
    [viewer]: { name, signedAt: new Date().toISOString() },
  }));
  const [name, setName] = useState(viewerName);
  const [agreed, setAgreed] = useState(false);
  const [details, setDetails] = useState(data);
  const [saved, setSaved] = useState(false);
  const [roleChanged, setRoleChanged] = useState(false);
  const [pending, startTransition] = useTransition();
  const other: Role = viewer === "company" ? "researcher" : "company";
  const both = ndaSigned(signed);

  if (roleChanged) return <RoleChangedNotice />;

  const sign = () =>
    startTransition(async () => {
      addSignature(name.trim());
      const result = await signNda(matchId, name, identity);
      if (result.error === "role") setRoleChanged(true);
    });

  const save = () =>
    startTransition(async () => {
      setSaved(false);
      const result = await saveDataDetails(matchId, details, identity);
      if (result.error === "role") setRoleChanged(true);
      else setSaved(true);
    });

  const hasData = Object.values(data).some(Boolean);
  const terms = (
    <>
      <ul className="mt-4 flex list-disc flex-col gap-1.5 pl-5 text-sm text-zinc-700">
        {ndaTerms.map((term) => (
          <li key={term}>{term}</li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-zinc-500">
        Research Exchange&apos;s plain-language template. Signing records your name and the date; it isn&apos;t a legal
        e-signature, and your university may ask for its own agreement.
      </p>
    </>
  );

  return (
    <>
      <section aria-label="NDA" className="rounded-xl border border-zinc-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <FileLock2 className="size-5 text-brand" />
          <h2 className="text-lg font-semibold text-zinc-900">Mutual NDA</h2>
        </div>
        <p className="mt-1 text-sm text-zinc-500">
          {both
            ? "You both signed, so confidential details can be shared for this project."
            : `Sign before sharing anything confidential. Once you both sign, ${
                viewer === "company" ? "you" : counterpart
              } can share data details for this project.`}
        </p>
        {both ? (
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-medium text-brand">Read the terms</summary>
            {terms}
          </details>
        ) : (
          terms
        )}

        <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          {(["company", "researcher"] as const).map((side) => (
            <div key={side} className="rounded-lg bg-zinc-50 p-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                {side === viewer ? "You" : counterpart}
              </dt>
              <dd className="mt-1 text-zinc-800">
                {signed[side] ? (
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="size-4 shrink-0 fill-emerald-600 text-white" />
                    Signed by {signed[side]!.name}, {formatDay(signed[side]!.signedAt)}
                  </span>
                ) : (
                  <span className="text-zinc-500">Not signed yet</span>
                )}
              </dd>
            </div>
          ))}
        </dl>

        {!signed[viewer] && (
          <form
            className="mt-4 flex flex-col gap-3 border-t border-zinc-100 pt-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (agreed && name.trim()) sign();
            }}
          >
            <label className="flex items-start gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 accent-brand"
              />
              I agree to the NDA above.
            </label>
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex-1 text-sm">
                <span className="font-medium text-zinc-900">Your name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} mt-1`} />
              </label>
              <button
                type="submit"
                disabled={!agreed || !name.trim() || pending}
                className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand/90 disabled:opacity-50"
              >
                Sign NDA
              </button>
            </div>
          </form>
        )}
        {signed[viewer] && !signed[other] && (
          <p role="status" className="mt-4 text-sm text-zinc-600">
            You signed. Waiting for {counterpart} to sign.
          </p>
        )}
      </section>

      <section aria-label="Data details" className="rounded-xl border border-zinc-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-zinc-900">Data details</h2>
        {!both ? (
          <p className="mt-2 flex gap-2 text-sm text-zinc-500">
            <Lock className="mt-0.5 size-4 shrink-0" />
            Unlocks once you both sign the NDA. Only this lab will see it.
          </p>
        ) : viewer === "company" && canShareData(status, signed) ? (
          <form
            className="mt-3 flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <p className="text-sm text-zinc-500">Only {counterpart}&apos;s lab sees this.</p>
            {dataFields.map(({ key, label, hint }) => (
              <label key={key} className="text-sm">
                <span className="font-medium text-zinc-900">{label}</span>
                <input
                  value={details[key]}
                  placeholder={hint}
                  maxLength={500}
                  onChange={(e) => {
                    setSaved(false);
                    setDetails({ ...details, [key]: e.target.value });
                  }}
                  className={`${inputClass} mt-1`}
                />
              </label>
            ))}
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={pending}
                className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand/90 disabled:opacity-50"
              >
                Save Data Details
              </button>
              {saved && (
                <p role="status" className="text-sm text-emerald-700">
                  Saved
                </p>
              )}
            </div>
          </form>
        ) : hasData ? (
          <dl className="mt-3 flex flex-col gap-2 text-sm">
            {dataFields
              .filter(({ key }) => data[key])
              .map(({ key, label }) => (
                <div key={key} className="grid gap-1 sm:grid-cols-[10rem_1fr]">
                  <dt className="text-zinc-500">{label}</dt>
                  <dd className="text-zinc-800">{data[key]}</dd>
                </div>
              ))}
          </dl>
        ) : (
          <p className="mt-2 text-sm text-zinc-500">
            {viewer === "company" ? "No data details were shared." : `${counterpart} hasn't shared data details yet.`}
          </p>
        )}
      </section>
    </>
  );
}
