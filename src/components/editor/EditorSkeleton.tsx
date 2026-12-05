/** Placeholder shown while a design loads: the editor's layout as soft pulsing blocks. */
export default function EditorSkeleton() {
  const bar = "rounded-md bg-[#e7e5ef]";
  return (
    <div className="flex h-screen animate-pulse flex-col overflow-hidden bg-[#f1f0f6]" aria-busy="true" aria-label="Loading design">
      {/* top bar */}
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-[#e7e5ef] bg-white px-4">
        <div className={`${bar} h-8 w-8`} />
        <div className={`${bar} h-5 w-24`} />
        <div className="flex-1" />
        <div className={`${bar} h-8 w-28`} />
        <div className={`${bar} h-8 w-20`} />
        <div className="h-8 w-24 rounded-md bg-[#7c5cff]/30" />
      </div>
      <div className="flex min-h-0 flex-1">
        {/* left rail + panel */}
        <div className="hidden w-[76px] shrink-0 flex-col items-center gap-3 bg-[#14121f] py-4 md:flex">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-12 w-12 rounded-lg bg-white/10" />)}
        </div>
        <div className="hidden w-[320px] shrink-0 border-r border-[#e7e5ef] bg-white p-4 md:block">
          <div className={`${bar} mb-4 h-4 w-28`} />
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 6 }, (_, i) => <div key={i} className={`${bar} aspect-square`} />)}
          </div>
        </div>
        {/* canvas */}
        <div className="flex min-w-0 flex-1 items-center justify-center p-8">
          <div className="aspect-square h-[min(70vh,70vw)] max-h-full rounded-sm bg-white shadow-sm" />
        </div>
        {/* right panel */}
        <div className="hidden w-[300px] shrink-0 border-l border-[#e7e5ef] bg-white p-4 lg:block">
          <div className={`${bar} mb-4 h-4 w-20`} />
          <div className={`${bar} mb-3 h-9 w-full`} />
          <div className={`${bar} mb-3 h-9 w-full`} />
          <div className={`${bar} h-9 w-2/3`} />
        </div>
      </div>
      {/* bottom bar */}
      <div className="h-11 shrink-0 border-t border-[#e7e5ef] bg-white" />
    </div>
  );
}
