/** Spinning ring in the middle of the screen while a page loads. */
export function CenterSpinner({ routeLoading = false }: { routeLoading?: boolean }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      // loading.tsx marks its spinner so the navigation spinner stands down and only one shows.
      data-route-loading={routeLoading ? '' : undefined}
      className={`pointer-events-none fixed inset-0 z-[90] grid place-items-center ${routeLoading ? '' : 'nav-spinner'}`}
    >
      <div className="grid h-20 w-20 place-items-center rounded-full bg-white/90 shadow-[0_10px_40px_-10px_rgba(25,40,55,0.35)] ring-1 ring-black/5 backdrop-blur-sm">
        <span aria-hidden className="h-10 w-10 animate-spin rounded-full border-[3px] border-accent/15 border-t-accent" />
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}
