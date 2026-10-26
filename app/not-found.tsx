import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";

export default function NotFound() {
  return (
    <main className="app-shell flex min-h-screen items-center justify-center px-6">
      <div className="surface-card w-full max-w-lg p-8 text-center sm:p-12">
        <BrandLogo size="lg" className="justify-center mb-6" />
        <p className="eyebrow mt-6">Page not found</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight">That page isn’t part of the workspace.</h1>
        <p className="mt-3 text-sm leading-6 text-[#858585]">Use one of these paths to get back to Z CAFE &amp; RESTRO.</p>
        <div className="mt-7 grid gap-3 sm:grid-cols-3">
          <Link href="/admin" className="primary-button px-4 text-sm">Admin home</Link>
          <Link href="/" className="secondary-button px-4 text-sm">Café &amp; Menu</Link>
          <Link href="/kitchen" className="secondary-button px-4 text-sm">Kitchen display</Link>
        </div>
      </div>
    </main>
  );
}
