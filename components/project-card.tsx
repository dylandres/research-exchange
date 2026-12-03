"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, Circle, CircleDot, Star, Trophy } from "lucide-react";
import { leaveReview, markMilestoneDelivered, reviewMilestone } from "@/app/actions";
import { RoleChangedNotice } from "@/components/auto-refresh";
import { inputClass } from "@/components/form";
import type { Role } from "@/lib/demo-data";
import { formatDay } from "@/lib/format";
import {
  canReview,
  dueDate,
  isOverdue,
  MAX_RATING,
  milestoneActions,
  milestoneState,
  type ProjectMilestone,
  type Review,
} from "@/lib/project";

type Props = {
  matchId: string;
  viewer: Role;
  identity: string;
  status: string;
  counterpart: string;
  scopeVersion: number | null;
  startedAt: string | null;
  milestones: ProjectMilestone[];
  reviews: Partial<Record<Role, Review>>;
  now: string; // server time, so overdue flags don't depend on the browser's clock
};

// The project (build plan #16 part D): the accepted scope's milestones as a checklist.
export function ProjectCard(props: Props) {
  const { matchId, viewer, identity, status, counterpart, scopeVersion, startedAt, milestones, reviews, now } = props;
  const [roleChanged, setRoleChanged] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const confirmed = milestones.filter((m) => milestoneState(m) === "confirmed").length;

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

  return (
    <section aria-label="Project" className="rounded-xl border border-zinc-200 bg-white p-6">
      <div className="flex flex-wrap items-center gap-2">
        <Trophy className="size-5 text-brand" />
        <h2 className="text-lg font-semibold text-zinc-900">Project</h2>
        <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600">
          {confirmed} of {milestones.length} milestones confirmed
        </span>
      </div>
      <p className="mt-1 text-sm text-zinc-500">
        {status === "completed"
          ? "Every milestone is confirmed. The project is complete."
          : `Started ${startedAt ? formatDay(startedAt) : ""}, from scope version ${scopeVersion ?? "?"}. ${
              viewer === "researcher"
                ? `Mark each milestone delivered; ${counterpart} confirms it.`
                : `${counterpart} marks milestones delivered; you confirm them or ask for changes.`
            }`}
      </p>

      <ol className="mt-4 flex flex-col gap-3">
        {milestones.map((m, i) => (
          <MilestoneRow
            key={m.id}
            index={i}
            milestone={m}
            viewer={viewer}
            status={status}
            counterpart={counterpart}
            startedAt={startedAt}
            now={now}
            pending={pending}
            onDeliver={(note) => run(() => markMilestoneDelivered(matchId, m.id, note, identity))}
            onConfirm={() => run(() => reviewMilestone(matchId, m.id, { confirm: true }, identity))}
            onChanges={(note) => run(() => reviewMilestone(matchId, m.id, { confirm: false, note }, identity))}
          />
        ))}
      </ol>

      {status === "completed" && (
        <Reviews
          viewer={viewer}
          counterpart={counterpart}
          reviews={reviews}
          pending={pending}
          canLeave={canReview(status, reviews, viewer)}
          onLeave={(rating, body) => run(() => leaveReview(matchId, rating, body, identity))}
        />
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}

function MilestoneRow({
  index,
  milestone: m,
  viewer,
  status,
  counterpart,
  startedAt,
  now,
  pending,
  onDeliver,
  onConfirm,
  onChanges,
}: {
  index: number;
  milestone: ProjectMilestone;
  viewer: Role;
  status: string;
  counterpart: string;
  startedAt: string | null;
  now: string;
  pending: boolean;
  onDeliver: (note: string) => void;
  onConfirm: () => void;
  onChanges: (note: string) => void;
}) {
  const [form, setForm] = useState<"deliver" | "changes" | null>(null);
  const [note, setNote] = useState("");
  const state = milestoneState(m);
  const { canDeliver, canConfirm } = milestoneActions(viewer, status, m);
  const due = startedAt ? dueDate(m.due, startedAt) : null;
  const overdue = startedAt ? isOverdue(m, startedAt, new Date(now)) : false;
  const Icon = state === "confirmed" ? CheckCircle2 : state === "delivered" ? CircleDot : Circle;
  const name = `Milestone ${index + 1}`;

  return (
    <li aria-label={`${name}: ${m.title}`} className="rounded-lg border border-zinc-100 p-4">
      <div className="flex gap-3">
        <Icon
          className={`mt-0.5 size-5 shrink-0 ${
            state === "confirmed"
              ? "fill-emerald-600 text-white"
              : state === "delivered"
                ? "text-brand"
                : "text-zinc-300"
          }`}
        />
        <div className="min-w-0 flex-1 text-sm">
          <p className="flex flex-wrap items-center gap-x-2 font-medium text-zinc-900">
            {m.title}
            <span className="font-normal text-zinc-500">
              {m.due}
              {due && ` · ${formatDay(due)}`}
            </span>
            {overdue && (
              <span className="flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                <AlertTriangle className="size-3" /> Overdue
              </span>
            )}
          </p>
          {m.deliverable && <p className="text-zinc-600">{m.deliverable}</p>}
          <p className="mt-1 text-xs text-zinc-500">
            {state === "confirmed"
              ? `Confirmed ${formatDay(m.confirmedAt!)}`
              : state === "delivered"
                ? `Delivered ${formatDay(m.deliveredAt!)}${viewer === "researcher" ? ` · waiting for ${counterpart}` : ""}`
                : "Not delivered yet"}
          </p>
          {m.note && state !== "open" && <p className="mt-2 rounded-lg bg-zinc-50 px-3 py-2 text-zinc-700">{m.note}</p>}
          {m.changeRequest && state === "open" && (
            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-amber-900">Changes asked: {m.changeRequest}</p>
          )}

          {form ? (
            <form
              className="mt-3 flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (form === "changes" && !note.trim()) return;
                (form === "deliver" ? onDeliver : onChanges)(note);
                setNote("");
                setForm(null);
              }}
            >
              <label>
                <span className="font-medium text-zinc-900">
                  {form === "deliver" ? "Delivery note or link" : "What needs to change?"}
                </span>
                <input
                  autoFocus
                  value={note}
                  maxLength={500}
                  onChange={(e) => setNote(e.target.value)}
                  className={`${inputClass} mt-1`}
                />
              </label>
              <div className="flex gap-2">
                <button
                  disabled={pending || (form === "changes" && !note.trim())}
                  className="rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand/90 disabled:opacity-50"
                >
                  {form === "deliver" ? "Mark Delivered" : "Send Back"}
                </button>
                <button
                  type="button"
                  onClick={() => setForm(null)}
                  className="rounded-lg px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            (canDeliver || canConfirm) && (
              <div className="mt-3 flex flex-wrap gap-2">
                {canDeliver && (
                  <button
                    type="button"
                    aria-label={`Deliver ${name}`}
                    onClick={() => setForm("deliver")}
                    className="rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand/90"
                  >
                    Mark Delivered
                  </button>
                )}
                {canConfirm && (
                  <>
                    <button
                      type="button"
                      aria-label={`Confirm ${name}`}
                      disabled={pending}
                      onClick={onConfirm}
                      className="rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand/90 disabled:opacity-50"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      aria-label={`Ask for changes to ${name}`}
                      onClick={() => setForm("changes")}
                      className="rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                    >
                      Ask for Changes
                    </button>
                  </>
                )}
              </div>
            )
          )}
        </div>
      </div>
    </li>
  );
}

function Reviews({
  viewer,
  counterpart,
  reviews,
  pending,
  canLeave,
  onLeave,
}: {
  viewer: Role;
  counterpart: string;
  reviews: Partial<Record<Role, Review>>;
  pending: boolean;
  canLeave: boolean;
  onLeave: (rating: number, body: string) => void;
}) {
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const other: Role = viewer === "company" ? "researcher" : "company";
  const stars = (n: number) => "★".repeat(n) + "☆".repeat(MAX_RATING - n);

  return (
    <div className="mt-6 border-t border-zinc-100 pt-4 text-sm">
      <h3 className="font-semibold text-zinc-900">Reviews</h3>
      {canLeave ? (
        <form
          className="mt-2 flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (rating) onLeave(rating, body);
          }}
        >
          <fieldset className="flex gap-1">
            <legend className="mb-1 text-zinc-600">How did it go with {counterpart}?</legend>
            {Array.from({ length: MAX_RATING }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`${n} star${n > 1 ? "s" : ""}`}
                aria-pressed={rating === n}
                onClick={() => setRating(n)}
              >
                <Star className={`size-6 ${n <= rating ? "fill-amber-400 text-amber-400" : "text-zinc-300"}`} />
              </button>
            ))}
          </fieldset>
          <label>
            <span className="sr-only">One line about the project</span>
            <input
              value={body}
              maxLength={300}
              placeholder="One line about the project (optional)"
              onChange={(e) => setBody(e.target.value)}
              className={inputClass}
            />
          </label>
          <button
            disabled={pending || !rating}
            className="self-start rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand/90 disabled:opacity-50"
          >
            Leave Review
          </button>
        </form>
      ) : (
        reviews[viewer] && (
          <p className="mt-2 text-zinc-700">
            You: <span className="text-amber-500">{stars(reviews[viewer]!.rating)}</span> {reviews[viewer]!.body}
          </p>
        )
      )}
      <p className="mt-2 text-zinc-700">
        {counterpart}:{" "}
        {reviews[other] ? (
          <>
            <span className="text-amber-500">{stars(reviews[other]!.rating)}</span> {reviews[other]!.body}
          </>
        ) : (
          <span className="text-zinc-500">no review yet</span>
        )}
      </p>
    </div>
  );
}
