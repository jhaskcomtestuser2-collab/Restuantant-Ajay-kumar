import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms & Conditions | Z CAFE & RESTRO",
  description:
    "Terms and conditions for dining at Z Cafe & Restro, including QR ordering, billing, event bookings, and use of Meta (WhatsApp) for invoices.",
};

export default function TermsAndConditionsPage() {
  const lastUpdated = "21 November 2026";
  const businessName = "Z CAFE & RESTRO";
  const address =
    "First Floor, Harnichak More Beure, Jail Road, Anisabad, Patna, Bihar 800002";
  const phone = "+91 70332 30579";
  const whatsapp = "+91 88093 61802";
  const email = "contact@zcaferestro.in";

  return (
    <main className="min-h-screen bg-[#fffaf5]">
      {/* Header */}
      <header className="border-b border-orange-100 bg-white px-4 py-5 sm:px-6">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-black text-[#44382f] hover:text-[#ff7a00]"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
            Back to {businessName}
          </Link>
        </div>
      </header>

      <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-8">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#c55c00]">
            Legal
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-[#1f1b17] sm:text-4xl">
            Terms & Conditions
          </h1>
          <p className="mt-3 text-sm text-[#776b61]">
            Last updated: {lastUpdated}
          </p>
        </div>

        <div className="prose-policy space-y-8 text-sm leading-7 text-[#4a4039]">
          {/* 1 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              1. Acceptance of Terms
            </h2>
            <p>
              By dining at <strong>{businessName}</strong>, using our QR-based
              digital menu, placing orders, or using any of our services, you
              agree to be bound by these Terms & Conditions. If you do not agree
              with any part of these terms, please inform our staff before
              placing your order.
            </p>
          </section>

          {/* 2 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              2. Dining & Ordering
            </h2>
            <ul className="ml-5 mt-2 list-disc space-y-1.5">
              <li>
                Our restaurant operates a <strong>dine-in</strong> model. Orders
                are placed by scanning the QR code on your table with your
                smartphone.
              </li>
              <li>
                All orders placed through the QR system are subject to
                acceptance by our restaurant manager. We reserve the right to
                reject or modify orders based on availability.
              </li>
              <li>
                Menu items, prices, and availability may change without prior
                notice. Prices displayed on the digital menu are inclusive of
                applicable taxes unless stated otherwise.
              </li>
              <li>
                Special dietary requests or instructions can be mentioned during
                ordering but cannot always be guaranteed depending on kitchen
                feasibility.
              </li>
              <li>
                Once an order is accepted and sent to the kitchen, it
                cannot be cancelled or refunded.
              </li>
            </ul>
          </section>

          {/* 3 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              3. Payment & Billing
            </h2>
            <ul className="ml-5 mt-2 list-disc space-y-1.5">
              <li>
                Payment is to be made at the restaurant after your meal.
                Currently, we accept <strong>cash</strong> and{" "}
                <strong>UPI payments</strong>.
              </li>
              <li>
                Your final bill will include all accepted orders during your
                table session, applicable GST, and any service charges as
                displayed.
              </li>
              <li>
                Coupons or discount codes, if applicable, must be presented
                before the bill is generated. Discounts cannot be applied after
                payment.
              </li>
              <li>
                All prices are in Indian Rupees (₹). GST and other applicable
                taxes are charged as per government regulations.
              </li>
            </ul>
          </section>

          {/* 4 — Meta / WhatsApp for Billing */}
          <section className="rounded-2xl border border-orange-200 bg-[#fff3e8] p-5 sm:p-6">
            <h2 className="text-lg font-black text-[#1f1b17]">
              4. Digital Bills via Meta (WhatsApp)
            </h2>
            <p className="mt-2">
              We offer the convenience of receiving your dining bill or invoice
              digitally through <strong>Meta&apos;s WhatsApp</strong> platform:
            </p>
            <ul className="ml-5 mt-2 list-disc space-y-1.5">
              <li>
                Upon your request, our staff will send your itemized
                bill/invoice to your WhatsApp number.
              </li>
              <li>
                By providing your WhatsApp number for this purpose, you consent
                to receiving the bill via Meta&apos;s WhatsApp messaging
                service.
              </li>
              <li>
                The digital bill is provided as a convenience and carries the
                same validity as the printed receipt.
              </li>
              <li>
                We are not responsible for any delays or failures in WhatsApp
                message delivery caused by Meta&apos;s platform, your network
                connectivity, or your device settings.
              </li>
              <li>
                Your WhatsApp number is used only for bill delivery and not for
                promotional messaging unless you explicitly opt in.
              </li>
              <li>
                Your use of WhatsApp is governed by{" "}
                <a
                  href="https://www.whatsapp.com/legal/terms-of-service"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#c55c00] underline hover:text-[#ff7a00]"
                >
                  WhatsApp&apos;s Terms of Service
                </a>{" "}
                and{" "}
                <a
                  href="https://www.whatsapp.com/legal/privacy-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#c55c00] underline hover:text-[#ff7a00]"
                >
                  WhatsApp&apos;s Privacy Policy
                </a>
                .
              </li>
            </ul>
          </section>

          {/* 5 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              5. Table & QR Code Usage
            </h2>
            <ul className="ml-5 mt-2 list-disc space-y-1.5">
              <li>
                Each table has a unique QR code. Please scan the QR code on your
                assigned table only.
              </li>
              <li>
                Do not tamper with, remove, damage, or photograph QR codes for
                misuse. Any fraudulent use of QR codes may result in denial of
                service.
              </li>
              <li>
                A dining session is created when you place your first order and
                remains active until your bill is settled.
              </li>
            </ul>
          </section>

          {/* 6 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              6. Event Bookings & Pre-bookings
            </h2>
            <ul className="ml-5 mt-2 list-disc space-y-1.5">
              <li>
                Event bookings (birthdays, anniversaries, ring ceremonies, etc.)
                are subject to availability and confirmation by our team.
              </li>
              <li>
                A minimum advance notice of <strong>24 hours</strong> is
                required for event bookings.
              </li>
              <li>
                Decoration packages, menu selection, and pricing will be
                discussed and confirmed separately. Concept images on our
                website are for illustration purposes only; actual décor may
                vary.
              </li>
              <li>
                Cancellations or changes to event bookings should be communicated
                at least 12 hours in advance. Late cancellations may incur
                charges for arrangements already made.
              </li>
            </ul>
          </section>

          {/* 7 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              7. Restaurant Conduct
            </h2>
            <ul className="ml-5 mt-2 list-disc space-y-1.5">
              <li>
                Guests are expected to maintain appropriate behaviour and respect
                for other diners and staff.
              </li>
              <li>
                We reserve the right to refuse service to anyone for any reason,
                including but not limited to disruptive behaviour, intoxication,
                or violation of these terms.
              </li>
              <li>
                Outside food and beverages are not allowed inside the restaurant
                premises.
              </li>
              <li>
                Smoking is strictly prohibited inside the restaurant as per
                Indian law (COTPA 2003).
              </li>
            </ul>
          </section>

          {/* 8 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              8. Intellectual Property
            </h2>
            <p>
              All content on our website and digital menu — including the{" "}
              {businessName} logo, branding, food images (both photographed and
              AI-generated), text, and design — is the property of{" "}
              {businessName} and may not be reproduced, copied, or used without
              our written permission.
            </p>
          </section>

          {/* 9 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              9. Limitation of Liability
            </h2>
            <ul className="ml-5 mt-2 list-disc space-y-1.5">
              <li>
                {businessName} is not liable for any allergic reactions arising
                from food consumed if the guest fails to inform our staff of
                specific allergies before ordering.
              </li>
              <li>
                We are not responsible for any loss or damage to personal
                belongings left at the restaurant.
              </li>
              <li>
                Our liability for any claim arising out of or related to these
                terms shall not exceed the amount paid by you for the specific
                meal in question.
              </li>
            </ul>
          </section>

          {/* 10 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              10. Privacy
            </h2>
            <p>
              Your privacy matters to us. Please refer to our{" "}
              <Link
                href="/privacy-policy"
                className="font-bold text-[#c55c00] underline hover:text-[#ff7a00]"
              >
                Privacy Policy
              </Link>{" "}
              for detailed information on how we collect, use, and protect your
              personal data, including our use of Meta (WhatsApp) for delivering
              bills and invoices.
            </p>
          </section>

          {/* 11 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              11. Changes to These Terms
            </h2>
            <p>
              We may update these Terms & Conditions from time to time. Changes
              take effect immediately upon posting on this page. Continued use
              of our services after changes are posted constitutes your
              acceptance of the updated terms.
            </p>
          </section>

          {/* 12 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              12. Governing Law & Disputes
            </h2>
            <p>
              These Terms & Conditions are governed by and construed in
              accordance with the laws of India. Any disputes arising from these
              terms shall be subject to the exclusive jurisdiction of the courts
              in Patna, Bihar, India.
            </p>
          </section>

          {/* 13 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              13. Contact Us
            </h2>
            <p>
              For any questions about these Terms & Conditions, please reach out
              to us:
            </p>
            <ul className="ml-5 mt-2 list-disc space-y-1.5">
              <li>
                <strong>Address:</strong> {address}
              </li>
              <li>
                <strong>Phone:</strong>{" "}
                <a href={`tel:${phone.replace(/\s/g, "")}`} className="font-bold text-[#c55c00] hover:underline">
                  {phone}
                </a>
              </li>
              <li>
                <strong>WhatsApp:</strong>{" "}
                <a href={`https://wa.me/${whatsapp.replace(/[\s+]/g, "")}`} target="_blank" rel="noopener noreferrer" className="font-bold text-emerald-700 hover:underline">
                  {whatsapp}
                </a>
              </li>
              <li>
                <strong>Email:</strong>{" "}
                <a href={`mailto:${email}`} className="font-bold text-[#c55c00] hover:underline">
                  {email}
                </a>
              </li>
            </ul>
          </section>
        </div>

        <div className="mt-10 flex flex-wrap gap-3 border-t border-orange-100 pt-6">
          <Link
            href="/privacy-policy"
            className="inline-flex min-h-11 items-center rounded-full border border-[#e4d8cd] bg-white px-5 text-xs font-black text-[#44382f] hover:border-[#ff7a00] hover:text-[#c55c00]"
          >
            Privacy Policy →
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-full bg-[#ff7a00] px-5 text-xs font-black text-white hover:bg-[#e66e00]"
          >
            Back to Home
          </Link>
        </div>
      </article>
    </main>
  );
}
