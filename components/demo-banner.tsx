import { isDemo } from "@/lib/role";
import { DemoBannerControls } from "@/components/demo-banner-controls";

// Shown on every page while demo mode is on (build plan #4).
export async function DemoBanner() {
  if (!(await isDemo())) return null;
  return (
    <div
      role="region"
      aria-label="Demo mode"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 md:px-8"
    >
      <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-white">
        Demo
      </span>
      <p className="flex-1">Everything you do now can be undone with Reset demo. Real activity isn&apos;t touched.</p>
      <DemoBannerControls />
    </div>
  );
}
