"use client";

import { useState, useTransition } from "react";
import { RotateCcw } from "lucide-react";
import { resetDemo, setDemoMode } from "@/app/actions";

// Reset asks once more before deleting, so a stray click mid-demo doesn't wipe the walkthrough.
export function DemoBannerControls() {
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex items-center gap-2">
      {done && (
        <span role="status" className="text-xs font-medium text-amber-900">
          Demo reset
        </span>
      )}
      {confirming ? (
        <>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                await resetDemo();
                setConfirming(false);
                setDone(true);
              })
            }
            className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
          >
            {pending ? "Resetting..." : "Yes, reset"}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="rounded-lg px-2 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
          >
            Cancel
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => {
            setDone(false);
            setConfirming(true);
          }}
          className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
        >
          <RotateCcw className="size-3.5" />
          Reset demo
        </button>
      )}
      <form action={setDemoMode}>
        <input type="hidden" name="demo" value="off" />
        <button type="submit" className="rounded-lg px-2 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100">
          Exit demo mode
        </button>
      </form>
    </div>
  );
}
