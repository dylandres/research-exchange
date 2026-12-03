// Quick replies under the chat box (build plan #12d). Each button fills in a full, editable
// draft written for this match, instead of pasting its own label. Pure, so it's unit-tested
// (lib/quick-replies.test.ts).
import type { Role } from "@/lib/demo-data";
import type { CallStatus } from "@/lib/pipeline";

export type ReplyContext = {
  viewer: Role;
  to: string; // how to address the other person: "Dr. Morgan", "Dylan"
  challengeTitle: string;
  constraints: string[]; // what the company said about the data and the project
  relevantWork: string[]; // the lab's (used when the lab writes)
  invite: { when: string; status: CallStatus } | null; // the latest intro-call invite
  callDone?: boolean; // the intro call has happened (build plan #16 part A)
};

// `pickTime` asks the page to open the intro-call time picker as well.
export type QuickReply = { label: string; text: string; pickTime?: boolean };

const list = (items: string[]) => items.map((item) => item.replace(/\.$/, "")).join("; ");

export function quickReplies(ctx: ReplyContext): QuickReply[] {
  const { to, challengeTitle, invite } = ctx;
  const quoted = `"${challengeTitle.replace(/\?$/, "")}"`;

  if (ctx.viewer === "company") {
    const call: QuickReply = ctx.callDone
      ? {
          label: "Follow up on the call",
          text: `Thanks for the call, ${to}. To get to a scope, could you send a short outline of your approach and the first milestones?`,
        }
      : invite?.status === "accepted"
        ? {
            label: "Share a call agenda",
            text: `Looking forward to our call on ${invite.when}, ${to}. I'd suggest we cover where we are today, how your lab would approach it, and what data access would look like.`,
          }
        : invite?.status === "pending"
          ? {
              label: "Check on the invite",
              text: `Hi ${to}, just checking whether ${invite.when} works for the intro call. Happy to find another time if not.`,
            }
          : {
              label: "Propose an intro call",
              text: `Hi ${to}, would you have 30 minutes for an intro call in the next few days? I'm sending a few times below; let me know if none of them work.`,
              pickTime: true,
            };
    return [
      call,
      {
        label: "Ask about approach",
        text: `Hi ${to}, how would your lab approach ${quoted}? What would the first few weeks look like, and what would you need from us to get started?`,
      },
      {
        label: "Explain data access",
        text: ctx.constraints.length
          ? `Here's what we can share for now, ${to}: ${list(ctx.constraints)}. Detailed data stays with us until an NDA is signed; after that we can set up access for your team.`
          : `Hi ${to}, detailed data stays with us until an NDA is signed; after that we can set up access for your team.`,
      },
    ];
  }

  const call: QuickReply = ctx.callDone
    ? {
        label: "Follow up on the call",
        text: `Thanks for the call, ${to}. I'll draft a short outline of our approach and the first milestones. Which data would we start with?`,
      }
    : invite?.status === "accepted"
      ? {
          label: "Prepare for the call",
          text: `Looking forward to our call on ${invite.when}, ${to}. Before then, could you send any example cases or metrics you'd like us to look at?`,
        }
      : invite?.status === "pending"
        ? {
            label: "Confirm the intro call",
            text: `Thanks, ${to}. ${invite.when} works for me, and I'm looking forward to it.`,
          }
        : {
            label: "Suggest a call",
            text: `Hi ${to}, would a 30-minute intro call work? Could you propose a few times that suit you?`,
          };
  return [
    {
      label: "Share relevant work",
      text: ctx.relevantWork.length
        ? `Hi ${to}, here's some of our related work: ${list(ctx.relevantWork.slice(0, 2))}. Happy to walk you through it.`
        : `Hi ${to}, we've worked on similar problems and would be glad to share examples on a call.`,
    },
    {
      label: "Ask about the data",
      text: `Hi ${to}, to think about ${quoted}, it would help to know more about the data: roughly how much there is, how it's labeled, and where it needs to stay. No need to share any of it before an NDA.`,
    },
    call,
  ];
}
