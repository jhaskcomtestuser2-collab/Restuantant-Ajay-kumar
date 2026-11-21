import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | Z CAFE & RESTRO",
  description:
    "Privacy policy of Z Cafe & Restro — how we collect, use, and protect your personal information, including our use of Meta (WhatsApp) for billing and invoices.",
};

export default function PrivacyPolicyPage() {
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
            Privacy Policy
          </h1>
          <p className="mt-3 text-sm text-[#776b61]">
            Last updated: {lastUpdated}
          </p>
        </div>

        <div className="prose-policy space-y-8 text-sm leading-7 text-[#4a4039]">
          {/* 1 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              1. Who We Are
            </h2>
            <p>
              <strong>{businessName}</strong> (&quot;we&quot;, &quot;us&quot;,
              &quot;our&quot;) operates a dine-in restaurant and café located at{" "}
              <strong>{address}</strong>. This Privacy Policy explains how we
              collect, use, store, and protect your personal information when you
              visit our restaurant, use our QR-based digital menu, or interact
              with us through WhatsApp and other channels.
            </p>
          </section>

          {/* 2 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              2. Information We Collect
            </h2>
            <p>We may collect the following types of information:</p>
            <ul className="ml-5 mt-2 list-disc space-y-1.5">
              <li>
                <strong>Order information:</strong> Items ordered, table number,
                order timestamps, special instructions, and bill amounts when
                you place an order through our QR-based menu system.
              </li>
              <li>
                <strong>Contact information:</strong> Your name, phone number
                and/or WhatsApp number when you voluntarily provide it for
                table pre-booking, event bookings, or to receive your
                bill/invoice.
              </li>
              <li>
                <strong>Device information:</strong> Basic browser type and
                screen size collected automatically when you access our digital
                menu (we do not collect device IDs or install tracking cookies).
              </li>
              <li>
                <strong>Feedback and reviews:</strong> Any ratings or comments
                you voluntarily submit after dining.
              </li>
            </ul>
          </section>

          {/* 3 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              3. How We Use Your Information
            </h2>
            <ul className="ml-5 mt-2 list-disc space-y-1.5">
              <li>To process and fulfil your food orders at our restaurant.</li>
              <li>To generate and present your dining bill or invoice.</li>
              <li>
                To send your bill, invoice, or payment receipt via{" "}
                <strong>Meta platforms (WhatsApp)</strong> when you request a
                digital copy.
              </li>
              <li>
                To communicate with you about event bookings, pre-bookings, or
                special requests.
              </li>
              <li>
                To improve our menu, service quality, and dining experience
                based on aggregated feedback.
              </li>
            </ul>
          </section>

          {/* 4 — Meta / WhatsApp */}
          <section className="rounded-2xl border border-orange-200 bg-[#fff3e8] p-5 sm:p-6">
            <h2 className="text-lg font-black text-[#1f1b17]">
              4. Use of Meta (WhatsApp) for Bills & Invoices
            </h2>
            <p className="mt-2">
              We use <strong>Meta&apos;s WhatsApp messaging platform</strong> as
              a convenient way to share your dining bill, invoice, or payment
              receipt with you upon your request. Specifically:
            </p>
            <ul className="ml-5 mt-2 list-disc space-y-1.5">
              <li>
                When you ask our staff for a digital copy of your bill, we may
                send it to your WhatsApp number.
              </li>
              <li>
                The bill/invoice sent via WhatsApp includes your order items,
                quantities, prices, applicable taxes, discounts (if any), and
                the total amount.
              </li>
              <li>
                Your WhatsApp number is used solely for the purpose of sending
                the requested bill or invoice and is not shared with third
                parties for marketing.
              </li>
              <li>
                By providing your WhatsApp number for receiving your bill, you
                consent to us sending the invoice through Meta&apos;s WhatsApp
                service.
              </li>
              <li>
                Meta (WhatsApp) has its own privacy policy that governs how
                messages are processed on their platform. We encourage you to
                review{" "}
                <a
                  href="https://www.whatsapp.com/legal/privacy-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#c55c00] underline hover:text-[#ff7a00]"
                >
                  WhatsApp&apos;s Privacy Policy
                </a>{" "}
                for details.
              </li>
            </ul>
          </section>

          {/* 5 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              5. Data Sharing & Third Parties
            </h2>
            <p>We do not sell your personal information to anyone. We may share limited information with:</p>
            <ul className="ml-5 mt-2 list-disc space-y-1.5">
              <li>
                <strong>Meta (WhatsApp):</strong> Your phone number and bill
                details, solely for delivering your invoice as described in
                Section 4.
              </li>
              <li>
                <strong>Payment processors:</strong> If digital payments are
                enabled in future, your transaction details will be shared with
                the payment gateway as necessary to process payments.
              </li>
              <li>
                <strong>Legal authorities:</strong> If required by law, court
                order, or governmental regulation.
              </li>
            </ul>
          </section>

          {/* 6 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              6. Data Retention
            </h2>
            <p>
              Order and billing records are retained for accounting and tax
              compliance purposes as required under Indian law. Contact
              information provided for one-time bill delivery is not used for
              future marketing unless you explicitly opt in. Event booking
              information is retained until the event is completed and any
              follow-up is resolved.
            </p>
          </section>

          {/* 7 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              7. Data Security
            </h2>
            <p>
              We take reasonable measures to protect your personal information
              from unauthorized access, alteration, or disclosure. Our digital
              ordering system uses secure connections. However, no method of
              electronic storage or transmission is 100% secure, and we cannot
              guarantee absolute security.
            </p>
          </section>

          {/* 8 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              8. Your Rights
            </h2>
            <p>You have the right to:</p>
            <ul className="ml-5 mt-2 list-disc space-y-1.5">
              <li>
                Request access to any personal data we hold about you.
              </li>
              <li>
                Request correction or deletion of your personal information.
              </li>
              <li>
                Withdraw consent for receiving bills via WhatsApp at any time by
                informing our staff.
              </li>
              <li>
                Lodge a complaint with the appropriate data protection authority
                if you believe your privacy rights have been violated.
              </li>
            </ul>
          </section>

          {/* 9 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              9. Cookies & Tracking
            </h2>
            <p>
              Our QR-based menu system does not use advertising cookies or
              third-party tracking scripts. We may use essential browser storage
              (such as local storage) to remember your active table session and
              cart items during your dining visit. This data is temporary and is
              not used to identify you across visits.
            </p>
          </section>

          {/* 10 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              10. Children&apos;s Privacy
            </h2>
            <p>
              Our services are not directed at children under 13 years of age.
              We do not knowingly collect personal information from children. If
              you believe we have inadvertently collected information from a
              child, please contact us and we will promptly delete it.
            </p>
          </section>

          {/* 11 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              11. Changes to This Policy
            </h2>
            <p>
              We may update this Privacy Policy from time to time. Any changes
              will be posted on this page with an updated &quot;Last
              updated&quot; date. We encourage you to review this page
              periodically.
            </p>
          </section>

          {/* 12 */}
          <section>
            <h2 className="text-lg font-black text-[#1f1b17]">
              12. Contact Us
            </h2>
            <p>
              If you have any questions or concerns about this Privacy Policy or
              how your data is handled, please contact us:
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
            href="/terms-and-conditions"
            className="inline-flex min-h-11 items-center rounded-full border border-[#e4d8cd] bg-white px-5 text-xs font-black text-[#44382f] hover:border-[#ff7a00] hover:text-[#c55c00]"
          >
            Terms & Conditions →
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
