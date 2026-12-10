/** Soft pulsing placeholders shown in the shape of what is about to appear. */
const block = "rounded-md bg-[#e7e5ef]";

/** A grid of square tiles, e.g. icons or photos on their way. */
export function TileSkeleton({ count, className }: { count: number; className: string }) {
  return (
    <div className={`grid animate-pulse gap-2 ${className}`} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`${block} aspect-square`} />
      ))}
    </div>
  );
}

/** Design cards on the home page: preview, name and size line. */
export function DesignGridSkeleton() {
  return (
    <div className="grid animate-pulse grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5" aria-busy="true" aria-label="Loading your designs">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i}>
          <div className={`${block} aspect-square rounded-xl`} />
          <div className={`${block} mt-2 h-4 w-3/4`} />
          <div className={`${block} mt-1.5 h-3 w-1/2`} />
        </div>
      ))}
    </div>
  );
}

/** A shared design being opened: header and the page. */
export function SharedSkeleton() {
  return (
    <div className="flex h-screen animate-pulse flex-col bg-[#f1f0f6]" aria-busy="true" aria-label="Opening shared design">
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-[#e7e5ef] bg-white px-4">
        <div className={`${block} h-8 w-8`} />
        <div className={`${block} h-5 w-40`} />
        <div className="flex-1" />
        <div className="h-9 w-32 rounded-md bg-[#7c5cff]/30" />
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-8">
        <div className="aspect-square h-[min(70vh,80vw)] max-h-full rounded-sm bg-white shadow-sm" />
      </div>
    </div>
  );
}
