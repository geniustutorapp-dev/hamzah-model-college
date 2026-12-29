// Shown the instant a dashboard link is tapped, so the old page never lingers on screen.
export default function Loading() {
  return (
    <div className="min-h-screen bg-stone-50" role="status" aria-label="Loading">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-4 sm:px-8">
          <div className="h-9 w-9 animate-pulse rounded-full bg-slate-200" />
          <div className="h-4 w-44 animate-pulse rounded bg-slate-200" />
        </div>
        <div className="h-1 bg-[#c9a227]" />
      </div>
      <div className="mx-auto max-w-5xl space-y-5 px-5 py-12 sm:px-8">
        <div className="h-8 w-2/3 max-w-md animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-1/2 max-w-sm animate-pulse rounded bg-slate-200" />
        <div className="grid gap-4 pt-6 sm:grid-cols-2">
          <div className="h-20 animate-pulse rounded border border-slate-200 bg-white" />
          <div className="h-20 animate-pulse rounded border border-slate-200 bg-white" />
          <div className="h-20 animate-pulse rounded border border-slate-200 bg-white" />
          <div className="h-20 animate-pulse rounded border border-slate-200 bg-white" />
        </div>
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}
