"use client";

import Link from "next/link";
import { useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import { CalendarDays, CheckCircle2, Clock, Lock, Send, Video } from "lucide-react";
import { endMatch, recordCallOutcome, respondToInvite, sendIntroInvite, sendMessage } from "@/app/actions";
import type { MatchStatus, Role } from "@/lib/demo-data";
import {
  callTurn,
  canEndMatch,
  closedStep,
  currentStep,
  inviteReply,
  isConversationOpen,
  notFitReasons,
  outcomeMessage,
  pipelineSteps,
  type CallChoice,
  type CallOutcome,
  type CallStatus,
  type Closure,
} from "@/lib/pipeline";
import { RoleChangedNotice } from "@/components/auto-refresh";
import { quickReplies, type ReplyContext } from "@/lib/quick-replies";
import { StepList } from "@/components/collaboration-steps";

export type ChatMessage = { id: string; from: Role; body: string; date?: string; time: string };
export type Slot = { id: string; day: string; time: string };
export type Invite = Slot & { inviteId: string; status: CallStatus };
export type CalendarDay = { key: string; weekday: number; label: string; times: Slot[] };

type Props = {
  matchId: string;
  viewer: Role;
  identity: string; // who the page was shown as (getIdentity), checked again on every send
  status: MatchStatus;
  // The other side of the conversation.
  counterpart: { name: string; subtitle: string; initials: string; shortName: string };
  messages: ChatMessage[];
  slots: Slot[]; // suggested times the company can offer (unused for the researcher)
  calendar: CalendarDay[]; // every bookable day and time, for "Pick another day and time"
  invite: Invite | null; // the latest invite sent, if any, and the lab's answer
  callEnded: boolean; // the booked call is over (build plan #16 part A)
  outcomes: Partial<Record<Role, CallOutcome>>; // how each side said the call went
  ndaSigned?: boolean; // both sides signed the NDA (build plan #16 part B)
  closure?: Closure | null; // who closed the match, why and from which step
  // Server-rendered pieces: the top card's content, links beside it, and cards below it.
  // What the quick replies need to write a real draft (lib/quick-replies.ts).
  replyContext: Omit<ReplyContext, "viewer" | "to" | "invite">;
  summary: ReactNode;
  links?: ReactNode;
  children?: ReactNode;
};

export function MatchDetails({
  matchId,
  viewer,
  identity,
  status,
  counterpart,
  messages,
  slots,
  calendar,
  invite,
  callEnded,
  outcomes: savedOutcomes,
  ndaSigned = false,
  closure = null,
  replyContext,
  summary,
  links,
  children,
}: Props) {
  // Saved messages and invites come from the server; new ones show right away while they save.
  const [chat, addMessage] = useOptimistic(messages, (list: ChatMessage[], body: string) => [
    ...list,
    { id: `pending-${list.length}`, from: viewer, body, time: "Sending..." },
  ]);
  const [invited, setOptimisticInvite] = useOptimistic(invite);
  const [outcomes, setOptimisticOutcome] = useOptimistic(
    savedOutcomes,
    (saved: Partial<Record<Role, CallOutcome>>, outcome: CallOutcome) => ({ ...saved, [viewer]: outcome }),
  );
  const [notFitReason, setNotFitReason] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [draft, setDraft] = useState("");
  const [slotId, setSlotId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [dayKey, setDayKey] = useState<string | null>(null);
  const pickedDay = calendar.find((d) => d.key === dayKey);
  const slotsRef = useRef<HTMLDivElement>(null);
  // Set when the server refuses a send because the role was switched in another tab.
  // (Live updates come from AutoRefresh in the sidebar.)
  const [roleChanged, setRoleChanged] = useState(false);

  const open = isConversationOpen(status);
  const isCompany = viewer === "company";
  const step =
    status === "closed" && closure
      ? closedStep(closure.from)
      : invited
        ? Math.max(currentStep(status), 2)
        : currentStep(status);
  // Ended outside the after-call question (build plan #16): before the call, in scoping or a project.
  const endedElsewhere = status === "closed" && closure !== null && closure.from !== "intro_scheduled";
  const [ending, setEnding] = useState(false);
  const [endReason, setEndReason] = useState("");
  const turn = callTurn(status, invited?.status);
  // The intro call has happened: ask how it went, then scoping or closed (build plan #16 part A).
  const afterCall =
    status === "scoping" ||
    status === "project" ||
    status === "completed" ||
    status === "closed" ||
    (status === "intro_scheduled" && callEnded);
  const replies = quickReplies({
    ...replyContext,
    viewer,
    to: counterpart.shortName,
    invite: invited && { when: `${invited.day}, ${invited.time}`, status: invited.status },
    callDone: afterCall,
  });
  const draftRef = useRef<HTMLTextAreaElement>(null);

  const send = (body: string) => {
    const text = body.trim();
    if (!text) return;
    setDraft("");
    startTransition(async () => {
      addMessage(text);
      const result = await sendMessage(matchId, text, identity);
      if (result.error === "role") setRoleChanged(true);
    });
  };

  const sendInvite = () => {
    const slot = [...slots, ...calendar.flatMap((d) => d.times)].find((s) => s.id === slotId);
    if (!slot) return;
    startTransition(async () => {
      setOptimisticInvite({ ...slot, inviteId: "pending", status: "pending" });
      addMessage(`Intro call invite: ${slot.day}, ${slot.time} · 30 minutes · Video call`);
      const result = await sendIntroInvite(matchId, slot.id, identity);
      if (result.error === "role") setRoleChanged(true);
    });
  };

  // Compact strip: step names only, plus the intro call's status once the conversation is open.
  const respond = (response: "accepted" | "declined") => {
    if (!invited) return;
    startTransition(async () => {
      setOptimisticInvite({ ...invited, status: response });
      addMessage(inviteReply(response, invited.id));
      const result = await respondToInvite(invited.inviteId, response, identity);
      if (result.error === "role") setRoleChanged(true);
    });
  };

  const answerCall = (choice: CallChoice, reason = "") => {
    startTransition(async () => {
      const outcome = { choice, reason };
      setOptimisticOutcome(outcome);
      addMessage(outcomeMessage(outcome));
      const result = await recordCallOutcome(matchId, choice, reason, identity);
      if (result.error === "role") setRoleChanged(true);
    });
  };
  const other: Role = isCompany ? "researcher" : "company";
  // Who closed the match and why, from the "not a fit" answer.
  const closedBy =
    closure?.by ?? (["company", "researcher"] as const).find((side) => outcomes[side]?.choice === "not_fit");
  const closedReason = closure?.reason || (closedBy ? outcomes[closedBy]?.reason : "") || "";

  const callNote = !invited
    ? "Not scheduled yet"
    : afterCall
      ? "Call done"
      : invited.status === "accepted"
        ? `Booked for ${invited.day}, ${invited.time}`
        : invited.status === "declined"
          ? "New time needed"
          : `Invite sent for ${invited.day}, ${invited.time}`;

  const steps = pipelineSteps.map((s, i) => ({
    title: s.title,
    description:
      i === 2 && (open || status === "closed")
        ? callNote
        : i === 3 && status === "scoping"
          ? ndaSigned
            ? "NDA signed · scope next"
            : "NDA and scope next"
          : i === 3 && status === "project"
            ? "Scope accepted"
            : i === 3 && status === "completed"
              ? "Scope accepted"
              : i === 4 && status === "project"
                ? "Started"
                : i === 4 && status === "completed"
                  ? "Completed"
                  : "",
  }));

  const banner =
    status === "closed"
      ? "This match is closed"
      : open
        ? isCompany
          ? `${counterpart.shortName} expressed interest in your challenge`
          : "You said yes to this challenge"
        : isCompany
          ? `Waiting for ${counterpart.shortName} to respond`
          : "You haven't answered this challenge yet";

  if (roleChanged) return <RoleChangedNotice />;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex min-w-0 flex-col gap-6">
        <section className="rounded-xl border border-zinc-200 bg-white p-6">
          <div className="flex flex-col gap-5 sm:flex-row">
            {/* Where the match stands is shown by the progress strip and the chat banner. */}
            <div className="min-w-0 flex-1">{summary}</div>

            {(isCompany || links) && (
              <div className="flex shrink-0 flex-col gap-2 sm:w-40">
                {/* After the intro call there's nothing left to schedule, so the button goes. */}
                {isCompany && !afterCall && (
                  <button
                    type="button"
                    disabled={!open}
                    title={open ? undefined : "Available once the lab says yes"}
                    onClick={() => {
                      slotsRef.current?.scrollIntoView({
                        behavior: "smooth",
                        block: "center",
                      });
                      slotsRef.current?.querySelector("button")?.focus({ preventScroll: true });
                    }}
                    className="flex items-center justify-center gap-2 rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <CalendarDays className="size-4" />
                    Schedule Intro Call
                  </button>
                )}
                {links}
              </div>
            )}
          </div>

          <StepList steps={steps} current={step} compact className="mt-6 border-t border-zinc-100 pt-6" />
        </section>

        {children}
      </div>

      <div className="flex min-w-0 flex-col gap-6">
        <section className="flex flex-col rounded-xl border border-zinc-200 bg-white">
          <div className="flex items-center gap-3 border-b border-zinc-100 p-4">
            <span className="flex size-9 items-center justify-center rounded-full bg-zinc-800 text-sm font-semibold text-white">
              {counterpart.initials}
            </span>
            <div className="min-w-0 flex-1 text-sm leading-tight">
              <p className="font-medium text-zinc-900">{counterpart.name}</p>
              <p className="text-xs text-zinc-500">{counterpart.subtitle}</p>
            </div>
          </div>

          <div className="flex flex-col gap-3 p-4">
            <p
              className={`self-center rounded-full px-3 py-1 text-xs ${
                open ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-600"
              }`}
            >
              {banner}
            </p>
            {chat.map((m) => {
              const mine = m.from === viewer;
              return (
                <div key={m.id} className="flex flex-col gap-1">
                  {m.date && (
                    <p className="my-1 text-center text-xs font-medium uppercase tracking-wide text-zinc-400">
                      {m.date}
                    </p>
                  )}
                  <p
                    className={`max-w-[85%] whitespace-pre-line rounded-xl px-3.5 py-2.5 text-sm ${
                      mine ? "self-end bg-brand-50 text-zinc-900" : "self-start bg-zinc-100 text-zinc-800"
                    }`}
                  >
                    {m.body}
                  </p>
                  <p className={`text-xs text-zinc-400 ${mine ? "self-end" : ""}`}>{m.time}</p>
                </div>
              );
            })}
          </div>

          {open ? (
            <form
              className="mt-auto border-t border-zinc-100 p-4"
              onSubmit={(e) => {
                e.preventDefault();
                send(draft);
              }}
            >
              <div className="flex flex-wrap gap-2">
                {replies.map((reply) => (
                  <button
                    key={reply.label}
                    type="button"
                    onClick={() => {
                      setDraft(reply.text);
                      draftRef.current?.focus();
                      if (reply.pickTime) slotsRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }}
                    className="rounded-full border border-zinc-200 px-2.5 py-1 text-xs text-zinc-700 hover:bg-zinc-50"
                  >
                    {reply.label}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex items-end gap-2">
                <label className="flex-1">
                  <span className="sr-only">Message</span>
                  <textarea
                    ref={draftRef}
                    rows={3}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        send(draft);
                      }
                    }}
                    placeholder={`Write a message to ${counterpart.shortName}...`}
                    className="w-full resize-none rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  />
                </label>
                <button
                  type="submit"
                  aria-label="Send message"
                  disabled={!draft.trim()}
                  className="flex size-10 items-center justify-center rounded-lg bg-brand text-white hover:bg-brand/90 disabled:opacity-50"
                >
                  <Send className="size-4" />
                </button>
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-zinc-500">
                <Lock className="size-3.5 shrink-0" />
                {ndaSigned
                  ? "The NDA is signed. You can discuss data details here."
                  : "Keep messages to the problem statement. Share data only after an NDA is signed."}
              </p>
            </form>
          ) : status === "closed" ? (
            <p className="mt-auto flex items-center gap-2 border-t border-zinc-100 p-4 text-sm text-zinc-500">
              <Lock className="size-4 shrink-0" />
              This match is closed, so the conversation is read-only.
            </p>
          ) : (
            <p className="mt-auto flex items-center gap-2 border-t border-zinc-100 p-4 text-sm text-zinc-500">
              <Lock className="size-4 shrink-0" />
              {isCompany ? (
                <>The conversation opens when {counterpart.shortName} says yes.</>
              ) : (
                <>
                  Say yes on{" "}
                  <Link href="/challenges" className="font-medium text-brand hover:underline">
                    New Matches
                  </Link>{" "}
                  to start the conversation.
                </>
              )}
            </p>
          )}
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-4">
          <h2 className="font-semibold text-zinc-900">
            {endedElsewhere
              ? "Match closed"
              : afterCall
                ? "After the intro call"
                : isCompany
                  ? "Propose an intro call"
                  : "Intro call"}
          </h2>

          {status === "closed" ? (
            <p role="status" className="mt-3 rounded-lg bg-zinc-100 p-3 text-sm text-zinc-700">
              {closedBy === viewer ? "You" : counterpart.shortName}{" "}
              {endedElsewhere ? "ended the match" : "said it's not a fit"}
              {closedReason ? ` (${closedReason})` : ""}. This match is closed for both sides.
            </p>
          ) : status === "scoping" || status === "project" || status === "completed" ? (
            <p role="status" className="mt-3 flex gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-zinc-700">
              <CheckCircle2 className="size-5 shrink-0 fill-emerald-600 text-white" />
              <span>
                {status === "project" || status === "completed"
                  ? "You both accepted the scope, and it became a project. Its milestones are in the Project card."
                  : "You both chose to continue. Next: sign the NDA, then agree on a written plan with milestones."}
              </span>
            </p>
          ) : afterCall ? (
            <div className="mt-3 flex flex-col gap-3 text-sm">
              <p className="text-zinc-600">
                How did the call go? You move to scoping when you both choose to continue.
              </p>
              {outcomes[other]?.choice === "continue" && (
                <p className="rounded-lg bg-emerald-50 p-3 text-zinc-700">{counterpart.shortName} wants to continue.</p>
              )}
              {outcomes[viewer] ? (
                <p role="status" className="rounded-lg bg-zinc-100 p-3 text-zinc-700">
                  You chose to continue. Waiting for {counterpart.shortName}.
                </p>
              ) : notFitReason === null ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => answerCall("continue")}
                    className="flex-1 rounded-lg bg-brand px-3 py-2 font-semibold text-white hover:bg-brand/90"
                  >
                    Continue to scoping
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotFitReason("")}
                    className="rounded-lg border border-zinc-200 px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-50"
                  >
                    Not a fit
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-3">
                  <label htmlFor="not-fit-reason" className="font-medium text-zinc-900">
                    Why isn&apos;t it a fit?
                  </label>
                  <select
                    id="not-fit-reason"
                    value={notFitReason}
                    onChange={(e) => setNotFitReason(e.target.value)}
                    className="rounded-lg border border-zinc-200 px-3 py-2"
                  >
                    <option value="">Choose a reason...</option>
                    {notFitReasons.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                  <p className="text-xs text-zinc-500">
                    This closes the match for both sides. {counterpart.shortName} sees the reason.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={!notFitReason}
                      onClick={() => answerCall("not_fit", notFitReason)}
                      className="rounded-lg bg-zinc-900 px-3 py-2 font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                    >
                      Close the match
                    </button>
                    <button
                      type="button"
                      onClick={() => setNotFitReason(null)}
                      className="rounded-lg px-3 py-2 font-medium text-zinc-600 hover:bg-zinc-100"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : !open ? (
            <p className="mt-1 flex gap-2 text-sm text-zinc-500">
              <Lock className="mt-0.5 size-4 shrink-0" />
              {isCompany
                ? `You can propose a time once ${counterpart.shortName} says yes.`
                : "No call proposed yet. Say yes to this challenge first."}
            </p>
          ) : invited?.status === "accepted" ? (
            <p role="status" className="mt-3 flex gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-zinc-700">
              <CheckCircle2 className="size-5 shrink-0 fill-emerald-600 text-white" />
              <span>
                Intro call booked:{" "}
                <span className="font-semibold text-zinc-900">
                  {invited.day}, {invited.time}
                </span>{" "}
                · 30 minutes · Video call.
              </span>
            </p>
          ) : isCompany && turn === "company" ? (
            <>
              <p className="mt-0.5 text-sm text-zinc-500">
                {invited?.status === "declined"
                  ? `${counterpart.shortName} asked for another time. Pick a new one.`
                  : `Pick a time. ${counterpart.shortName} gets an invite in this conversation.`}
              </p>
              <div
                ref={slotsRef}
                role="radiogroup"
                aria-label="Intro call times"
                className="mt-4 grid grid-cols-3 gap-2"
              >
                {slots.map((slot) => {
                  const on = slot.id === slotId;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setSlotId(slot.id)}
                      className={`rounded-lg border px-2 py-2 text-center text-sm ${
                        on ? "border-brand bg-brand-50 text-brand" : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                      }`}
                    >
                      <span className="block font-medium">{slot.day}</span>
                      <span className="block text-xs">{slot.time}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                aria-expanded={picking}
                onClick={() => setPicking(!picking)}
                className="mt-3 text-sm font-medium text-brand hover:underline"
              >
                {picking ? "Hide calendar" : "Pick another day and time"}
              </button>
              {picking && (
                <div className="mt-3 rounded-lg border border-zinc-200 p-3">
                  <div role="group" aria-label="Day" className="grid grid-cols-5 gap-1.5">
                    {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d) => (
                      <span key={d} className="text-center text-xs font-medium text-zinc-400">
                        {d}
                      </span>
                    ))}
                    {/* Blank cells so the first day lands under its weekday. */}
                    {Array.from({ length: (calendar[0]?.weekday ?? 1) - 1 }, (_, i) => (
                      <span key={`blank-${i}`} />
                    ))}
                    {calendar.map((day) => {
                      const on = day.key === dayKey;
                      return (
                        <button
                          key={day.key}
                          type="button"
                          aria-pressed={on}
                          aria-label={day.label}
                          onClick={() => {
                            setDayKey(day.key);
                            setSlotId(null);
                          }}
                          className={`rounded-md border py-1.5 text-sm ${
                            on
                              ? "border-brand bg-brand-50 font-semibold text-brand"
                              : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                          }`}
                        >
                          {day.label.split(" ").at(-1)}
                        </button>
                      );
                    })}
                  </div>
                  <label className="mt-3 flex items-center gap-2 text-sm text-zinc-700">
                    <span className="shrink-0">Time</span>
                    <select
                      aria-label="Time"
                      disabled={!pickedDay}
                      value={pickedDay?.times.some((t) => t.id === slotId) ? slotId! : ""}
                      onChange={(e) => setSlotId(e.target.value || null)}
                      className="w-full rounded-lg border border-zinc-200 px-2 py-1.5 text-sm disabled:bg-zinc-50"
                    >
                      <option value="">{pickedDay ? "Choose a time" : "Pick a day first"}</option>
                      {pickedDay?.times.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.time}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="mt-2 text-xs text-zinc-500">
                    Weekdays, 9:00 AM to 5:00 PM New York time, up to two weeks out.
                  </p>
                </div>
              )}
              <div className="mt-4 flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-xs text-zinc-500">
                  <Video className="size-3.5" />
                  30 minutes · Video call
                </p>
                <button
                  type="button"
                  onClick={sendInvite}
                  disabled={!slotId}
                  className="flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CalendarDays className="size-4" />
                  Send Invite
                </button>
              </div>
            </>
          ) : isCompany && invited ? (
            <p role="status" className="mt-4 flex gap-2 rounded-lg bg-sky-50 p-3 text-sm text-zinc-700">
              <Clock className="size-5 shrink-0 text-sky-700" />
              <span>
                Invite sent for{" "}
                <span className="font-semibold text-zinc-900">
                  {invited.day}, {invited.time}
                </span>
                . Waiting for {counterpart.shortName} to accept.
              </span>
            </p>
          ) : invited?.status === "pending" ? (
            <div className="mt-3 rounded-lg bg-sky-50 p-3">
              <p role="status" className="flex gap-2 text-sm text-zinc-700">
                <CalendarDays className="size-5 shrink-0 text-sky-700" />
                <span>
                  {counterpart.shortName} proposed{" "}
                  <span className="font-semibold text-zinc-900">
                    {invited.day}, {invited.time}
                  </span>{" "}
                  · 30 minutes · Video call.
                </span>
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => respond("accepted")}
                  className="flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand/90"
                >
                  <CheckCircle2 className="size-4" />
                  Accept
                </button>
                <button
                  type="button"
                  onClick={() => respond("declined")}
                  className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Suggest another time
                </button>
              </div>
            </div>
          ) : invited?.status === "declined" ? (
            <p className="mt-1 flex gap-2 text-sm text-zinc-500">
              <Clock className="mt-0.5 size-4 shrink-0" />
              You asked for another time. {counterpart.shortName} will propose a new one here.
            </p>
          ) : (
            <p className="mt-1 flex gap-2 text-sm text-zinc-500">
              <Clock className="mt-0.5 size-4 shrink-0" />
              No call proposed yet. {counterpart.shortName} will propose a time here, or you can suggest one in the
              chat.
            </p>
          )}

          {canEndMatch(status) && !(status === "intro_scheduled" && callEnded) && (
            <div className="mt-4 border-t border-zinc-100 pt-3 text-sm">
              {ending ? (
                <form
                  className="flex flex-col gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!endReason) return;
                    startTransition(async () => {
                      const result = await endMatch(matchId, endReason, identity);
                      if (result.error === "role") setRoleChanged(true);
                    });
                  }}
                >
                  <label>
                    <span className="font-medium text-zinc-900">Why are you ending it?</span>
                    <select
                      value={endReason}
                      onChange={(e) => setEndReason(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="">Choose a reason</option>
                      {notFitReasons.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </label>
                  <p className="text-xs text-zinc-500">
                    {counterpart.shortName} sees the reason, and the conversation becomes read-only for both of you.
                  </p>
                  <div className="flex gap-2">
                    <button
                      disabled={!endReason}
                      className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                    >
                      End Match
                    </button>
                    <button
                      type="button"
                      onClick={() => setEnding(false)}
                      className="rounded-lg px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button type="button" onClick={() => setEnding(true)} className="text-xs text-zinc-500 hover:underline">
                  End this match
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
