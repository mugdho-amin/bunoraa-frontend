function Block({ className }: { className: string }) {
  return <div className={`skeleton-shimmer rounded-2xl ${className}`} />;
}

/** Neutral shape: shown for every route, so it must not look like the homepage. */
export default function Loading() {
  return (
    <div className="page-shell min-h-screen py-5 lg:py-10" role="status" aria-label="Loading">
      <Block className="h-8 w-44" />
      <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 lg:gap-x-5">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className={index > 3 ? "hidden sm:block" : undefined}>
            <Block className="aspect-[4/5] w-full" />
            <Block className="mt-3 h-4 w-4/5" />
            <Block className="mt-2 h-4 w-2/5" />
          </div>
        ))}
      </div>
    </div>
  );
}
