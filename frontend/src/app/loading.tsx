export default function Loading() {
  return (
    <div className="container py-16 space-y-4">
      <div className="skeleton h-10 w-1/3" />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="card p-0 overflow-hidden">
            <div className="aspect-[4/3] skeleton" />
            <div className="p-4 space-y-2">
              <div className="h-4 w-3/4 skeleton" />
              <div className="h-3 w-1/2 skeleton" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
