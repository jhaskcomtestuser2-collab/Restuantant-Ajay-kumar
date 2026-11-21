import { notFound } from "next/navigation";
import { getInvoiceByPublicToken } from "@/lib/mongo-store";

export const dynamic = "force-dynamic";

export default async function PublicInvoicePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const result = await getInvoiceByPublicToken(token);
  if (!result) notFound();

  const { invoice, settings } = result;
  return (
    <main className="mx-auto min-h-screen max-w-2xl bg-stone-50 p-4 sm:p-8">
      <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-8">
        <header className="border-b border-dashed border-stone-300 pb-5 text-center">
          <h1 className="text-xl font-black text-stone-900">{settings.name || settings.hotel_name}</h1>
          <p className="mt-1 text-sm text-stone-600">{settings.address}</p>
          <p className="mt-1 text-xs text-stone-500">GSTIN: {settings.gst_number || "—"}</p>
        </header>
        <div className="flex flex-wrap justify-between gap-3 py-4 text-sm text-stone-700">
          <span><strong>Bill:</strong> {invoice.invoice_number}</span>
          <span><strong>Table:</strong> {invoice.table_number}</span>
          <span>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(invoice.generated_at))}</span>
        </div>
        <div className="border-y border-stone-200 py-2">
          {(invoice.items || []).map((item, index) => (
            <div key={`${item.item_name}-${index}`} className="flex justify-between gap-4 py-3 text-sm">
              <span className="min-w-0 text-stone-800">{item.item_name} <span className="text-stone-500">× {item.quantity}</span></span>
              <span className="shrink-0 font-semibold text-stone-900">₹{item.line_total.toFixed(2)}</span>
            </div>
          ))}
        </div>
        <div className="ml-auto mt-4 max-w-xs space-y-2 text-sm text-stone-700">
          <div className="flex justify-between"><span>Subtotal</span><span>₹{invoice.subtotal.toFixed(2)}</span></div>
          <div className="flex justify-between"><span>Tax</span><span>₹{invoice.tax.toFixed(2)}</span></div>
          {invoice.discount > 0 && <div className="flex justify-between"><span>Discount</span><span>−₹{invoice.discount.toFixed(2)}</span></div>}
          <div className="flex justify-between border-t border-dashed border-stone-300 pt-3 text-base font-black text-stone-900"><span>Total</span><span>₹{invoice.grand_total.toFixed(2)}</span></div>
        </div>
        {invoice.pdf_url && <a href={invoice.pdf_url} target="_blank" rel="noreferrer" className="mt-6 flex min-h-11 items-center justify-center rounded-xl bg-[#ff7a00] px-4 text-sm font-bold text-white hover:bg-[#e96f00]">Download bill</a>}
        <p className="mt-6 text-center text-xs text-stone-500">{settings.invoice_footer || "Thank you for dining with us."}</p>
      </section>
    </main>
  );
}
