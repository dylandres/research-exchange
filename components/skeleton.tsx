// Grey placeholder cards shown while a page's data loads, shaped like the page (build plan #12).
const Bar = ({ className }: { className: string }) => <div className={`rounded bg-zinc-200/70 ${className}`} />;

function Card({ lines = 3 }: { lines?: number }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-6">
      <Bar className="h-5 w-1/3" />
      {Array.from({ length: lines }, (_, i) => (
        <Bar key={i} className={`h-3.5 ${i % 2 ? "w-2/3" : "w-full"}`} />
      ))}
    </div>
  );
}

// "list": stacked cards. "split": a wide column and a narrow one (detail pages and forms).
export function PageSkeleton({ label, layout = "list" }: { label: string; layout?: "list" | "split" }) {
  return (
    <div role="status" aria-label={label} className="animate-pulse">
      {layout === "list" ? (
        <div className="flex max-w-4xl flex-col gap-4">
          <Card lines={2} />
          <Card />
          <Card />
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="flex flex-col gap-6">
            <Card lines={4} />
            <Card lines={5} />
          </div>
          <div className="flex flex-col gap-6">
            <Card lines={6} />
          </div>
        </div>
      )}
    </div>
  );
}
