import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BrandLogo from "@/components/BrandLogo";
import PublicInvoiceActions from "@/components/PublicInvoiceActions";
import { getInvoiceByPublicToken } from "@/lib/mongo-store";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const result = await getInvoiceByPublicToken(token);
  if (!result) return { title: "Bill | Z CAFE & RESTRO" };
  return {
    title: `Bill ${result.invoice.invoice_number} | Z CAFE & RESTRO`,
    description: `Tax Invoice for ${result.invoice.table_number} at Z CAFE & RESTRO`,
  };
}

export default async function PublicInvoicePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const result = await getInvoiceByPublicToken(token);
  if (!result) notFound();

  const { invoice, settings, payment } = result;
  return (
    <main className="mx-auto min-h-screen max-w-2xl bg-[#fff8f1] p-4 sm:p-8">
      <section className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
        <div className="bg-[#141210] px-5 py-5 text-white border-b-4 border-[#ff7a00] sm:px-8">
          <div className="flex flex-col items-center text-center gap-2">
            <BrandLogo
              name="Z CAFE & RESTRO"
              subtitle="Good Food • Great Vibes • Together"
              href={null}
              inverse
              size="md"
            />
            <p className="mt-1 text-xs text-stone-300">
              {settings.address || "First Floor, Z CAFE & RESTRO, Beur Jail Road, Anisabad, Patna, Bihar 800002"}
            </p>
            <p className="text-[11px] text-amber-300/90">
              Phone: {settings.phone || "+91 88093 61802"} • GSTIN: {settings.gst_number || "10KZPPK2402C1ZU"}
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-stone-300 pb-4 text-sm text-stone-700">
            <span><strong>Bill:</strong> {invoice.invoice_number}</span>
            <span><strong>Table:</strong> {invoice.table_number}</span>
            <span>
              {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(
                new Date(invoice.generated_at),
              )}
            </span>
          </div>

          {payment && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Paid via {payment.method.toUpperCase()}
            </div>
          )}

          <div className="mt-3 border-y border-stone-200 py-2">
            {(invoice.items || []).map((item, index) => (
              <div key={`${item.item_name}-${index}`} className="flex justify-between gap-4 py-3 text-sm">
                <span className="min-w-0 text-stone-800">
                  {item.item_name} <span className="text-stone-500">× {item.quantity}</span>
                </span>
                <span className="shrink-0 font-semibold text-stone-900">₹{item.line_total.toFixed(2)}</span>
              </div>
            ))}
          </div>

          <div className="ml-auto mt-4 max-w-xs space-y-2 text-sm text-stone-700">
            <div className="flex justify-between"><span>Subtotal</span><span>₹{invoice.subtotal.toFixed(2)}</span></div>
            <div className="flex justify-between"><span>Tax</span><span>₹{invoice.tax.toFixed(2)}</span></div>
            {invoice.discount > 0 && (
              <div className="flex justify-between text-rose-700">
                <span>Discount</span>
                <span>−₹{invoice.discount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-dashed border-stone-300 pt-3 text-base font-black text-stone-900">
              <span>Total</span>
              <span className="text-[#ff7a00]">₹{invoice.grand_total.toFixed(2)}</span>
            </div>
          </div>

          <PublicInvoiceActions
            token={token}
            invoiceNumber={invoice.invoice_number}
            grandTotal={invoice.grand_total}
          />

          <p className="mt-6 text-center text-xs text-stone-500">
            {settings.invoice_footer || "Thank you for dining at Z CAFE & RESTRO! We hope to serve you again soon."}
          </p>
        </div>
      </section>
    </main>
  );
}
