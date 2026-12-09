"use client";

import { useState, type FormEvent } from "react";

export default function WhatsAppBillSender({ sessionId, initialPhone }: { sessionId: string; initialPhone?: string }) {
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean } | null>(null);

  async function sendBill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSending || !phone.trim()) return;
    setIsSending(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_whatsapp",
          session_id: sessionId,
          customer_phone: phone.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.whatsapp?.success) {
        throw new Error(data.error || "Could not send the bill on WhatsApp.");
      }
      setFeedback({ message: data.whatsapp.simulated ? "Test send completed." : "WhatsApp accepted the bill message." });
    } catch (error) {
      setFeedback({ message: error instanceof Error ? error.message : "Could not send the bill on WhatsApp.", error: true });
    } finally {
      setIsSending(false);
    }
  }

  return (
    <form onSubmit={sendBill} className="space-y-2 rounded-2xl border border-stone-200 bg-stone-50 p-3 text-xs">
      <label htmlFor="billing-whatsapp-phone" className="block font-bold text-stone-800">
        Customer’s WhatsApp number
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="billing-whatsapp-phone"
          type="tel"
          autoComplete="off"
          placeholder="98765 43210"
          aria-describedby="billing-whatsapp-phone-hint"
          value={phone}
          onChange={(event) => {
            setPhone(event.target.value);
            setFeedback(null);
          }}
          required
          disabled={isSending}
          className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900"
        />
        <button
          type="submit"
          disabled={isSending || !phone.trim()}
          className="rounded-xl bg-emerald-700 px-4 py-2.5 font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60"
        >
          {isSending ? "Sending…" : feedback && !feedback.error ? "Send Again" : "Send Bill on WhatsApp"}
        </button>
      </div>
      <p id="billing-whatsapp-phone-hint" className="text-stone-600">
        Enter a 10-digit Indian number and +91 is added automatically. Include the country code for other countries.
      </p>
      <p className="text-stone-600">Send when the customer asks to receive the bill on WhatsApp.</p>
      {feedback && (
        <p role={feedback.error ? "alert" : "status"} className={feedback.error ? "text-red-700" : "text-emerald-800"}>
          {feedback.message}
        </p>
      )}
    </form>
  );
}
