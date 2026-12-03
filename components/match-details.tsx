"use client";

import { useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import { CalendarDays, CheckCircle2, FileText, FlaskConical, Lock, Send, Video } from "lucide-react";
import { sendIntroInvite, sendMessage } from "@/app/actions";
import type { Lab, Role } from "@/lib/demo-data";
import { StepList } from "@/components/collaboration-steps";

export type ChatMessage = { id: string; from: Role; body: string; date?: string; time: string };
export type Slot = { id: string; day: string; time: string };

type Props = {
  matchId: string;
  lab: Lab;
  score: number;
  shortName: string; // e.g. "Dr. Morgan"
  messages: ChatMessage[];
  slots: Slot[];
  invite: Slot | null; // the latest invite already sent, if any
  steps: { title: string; description: string }[];
  // The "Why this is a strong match" card (server-rendered content).
  children?: ReactNode;
};

const quickReplies = ["Propose an intro call", "Ask about approach", "Explain data access"];

export function MatchDetails({
  matchId,
  lab,
  score,
  shortName,
  messages,
  slots,
  invite,
  steps,
  children,
}: Props) {
  // Saved messages and invites come from the server; new ones show right away while they save.
  const [chat, addMessage] = useOptimistic(messages, (list: ChatMessage[], body: string) => [
    ...list,
    { id: `pending-${list.length}`, from: "company" as const, body, time: "Sending..." },
  ]);
  const [invited, setOptimisticInvite] = useOptimistic(invite);
  const [, startTransition] = useTransition();
  const [draft, setDraft] = useState("");
  const [slotId, setSlotId] = useState<string | null>(null);
  const slotsRef = useRef<HTMLDivElement>(null);

  const send = (body: string) => {
    const text = body.trim();
    if (!text) return;
    setDraft("");
    startTransition(async () => {
      addMessage(text);
      await sendMessage(matchId, text);
    });
  };

  const sendInvite = () => {
    const slot = slots.find((s) => s.id === slotId);
    if (!slot) return;
    startTransition(async () => {
      setOptimisticInvite(slot);
      addMessage(`Intro call invite: ${slot.day}, ${slot.time} · 30 minutes · Video call`);
      await sendIntroInvite(matchId, slot.id);
    });
  };

  const stepsWithStatus = steps.map((step, i) =>
    i === 0
      ? { ...step, description: invited ? `Invite sent for ${invited.day}, ${invited.time}` : "Not scheduled yet" }
      : step,
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex min-w-0 flex-col gap-6">
        <section className="rounded-xl border border-zinc-200 bg-white p-6">
          <div className="flex flex-col gap-5 sm:flex-row">
            <span className="flex size-24 shrink-0 items-center justify-center rounded-lg bg-brand-50">
              <FlaskConical className="size-10 text-brand" />
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start gap-2">
                <h2 className="flex-1 text-lg font-semibold text-zinc-900">{lab.name}</h2>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                  {score}% match
                </span>
              </div>
              <p className="text-sm font-medium text-zinc-700">{lab.lead}</p>
              <p className="text-sm text-zinc-500">{lab.leadTitle}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {lab.areas.map((area) => (
                  <span key={area} className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs text-brand">
                    {area}
                  </span>
                ))}
              </div>
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                <span className="size-1.5 rounded-full bg-emerald-600" />
                Interested in your challenge
              </p>
            </div>

            <div className="flex shrink-0 flex-col gap-2 sm:w-40">
              <button
                type="button"
                onClick={() => {
                  slotsRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                  slotsRef.current?.querySelector("button")?.focus({ preventScroll: true });
                }}
                className="flex items-center justify-center gap-2 rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand/90"
              >
                <CalendarDays className="size-4" />
                Schedule Intro Call
              </button>
              <NotBuilt icon={<FileText className="size-4" />}>Send NDA</NotBuilt>
              <NotBuilt>View Lab Profile</NotBuilt>
            </div>
          </div>

          <StepList steps={stepsWithStatus} className="mt-6 border-t border-zinc-100 pt-6" />
        </section>

        {children}
      </div>

      <div className="flex min-w-0 flex-col gap-6">
        <section className="flex flex-col rounded-xl border border-zinc-200 bg-white">
          <div className="flex items-center gap-3 border-b border-zinc-100 p-4">
            <span className="flex size-9 items-center justify-center rounded-full bg-zinc-800 text-sm font-semibold text-white">
              {lab.lead.replace("Dr. ", "").split(" ").map((w) => w[0]).join("")}
            </span>
            <div className="min-w-0 flex-1 text-sm leading-tight">
              <p className="font-medium text-zinc-900">{lab.lead}</p>
              <p className="text-xs text-zinc-500">
                {lab.name} · {lab.responseTime}
              </p>
            </div>
            <span className="flex items-center gap-1.5 text-xs text-emerald-700">
              <span className="size-1.5 rounded-full bg-emerald-600" />
              Online
            </span>
          </div>

          <div className="flex flex-col gap-3 p-4">
            <p className="self-center rounded-full bg-emerald-50 px-3 py-1 text-xs text-emerald-700">
              {shortName} expressed interest in your challenge
            </p>
            {chat.map((m) => (
              <div key={m.id} className="flex flex-col gap-1">
                {m.date && (
                  <p className="my-1 text-center text-xs font-medium uppercase tracking-wide text-zinc-400">
                    {m.date}
                  </p>
                )}
                <p
                  className={`max-w-[85%] whitespace-pre-line rounded-xl px-3.5 py-2.5 text-sm ${
                    m.from === "company"
                      ? "self-end bg-brand text-white"
                      : "self-start bg-zinc-100 text-zinc-800"
                  }`}
                >
                  {m.body}
                </p>
                <p className={`text-xs text-zinc-400 ${m.from === "company" ? "self-end" : ""}`}>
                  {m.time}
                </p>
              </div>
            ))}
          </div>

          <form
            className="mt-auto border-t border-zinc-100 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              send(draft);
            }}
          >
            <div className="flex flex-wrap gap-2">
              {quickReplies.map((reply) => (
                <button
                  key={reply}
                  type="button"
                  onClick={() => setDraft(reply)}
                  className="rounded-full border border-zinc-200 px-2.5 py-1 text-xs text-zinc-700 hover:bg-zinc-50"
                >
                  {reply}
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-end gap-2">
              <label className="flex-1">
                <span className="sr-only">Message</span>
                <textarea
                  rows={2}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send(draft);
                    }
                  }}
                  placeholder={`Write a message to ${shortName}...`}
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
              Keep messages to the problem statement. Share data only after an NDA is signed.
            </p>
          </form>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-4">
          <h2 className="font-semibold text-zinc-900">Propose an intro call</h2>
          <p className="mt-0.5 text-sm text-zinc-500">
            Pick a time. {shortName} gets an invite in this conversation.
          </p>

          {invited ? (
            <p role="status" className="mt-4 flex gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-zinc-700">
              <CheckCircle2 className="size-5 shrink-0 fill-emerald-600 text-white" />
              <span>
                Invite sent for{" "}
                <span className="font-semibold text-zinc-900">
                  {invited.day}, {invited.time}
                </span>
                . You&apos;ll see {shortName}&apos;s reply in the chat.
              </span>
            </p>
          ) : (
            <>
              <div ref={slotsRef} role="radiogroup" aria-label="Intro call times" className="mt-4 grid grid-cols-3 gap-2">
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
          )}
        </section>
      </div>
    </div>
  );
}

function NotBuilt({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <span
      title="Not built yet"
      className="flex cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-400"
    >
      {icon}
      {children}
    </span>
  );
}
