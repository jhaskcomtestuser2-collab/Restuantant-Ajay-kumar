export default function Loading() {
  return (
    <div className="app-shell flex min-h-screen flex-col items-center justify-center p-6 text-center" role="status" aria-live="polite">
      <div className="mb-4 h-14 w-14 animate-spin rounded-full border-4 border-stone-200 border-t-[#ff7a00]" aria-hidden="true" />
      <h2 className="text-lg font-black text-[#242424] tracking-tight">
        Connecting to Table Menu...
      </h2>
      <p className="text-stone-500 text-xs mt-1">Preparing your live table menu</p>
    </div>
  );
}
