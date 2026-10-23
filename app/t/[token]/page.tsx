import { Suspense } from "react";
import CustomerTableMenu from "./CustomerTableMenu";

// Route segment configurations to satisfy Next.js dynamic prerender requirements
export const dynamic = "force-dynamic";

function TableMenuLoadingFallback() {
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

async function TableMenuContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <CustomerTableMenu token={token} />;
}

export default function CustomerTableMenuPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense fallback={<TableMenuLoadingFallback />}>
      <TableMenuContent params={params} />
    </Suspense>
  );
}
