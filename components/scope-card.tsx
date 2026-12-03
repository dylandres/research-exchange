"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, FileText, Plus, X } from "lucide-react";
import { acceptScope, commentOnScope, saveScopeDraft, sendScope } from "@/app/actions";
import { RoleChangedNotice } from "@/components/auto-refresh";
import { inputClass } from "@/components/form";
import type { Role } from "@/lib/demo-data";
import {
  changedSections,
  cleanScope,
  ipOptions,
  latestSent,
  MAX_MILESTONES,
  scopeActions,
  scopeSections,
  sendProblems,
  type ScopeComment,
  type ScopeFields,
  type ScopeSection,
  type ScopeVersion,
} from "@/lib/scope";

type Props = {
  matchId: string;
  viewer: Role;
  identity: string;
  status: string;
  ndaSigned: boolean;
  counterpart: string; // "Dr. Morgan", "Dylan"
  versions: ScopeVersion[];
  comments: ScopeComment[];
  prefill: ScopeFields; // the lab's starting draft
};

const label = (key: ScopeSection) => scopeSections.find((s) => s.key === key)!.label;

// The written scope (build plan #16 part C): the lab drafts and sends versions, the company
// comments on sections or accepts, and both accept the same version to start the project.
export function ScopeCard(props: Props) {
  const { matchId, viewer, identity, status, ndaSigned, counterpart, versions, comments, prefill } = props;
  const latest = versions[versions.length - 1];
  const sent = latestSent(versions);
  const { canEdit, canComment, canAccept } = scopeActions(viewer, status, ndaSigned, versions);
  const [roleChanged, setRoleChanged] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<{ error?: "role" }>) =>
    startTransition(async () => {
      setError(null);
      try {
        const result = await action();
        if (result.error === "role") setRoleChanged(true);
      } catch {
        setError("That didn't save. Please try again.");
      }
    });

  if (roleChanged) return <RoleChangedNotice />;
  if (!ndaSigned && status === "scoping") return null;

  const accepted = sent?.acceptedBy ?? [];
  const previous = sent && versions.filter((v) => v.sentAt && v.version < sent.version).at(-1);
  const changed = sent && previous ? changedSections(previous, sent) : [];

  return (
    <section aria-label="Scope" className="rounded-xl border border-zinc-200 bg-white p-6">
      <div className="flex items-center gap-2">
        <FileText className="size-5 text-brand" />
        <h2 className="text-lg font-semibold text-zinc-900">Scope</h2>
        {sent && (
          <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600">
            Version {sent.version}
          </span>
        )}
      </div>

      <p role="status" className="mt-1 text-sm text-zinc-500">
        {status === "project" || status === "completed"
          ? `You both accepted version ${sent?.version}. This is the plan the project follows.`
          : !sent
            ? viewer === "researcher"
              ? `Draft the plan and send it to ${counterpart}. It starts from the challenge and your lab profile.`
              : `${counterpart} is drafting the scope. You'll review it here.`
            : accepted.includes(viewer)
              ? `You accepted version ${sent.version}. Waiting for ${counterpart}.`
              : accepted.length
                ? `${counterpart} accepted version ${sent.version}. Accept it to start the project.`
                : viewer === "company"
                  ? `${counterpart} sent version ${sent.version}. Comment on any section, or accept it.`
                  : `Version ${sent.version} sent. Waiting for ${counterpart} to review it.`}
      </p>

      {canAccept && sent && (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => acceptScope(matchId, sent.version, identity))}
          className="mt-4 flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand/90 disabled:opacity-50"
        >
          <CheckCircle2 className="size-4" />
          Accept version {sent.version}
        </button>
      )}

      {canEdit ? (
        <ScopeEditor
          key={latest?.id ?? "new"}
          start={latest ?? prefill}
          nextVersion={latest?.sentAt ? latest.version + 1 : (latest?.version ?? 1)}
          comments={comments.filter((c) => c.version === sent?.version)}
          counterpart={counterpart}
          pending={pending}
          onSave={(fields) => run(() => saveScopeDraft(matchId, fields, identity))}
          onSend={(fields) => run(() => sendScope(matchId, fields, identity))}
        />
      ) : sent ? (
        <>
          {changed.length > 0 && (
            <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              Changed since version {previous!.version}: {changed.map(label).join(", ")}
            </p>
          )}
          <ScopeView
            scope={sent}
            comments={comments.filter((c) => c.version === sent.version)}
            canComment={canComment}
            pending={pending}
            onComment={(section, body) => run(() => commentOnScope(matchId, section, body, identity))}
          />
        </>
      ) : null}

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}

function ScopeView({
  scope,
  comments,
  canComment,
  pending,
  onComment,
}: {
  scope: ScopeVersion;
  comments: ScopeComment[];
  canComment: boolean;
  pending: boolean;
  onComment: (section: ScopeSection, body: string) => void;
}) {
  const [open, setOpen] = useState<ScopeSection | null>(null);
  const [draft, setDraft] = useState("");
  const value = (key: ScopeSection) =>
    key === "milestones" ? (
      <ol className="flex list-decimal flex-col gap-1 pl-5">
        {scope.milestones.map((m, i) => (
          <li key={i}>
            <span className="font-medium text-zinc-900">{m.title}</span>
            {m.due && <span className="text-zinc-500"> · {m.due}</span>}
            {m.deliverable && <span className="block text-zinc-600">{m.deliverable}</span>}
          </li>
        ))}
      </ol>
    ) : key === "ipTerms" ? (
      <>
        {scope.ipTerms}
        {scope.ipNotes && <span className="block text-zinc-600">{scope.ipNotes}</span>}
      </>
    ) : (
      <span className="whitespace-pre-line">{scope[key] || "—"}</span>
    );

  return (
    <dl className="mt-4 flex flex-col divide-y divide-zinc-100 text-sm">
      {scopeSections.map(({ key, label: name }) => (
        <div key={key} className="grid gap-1 py-3 sm:grid-cols-[11rem_1fr]">
          <dt className="text-zinc-500">{name}</dt>
          <dd className="text-zinc-800">
            {value(key)}
            {comments
              .filter((c) => c.section === key)
              .map((c) => (
                <p key={c.id} className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-amber-900">
                  {c.body}
                </p>
              ))}
            {canComment &&
              (open === key ? (
                <form
                  className="mt-2 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!draft.trim()) return;
                    onComment(key, draft);
                    setDraft("");
                    setOpen(null);
                  }}
                >
                  <label className="flex-1">
                    <span className="sr-only">Comment on {name}</span>
                    <input
                      autoFocus
                      value={draft}
                      maxLength={500}
                      onChange={(e) => setDraft(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <button
                    disabled={pending || !draft.trim()}
                    className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                  >
                    Post
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setOpen(key)}
                  className="mt-1 block text-xs font-medium text-brand hover:underline"
                >
                  Comment on {name}
                </button>
              ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ScopeEditor({
  start,
  nextVersion,
  comments,
  counterpart,
  pending,
  onSave,
  onSend,
}: {
  start: ScopeFields;
  nextVersion: number;
  comments: ScopeComment[];
  counterpart: string;
  pending: boolean;
  onSave: (fields: ScopeFields) => void;
  onSend: (fields: ScopeFields) => void;
}) {
  const [f, setF] = useState<ScopeFields>({
    approach: start.approach,
    milestones: start.milestones.length ? start.milestones : [{ title: "", due: "", deliverable: "" }],
    timeline: start.timeline,
    team: start.team,
    engagement: start.engagement,
    data: start.data,
    ipTerms: start.ipTerms || ipOptions[0],
    ipNotes: start.ipNotes,
  });
  const set = <K extends keyof ScopeFields>(key: K, value: ScopeFields[K]) => setF({ ...f, [key]: value });
  const problems = sendProblems(cleanScope(f));
  const text = (key: "timeline" | "team" | "engagement" | "data", name: string) => (
    <label className="text-sm">
      <span className="font-medium text-zinc-900">{name}</span>
      <input
        value={f[key]}
        maxLength={500}
        onChange={(e) => set(key, e.target.value)}
        className={`${inputClass} mt-1`}
      />
    </label>
  );

  return (
    <form
      className="mt-4 flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!problems.length) onSend(f);
      }}
    >
      {comments.length > 0 && (
        <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-medium">{counterpart}&apos;s comments</p>
          <ul className="mt-1 flex flex-col gap-1">
            {comments.map((c) => (
              <li key={c.id}>
                <span className="font-medium">{label(c.section)}:</span> {c.body}
              </li>
            ))}
          </ul>
        </div>
      )}
      <label className="text-sm">
        <span className="font-medium text-zinc-900">Approach</span>
        <textarea
          rows={4}
          value={f.approach}
          maxLength={2000}
          placeholder="How your lab will tackle the problem"
          onChange={(e) => set("approach", e.target.value)}
          className={`${inputClass} mt-1`}
        />
      </label>

      <fieldset className="text-sm">
        <legend className="font-medium text-zinc-900">Milestones</legend>
        <div className="mt-1 flex flex-col gap-2">
          {f.milestones.map((m, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_7rem_1fr_auto]">
              {(["title", "due", "deliverable"] as const).map((key) => (
                <input
                  key={key}
                  aria-label={`Milestone ${i + 1} ${key === "due" ? "due" : key}`}
                  placeholder={key === "title" ? "Title" : key === "due" ? "Due, e.g. Week 4" : "Deliverable"}
                  value={m[key]}
                  maxLength={500}
                  onChange={(e) =>
                    set(
                      "milestones",
                      f.milestones.map((x, j) => (j === i ? { ...x, [key]: e.target.value } : x)),
                    )
                  }
                  className={inputClass}
                />
              ))}
              <button
                type="button"
                aria-label={`Remove milestone ${i + 1}`}
                onClick={() =>
                  set(
                    "milestones",
                    f.milestones.filter((_, j) => j !== i),
                  )
                }
                className="flex items-center justify-center rounded-lg px-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="size-4" />
              </button>
            </div>
          ))}
        </div>
        {f.milestones.length < MAX_MILESTONES && (
          <button
            type="button"
            onClick={() => set("milestones", [...f.milestones, { title: "", due: "", deliverable: "" }])}
            className="mt-2 flex items-center gap-1 text-xs font-medium text-brand hover:underline"
          >
            <Plus className="size-3.5" /> Add milestone
          </button>
        )}
      </fieldset>

      {text("timeline", "Timeline")}
      {text("team", "Team")}
      {text("engagement", "Engagement and budget")}
      {text("data", "Data")}
      <label className="text-sm">
        <span className="font-medium text-zinc-900">Publication and IP</span>
        <select value={f.ipTerms} onChange={(e) => set("ipTerms", e.target.value)} className={`${inputClass} mt-1`}>
          {ipOptions.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        <span className="font-medium text-zinc-900">IP notes</span>
        <input
          value={f.ipNotes}
          maxLength={500}
          onChange={(e) => set("ipNotes", e.target.value)}
          className={`${inputClass} mt-1`}
        />
      </label>

      {problems.length > 0 && <p className="text-xs text-zinc-500">To send: {problems.join(" ")}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => onSave(f)}
          className="rounded-lg border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
        >
          Save Draft
        </button>
        <button
          type="submit"
          disabled={pending || problems.length > 0}
          className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand/90 disabled:opacity-50"
        >
          Send Version {nextVersion} to {counterpart}
        </button>
      </div>
    </form>
  );
}
