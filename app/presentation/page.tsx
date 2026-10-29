"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

export default function PresentationPage() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [viewMode, setViewMode] = useState<"slides" | "doc">("slides");

  const totalSlides = 12;

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (viewMode === "slides") {
        if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
          setCurrentSlide((prev) => Math.min(prev + 1, totalSlides - 1));
        } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
          setCurrentSlide((prev) => Math.max(prev - 1, 0));
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [viewMode, totalSlides]);

  const handlePrint = () => {
    setViewMode("doc");
    setTimeout(() => {
      window.print();
    }, 300);
  };

  return (
    <div className="min-h-screen min-w-0 overflow-x-clip bg-[#f7f7f7] text-[#242424] font-sans selection:bg-[#ff7a00] selection:text-[#7a3900]">
      {/* Presentation Top Control Bar (Hidden during Print) */}
      <nav className="no-print sticky top-0 z-50 flex flex-wrap items-center justify-between gap-3 border-b border-[#e8e8e8] bg-white/95 px-3 py-3 backdrop-blur sm:px-6 sm:gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            className="w-9 h-9 rounded-xl bg-[#ff7a00] text-stone-950 flex items-center justify-center font-serif font-black text-sm shadow hover:bg-[#e96f00] transition"
          >
            RS
          </Link>
          <div className="min-w-0">
            <h1 className="truncate font-serif font-bold text-sm text-[#242424]">
              System Specification &amp; Architecture Deck
            </h1>
            <p className="truncate text-[11px] text-[#d86400] font-mono">
              The Royal Spice Lounge &bull; QR Restaurant Platform
            </p>
          </div>
        </div>

        {/* View Switcher & Slide Controls */}
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto [&_button]:min-h-11">
          {viewMode === "slides" && (
            <div className="flex min-h-11 flex-1 items-center justify-between gap-1 rounded-xl border border-[#dedede] bg-[#f1f1f1] px-2 py-1.5 text-xs font-mono sm:flex-none sm:px-3">
              <button
                onClick={() => setCurrentSlide((p) => Math.max(0, p - 1))}
                disabled={currentSlide === 0}
                className="px-2 py-0.5 hover:bg-[#e8e8e8] rounded disabled:opacity-30 transition font-bold"
              >
                &larr; Prev
              </button>
              <span className="px-2 font-bold text-[#d86400]">
                Slide {currentSlide + 1} / {totalSlides}
              </span>
              <button
                onClick={() => setCurrentSlide((p) => Math.min(totalSlides - 1, p + 1))}
                disabled={currentSlide === totalSlides - 1}
                className="px-2 py-0.5 hover:bg-[#e8e8e8] rounded disabled:opacity-30 transition font-bold"
              >
                Next &rarr;
              </button>
            </div>
          )}

          <button
            onClick={() => setViewMode(viewMode === "slides" ? "doc" : "slides")}
            className="flex-1 rounded-xl border border-[#dedede] bg-[#f1f1f1] px-3.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-[#e8e8e8] sm:flex-none"
          >
            {viewMode === "slides" ? "Document View (All Slides)" : "Slide-Show Mode"}
          </button>

          <button
            onClick={handlePrint}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#ff7a00] px-4 py-1.5 text-xs font-extrabold text-stone-950 shadow-lg shadow-[#ff7a00]/20 transition hover:bg-[#e96f00] sm:flex-none"
          >
            <span>Print / Save as PDF</span>
          </button>
        </div>
      </nav>

      {/* Main Slides Container */}
      <main className="mx-auto max-w-6xl p-2.5 sm:p-4 md:p-8">
        {/* ============================================================= */}
        {/* SLIDE 1: COVER & EXECUTIVE VISION */}
        {/* ============================================================= */}
        {(viewMode === "doc" || currentSlide === 0) && (
          <div className="slide-card bg-white border border-[#e8e8e8] rounded-3xl overflow-hidden shadow-2xl mb-8 p-8 md:p-12 relative flex flex-col justify-between min-h-[580px] print:min-h-[90vh] print:border-none print:shadow-none print:p-0">
            {/* Top Brand Badge */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-2xl bg-[#ff7a00] text-stone-950 flex items-center justify-center font-serif font-black text-base shadow">
                  RS
                </span>
                <div>
                  <span className="text-xs uppercase font-extrabold tracking-widest text-[#d86400]">
                    Enterprise System Architecture
                  </span>
                  <div className="text-sm text-stone-400">The Royal Spice Lounge</div>
                </div>
              </div>
              <span className="text-xs font-mono px-3 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-full border border-[#dedede]">
                Slide 01 &bull; Executive Overview
              </span>
            </div>

            {/* Hero Grid with AI Generated Visual */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center my-auto">
              <div className="lg:col-span-7 space-y-4">
                <span className="inline-block px-3 py-1 rounded-full text-xs font-mono font-bold bg-[#ff7a00]/10 border border-amber-500/30 text-[#d86400]">
                  QR Ordering &bull; KDS &bull; Table Sessions &bull; Billing
                </span>
                <h2 className="text-3xl md:text-5xl font-serif font-black text-white leading-tight">
                  QR-Based Restaurant Management System
                </h2>
                <p className="text-stone-600 text-sm md:text-base leading-relaxed">
                  A high-performance single-restaurant digital ordering and operational platform. Customers scan unique table QR codes to order food, the Restaurant Manager reviews and approves orders, the Kitchen receives tickets via real-time KDS, and tables close automatically upon payment settlement.
                </p>

                {/* Theme Color Palette Bar */}
                <div className="pt-2">
                  <div className="text-xs font-mono text-stone-400 mb-2 font-bold uppercase tracking-wider">
                    Design System Palette
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f7f7f7] border border-[#e8e8e8] text-xs">
                      <span className="w-3.5 h-3.5 rounded-full bg-[#ff7a00] shadow" />
                      <span className="font-mono text-stone-600">#D97706 Gold</span>
                    </div>
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f7f7f7] border border-[#e8e8e8] text-xs">
                      <span className="w-3.5 h-3.5 rounded-full bg-white border border-[#dedede]" />
                      <span className="font-mono text-stone-600">#1C1917 Charcoal</span>
                    </div>
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f7f7f7] border border-[#e8e8e8] text-xs">
                      <span className="w-3.5 h-3.5 rounded-full bg-emerald-500" />
                      <span className="font-mono text-stone-600">#10B981 Emerald</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* AI Generated Hero Image Embed */}
              <div className="lg:col-span-5">
                <div className="relative rounded-2xl overflow-hidden shadow-2xl border-2 border-amber-500/40 group">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/api/assets/restaurant_qr_mockup_1792214670640.jpg"
                    alt="AI Generated Restaurant QR Table Mockup"
                    className="w-full h-auto object-cover transform group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-stone-950 via-stone-950/70 to-transparent p-4 text-xs text-amber-200">
                    <span className="font-bold">Figure 1:</span> Permanent QR Table Standee &amp; Customer Smartphone Menu
                  </div>
                </div>
              </div>
            </div>

            {/* Footer metadata */}
            <div className="pt-6 border-t border-[#e8e8e8] flex justify-between text-xs text-stone-500 font-mono mt-6">
              <span>Client: Restaurant Management V1.0</span>
              <span>Architecture: Next.js + React 19 + TypeScript + MongoDB + Cloudinary</span>
            </div>
          </div>
        )}

        {/* ============================================================= */}
        {/* SLIDE 2: THE 3 CORE USER ROLES */}
        {/* ============================================================= */}
        {(viewMode === "doc" || currentSlide === 1) && (
          <div className="slide-card bg-white border border-[#e8e8e8] rounded-3xl overflow-hidden shadow-2xl mb-8 p-8 md:p-12 min-h-[580px] print:min-h-[90vh] print:border-none print:shadow-none print:p-0 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-xs uppercase font-extrabold tracking-widest text-[#d86400]">
                  Stakeholders &amp; Permissions
                </span>
                <h3 className="text-2xl md:text-3xl font-serif font-black text-white mt-1">
                  2. Three Main User Roles
                </h3>
              </div>
              <span className="text-xs font-mono px-3 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-full border border-[#dedede]">
                Slide 02 &bull; User Roles
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 my-auto">
              {/* Role 1: Customer */}
              <div className="bg-[#f7f7f7] p-6 rounded-2xl border border-[#e8e8e8] space-y-3">
                <span className="px-2.5 py-1 bg-[#ff7a00]/10 border border-amber-500/30 text-[#d86400] rounded-lg text-xs font-mono font-bold uppercase inline-block">
                  Role 1 &bull; Guest
                </span>
                <h4 className="text-lg font-serif font-bold text-white">2.1 Customer</h4>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Zero login or account required in V1. Seamless frictionless dining directly from the table.
                </p>
                <div className="space-y-1.5 text-xs text-stone-600 pt-2 border-t border-[#e8e8e8]">
                  <div className="text-emerald-400 font-bold uppercase tracking-wider text-[11px]">Capabilities:</div>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-stone-400">
                    <li>Scan table QR code to view live menu</li>
                    <li>Search, filter by Veg / Non-Veg</li>
                    <li>Add items with special food notes</li>
                    <li>Place initial order &amp; repeat orders</li>
                    <li>Track real-time order status</li>
                  </ul>
                  <div className="text-rose-400 font-bold pt-2 uppercase tracking-wider text-[11px]">Out of Scope (V1):</div>
                  <div className="text-[11px] text-stone-500">
                    No online payment, no table pre-booking, no waiter calling buttons.
                  </div>
                </div>
              </div>

              {/* Role 2: Kitchen Staff */}
              <div className="bg-[#f7f7f7] p-6 rounded-2xl border border-[#e8e8e8] space-y-3">
                <span className="px-2.5 py-1 bg-orange-500/10 border border-orange-500/30 text-orange-400 rounded-lg text-xs font-mono font-bold uppercase inline-block">
                  Role 2 &bull; Kitchen
                </span>
                <h4 className="text-lg font-serif font-bold text-white">2.2 Kitchen Staff</h4>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Dedicated full-screen Kitchen Display System (KDS). Zero billing or sensitive manager distractions.
                </p>
                <div className="space-y-1.5 text-xs text-stone-600 pt-2 border-t border-[#e8e8e8]">
                  <div className="text-emerald-400 font-bold uppercase tracking-wider text-[11px]">Responsibilities:</div>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-stone-400">
                    <li>View accepted orders with Table #</li>
                    <li>Audio chime notification on new tickets</li>
                    <li>Large item quantities breakdown</li>
                    <li>Read special instructions highlighted</li>
                    <li>Change status: Preparing &rarr; Ready</li>
                  </ul>
                  <div className="text-[#d86400] font-bold pt-2 uppercase tracking-wider text-[11px]">KDS Screen:</div>
                  <div className="text-[11px] text-stone-400">
                    High contrast dark theme with live elapsed preparation timers.
                  </div>
                </div>
              </div>

              {/* Role 3: Restaurant Admin / Manager */}
              <div className="bg-[#f7f7f7] p-6 rounded-2xl border border-[#e8e8e8] space-y-3">
                <span className="px-2.5 py-1 bg-purple-500/10 border border-purple-500/30 text-purple-400 rounded-lg text-xs font-mono font-bold uppercase inline-block">
                  Role 3 &bull; Manager
                </span>
                <h4 className="text-lg font-serif font-bold text-white">2.3 Restaurant Admin / Manager</h4>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Total authority over restaurant dining floor, menu, incoming order queue, and cash register.
                </p>
                <div className="space-y-1.5 text-xs text-stone-600 pt-2 border-t border-[#e8e8e8]">
                  <div className="text-emerald-400 font-bold uppercase tracking-wider text-[11px]">Responsibilities:</div>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-stone-400">
                    <li>Accept / reject incoming orders</li>
                    <li>Send approved orders to kitchen</li>
                    <li>Manage tables &amp; regenerate QR tokens</li>
                    <li>Edit menu dishes &amp; toggle stock</li>
                    <li>Generate final bills &amp; collect payment</li>
                    <li>View daily sales &amp; performance reports</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#e8e8e8] text-xs text-stone-500 font-mono flex justify-between">
              <span>Security Principle: Least privilege role separation</span>
              <span>Slide 02 / 12</span>
            </div>
          </div>
        )}

        {/* ============================================================= */}
        {/* SLIDE 3: COMPLETE END-TO-END FLOW (Section 27) */}
        {/* ============================================================= */}
        {(viewMode === "doc" || currentSlide === 2) && (
          <div className="slide-card bg-white border border-[#e8e8e8] rounded-3xl overflow-hidden shadow-2xl mb-8 p-8 md:p-12 min-h-[580px] print:min-h-[90vh] print:border-none print:shadow-none print:p-0 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-xs uppercase font-extrabold tracking-widest text-[#d86400]">
                  Operational Lifecycle
                </span>
                <h3 className="text-2xl md:text-3xl font-serif font-black text-white mt-1">
                  3. End-to-End V1 Dining Lifecycle
                </h3>
              </div>
              <span className="text-xs font-mono px-3 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-full border border-[#dedede]">
                Slide 03 &bull; System Workflow
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-2.5 my-auto text-center">
              <div className="bg-[#f7f7f7] p-3.5 rounded-xl border border-[#e8e8e8] space-y-2">
                <span className="w-7 h-7 rounded-full bg-[#ff7a00] text-stone-950 text-xs font-mono font-bold inline-flex items-center justify-center">1</span>
                <div className="font-bold text-xs text-white">Guest Sits</div>
                <p className="text-[10px] text-stone-400">At Table 8 with physical QR standee</p>
              </div>

              <div className="bg-[#f7f7f7] p-3.5 rounded-xl border border-[#e8e8e8] space-y-2">
                <span className="w-7 h-7 rounded-full bg-[#ff7a00] text-stone-950 text-xs font-mono font-bold inline-flex items-center justify-center">2</span>
                <div className="font-bold text-xs text-white">Scans QR</div>
                <p className="text-[10px] text-stone-400">Opens digital menu; zero session created (Rule 2)</p>
              </div>

              <div className="bg-[#f7f7f7] p-3.5 rounded-xl border border-[#e8e8e8] space-y-2">
                <span className="w-7 h-7 rounded-full bg-[#ff7a00] text-stone-950 text-xs font-mono font-bold inline-flex items-center justify-center">3</span>
                <div className="font-bold text-xs text-white">Places Order</div>
                <p className="text-[10px] text-stone-400">Opens Session TS-10045, Table Occupied (Rule 3)</p>
              </div>

              <div className="bg-[#f7f7f7] p-3.5 rounded-xl border border-[#e8e8e8] space-y-2 border-amber-500/40">
                <span className="w-7 h-7 rounded-full bg-[#ff7a00] text-stone-950 text-xs font-mono font-bold inline-flex items-center justify-center">4</span>
                <div className="font-bold text-xs text-[#c45b00]">Manager Approves</div>
                <p className="text-[10px] text-stone-400">Manager accepts order; sent to KDS (Rule 5)</p>
              </div>

              <div className="bg-[#f7f7f7] p-3.5 rounded-xl border border-[#e8e8e8] space-y-2">
                <span className="w-7 h-7 rounded-full bg-[#ff7a00] text-stone-950 text-xs font-mono font-bold inline-flex items-center justify-center">5</span>
                <div className="font-bold text-xs text-white">Kitchen Preps</div>
                <p className="text-[10px] text-stone-400">KDS chimes; Chef cooks &amp; marks Ready</p>
              </div>

              <div className="bg-[#f7f7f7] p-3.5 rounded-xl border border-[#e8e8e8] space-y-2">
                <span className="w-7 h-7 rounded-full bg-[#ff7a00] text-stone-950 text-xs font-mono font-bold inline-flex items-center justify-center">6</span>
                <div className="font-bold text-xs text-white">Additional Orders</div>
                <p className="text-[10px] text-stone-400">More orders added to same active session (Rule 4)</p>
              </div>

              <div className="bg-[#f7f7f7] p-3.5 rounded-xl border border-[#e8e8e8] space-y-2">
                <span className="w-7 h-7 rounded-full bg-[#ff7a00] text-stone-950 text-xs font-mono font-bold inline-flex items-center justify-center">7</span>
                <div className="font-bold text-xs text-white">Generates Bill</div>
                <p className="text-[10px] text-stone-400">Consolidated bill with Tax &amp; Discount</p>
              </div>

              <div className="bg-[#f7f7f7] p-3.5 rounded-xl border border-emerald-500/50 space-y-2">
                <span className="w-7 h-7 rounded-full bg-emerald-500 text-stone-950 text-xs font-mono font-bold inline-flex items-center justify-center">8</span>
                <div className="font-bold text-xs text-emerald-400">Payment Settle</div>
                <p className="text-[10px] text-stone-400">Session closed, Table Available automatically (Rule 7 &amp; 8)</p>
              </div>
            </div>

            <div className="p-4 bg-[#f7f7f7] rounded-2xl border border-[#e8e8e8] text-xs text-stone-400 flex items-center justify-between">
              <span>All 8 sequential stages are fully automated and synchronized across Manager and KDS.</span>
              <span className="text-[#d86400] font-mono">Status: Production Validated</span>
            </div>
          </div>
        )}

        {/* ============================================================= */}
        {/* SLIDE 4: CUSTOMER UI ARCHITECTURE (Section 4) */}
        {/* ============================================================= */}
        {(viewMode === "doc" || currentSlide === 3) && (
          <div className="slide-card bg-white border border-[#e8e8e8] rounded-3xl overflow-hidden shadow-2xl mb-8 p-8 md:p-12 min-h-[580px] print:min-h-[90vh] print:border-none print:shadow-none print:p-0 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-xs uppercase font-extrabold tracking-widest text-[#d86400]">
                  Guest Facing Application
                </span>
                <h3 className="text-2xl md:text-3xl font-serif font-black text-white mt-1">
                  4. Customer QR Menu &amp; Cart System
                </h3>
              </div>
              <span className="text-xs font-mono px-3 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-full border border-[#dedede]">
                Slide 04 &bull; Customer Experience
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 my-auto">
              <div className="bg-[#f7f7f7] p-5 rounded-2xl border border-[#e8e8e8] space-y-2">
                <div className="text-xs font-mono text-[#d86400] font-bold">4.1 QR Landing</div>
                <h4 className="font-bold text-white text-sm">Table Auto-Detection</h4>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Scanned URL `/t/[token]` extracts table identity without requiring guest input. Displays restaurant logo, table badge, and live session tracker.
                </p>
                <div className="text-[11px] text-stone-500 pt-2 border-t border-[#e8e8e8]">
                  Includes real-time search and Veg/Non-Veg filter chips.
                </div>
              </div>

              <div className="bg-[#f7f7f7] p-5 rounded-2xl border border-[#e8e8e8] space-y-2">
                <div className="text-xs font-mono text-[#d86400] font-bold">4.2 Item Detail</div>
                <h4 className="font-bold text-white text-sm">Popup &amp; Chef Notes</h4>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Tapping any dish opens the detail modal with full culinary description, portion price, quantity stepper, and free-form special instructions.
                </p>
                <div className="text-[11px] text-stone-500 pt-2 border-t border-[#e8e8e8]">
                  Example: &quot;Less spicy, extra mint chutney, no onion&quot;.
                </div>
              </div>

              <div className="bg-[#f7f7f7] p-5 rounded-2xl border border-[#e8e8e8] space-y-2">
                <div className="text-xs font-mono text-[#d86400] font-bold">4.3 Cart Drawer</div>
                <h4 className="font-bold text-white text-sm">Slide-Over Order Review</h4>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Displays itemized lines, quantity controls, individual notes, subtotal, and the primary CTA. Does NOT require online payment.
                </p>
                <div className="text-[11px] text-stone-500 pt-2 border-t border-[#e8e8e8]">
                  Guidance note clarifies payment occurs at dining conclusion.
                </div>
              </div>

              <div className="bg-[#f7f7f7] p-5 rounded-2xl border border-[#e8e8e8] space-y-2">
                <div className="text-xs font-mono text-[#d86400] font-bold">4.4 Order Success</div>
                <h4 className="font-bold text-white text-sm">Session Persistence</h4>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Displays confirmation ticket Order #ORD-XXXX, table number, and button to return to the menu for additional rounds of drinks or desserts.
                </p>
                <div className="text-[11px] text-stone-500 pt-2 border-t border-[#e8e8e8]">
                  Customer can track live prep state on screen.
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#e8e8e8] text-xs text-stone-500 font-mono flex justify-between">
              <span>Mobile-first responsive design for iOS and Android camera scanners</span>
              <span>Slide 04 / 12</span>
            </div>
          </div>
        )}

        {/* ============================================================= */}
        {/* SLIDE 5: MANAGER APPROVAL QUEUE (Section 9) */}
        {/* ============================================================= */}
        {(viewMode === "doc" || currentSlide === 4) && (
          <div className="slide-card bg-white border border-[#e8e8e8] rounded-3xl overflow-hidden shadow-2xl mb-8 p-8 md:p-12 min-h-[580px] print:min-h-[90vh] print:border-none print:shadow-none print:p-0 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-xs uppercase font-extrabold tracking-widest text-[#d86400]">
                  Manager Gatekeeping
                </span>
                <h3 className="text-2xl md:text-3xl font-serif font-black text-white mt-1">
                  5. Incoming Customer Orders &amp; Manager Approval
                </h3>
              </div>
              <span className="text-xs font-mono px-3 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-full border border-[#dedede]">
                Slide 05 &bull; Manager Approval
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center my-auto">
              <div className="lg:col-span-6 space-y-4">
                <div className="inline-block px-3 py-1 bg-[#ff7a00]/10 border border-amber-500/30 text-[#d86400] text-xs font-mono font-bold rounded-full">
                  Rule 5: Manager Controls Kitchen Pipeline
                </div>
                <h4 className="text-xl font-serif font-bold text-white">
                  Why Customer Orders Never Go Directly to the Kitchen
                </h4>
                <p className="text-xs md:text-sm text-stone-600 leading-relaxed">
                  In fine dining and busy restaurants, kitchen stations can be overwhelmed by accidental taps or duplicate orders. The Manager reviews every order first:
                </p>
                <ul className="space-y-2 text-xs text-stone-600">
                  <li className="flex items-start gap-2">
                    <span className="text-emerald-400 font-bold">&bull;</span>
                    <span><strong>Verification:</strong> Verify ingredient availability and customer seating.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-emerald-400 font-bold">&bull;</span>
                    <span><strong>Accept Order:</strong> Immediately triggers status transition to <code className="text-[#c45b00]">ACCEPTED</code> and routes ticket to KDS.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-rose-400 font-bold">&bull;</span>
                    <span><strong>Reject Order:</strong> Prevents kitchen preparation and excludes from the dining bill.</span>
                  </li>
                </ul>
              </div>

              {/* Mock Order Card UI Specification */}
              <div className="lg:col-span-6">
                <div className="bg-[#f7f7f7] p-6 rounded-2xl border-2 border-amber-500/50 shadow-xl space-y-4">
                  <div className="flex justify-between items-start pb-3 border-b border-[#e8e8e8]">
                    <div>
                      <span className="px-2.5 py-0.5 bg-[#ff7a00] text-stone-950 font-extrabold text-xs rounded-full">
                        TABLE 8
                      </span>
                      <h5 className="font-mono font-bold text-white text-base mt-1">ORDER #ORD-1048</h5>
                    </div>
                    <span className="text-xs font-mono text-stone-400">8:42 PM (Just now)</span>
                  </div>

                  <div className="space-y-1.5 text-xs text-stone-700">
                    <div className="flex justify-between font-semibold">
                      <span>2 x Dal Makhani 24hr Slow-Cooked</span>
                      <span className="font-mono">₹520</span>
                    </div>
                    <div className="flex justify-between font-semibold">
                      <span>4 x Butter Naan</span>
                      <span className="font-mono">₹240</span>
                    </div>
                    <div className="flex justify-between font-semibold">
                      <span>1 x Paneer Tikka Char-Grilled</span>
                      <span className="font-mono">₹280</span>
                    </div>
                  </div>

                  <div className="p-2.5 bg-[#ff7a00]/10 border border-amber-500/30 rounded-xl text-[#c45b00] text-xs font-medium">
                    <strong>Special Instruction:</strong> Less spicy, extra crisp naans
                  </div>

                  <div className="flex justify-between items-center pt-2 border-t border-[#e8e8e8]">
                    <span className="text-xs text-stone-400">Order Subtotal:</span>
                    <span className="text-lg font-mono font-black text-white">₹1,040</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="py-2.5 bg-rose-950 text-rose-300 font-bold text-xs rounded-xl text-center border border-rose-800">
                      Reject Order
                    </div>
                    <div className="py-2.5 bg-emerald-600 text-stone-950 font-black text-xs rounded-xl text-center shadow">
                      Accept Order
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#e8e8e8] text-xs text-stone-500 font-mono flex justify-between">
              <span>Section 9 &amp; 10 &bull; Order Status Flow Implementation</span>
              <span>Slide 05 / 12</span>
            </div>
          </div>
        )}

        {/* ============================================================= */}
        {/* SLIDE 6: KITCHEN DISPLAY SYSTEM (Section 11) */}
        {/* ============================================================= */}
        {(viewMode === "doc" || currentSlide === 5) && (
          <div className="slide-card bg-white border border-[#e8e8e8] rounded-3xl overflow-hidden shadow-2xl mb-8 p-8 md:p-12 min-h-[580px] print:min-h-[90vh] print:border-none print:shadow-none print:p-0 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-xs uppercase font-extrabold tracking-widest text-[#d86400]">
                  Kitchen Operations
                </span>
                <h3 className="text-2xl md:text-3xl font-serif font-black text-white mt-1">
                  6. Kitchen Display System (KDS)
                </h3>
              </div>
              <span className="text-xs font-mono px-3 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-full border border-[#dedede]">
                Slide 06 &bull; KDS Architecture
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center my-auto">
              {/* AI Generated Kitchen Operations Photo */}
              <div className="lg:col-span-5">
                <div className="relative rounded-2xl overflow-hidden shadow-2xl border-2 border-orange-500/40 group">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/api/assets/kitchen_manager_display_1792214689876.jpg"
                    alt="AI Generated Kitchen Display System & Operations"
                    className="w-full h-auto object-cover transform group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-stone-950 via-stone-950/70 to-transparent p-4 text-xs text-amber-200">
                    <span className="font-bold">Figure 2:</span> Real-Time Kitchen Display Screen &amp; Pass Counter
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <h4 className="text-xl font-serif font-bold text-white">
                  High-Visibility, Hands-Free Kitchen Station Features
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-[#f7f7f7] p-3.5 rounded-xl border border-[#e8e8e8] space-y-1">
                    <strong className="text-[#d86400] block">Audio Chime Alert:</strong>
                    Synthesized chime (587.33Hz &rarr; 880Hz) fires when manager accepts an order.
                  </div>
                  <div className="bg-[#f7f7f7] p-3.5 rounded-xl border border-[#e8e8e8] space-y-1">
                    <strong className="text-[#d86400] block">Live Elapsed Timers:</strong>
                    Cards display preparation time (e.g., &quot;4m ago&quot;) to avoid ticket aging.
                  </div>
                  <div className="bg-[#f7f7f7] p-3.5 rounded-xl border border-[#e8e8e8] space-y-1">
                    <strong className="text-[#d86400] block">Bold Quantity Badges:</strong>
                    2x, 4x item badges readable from 6 feet away in steam and kitchen noise.
                  </div>
                  <div className="bg-[#f7f7f7] p-3.5 rounded-xl border border-[#e8e8e8] space-y-1">
                    <strong className="text-[#d86400] block">2-Click Progression:</strong>
                    [Start Preparing] &rarr; [Mark Ready] &rarr; [Served / Done].
                  </div>
                </div>

                <div className="p-3 bg-[#f7f7f7] rounded-xl border border-[#e8e8e8] text-xs text-stone-400">
                  <strong>Access:</strong> Standalone route at <code className="text-[#d86400] font-mono">/kitchen</code> for kitchen monitors and tablets with zero billing or reports permissions.
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#e8e8e8] text-xs text-stone-500 font-mono flex justify-between">
              <span>Section 11 &bull; Full-Screen Responsive Tablet &amp; Monitor Layout</span>
              <span>Slide 06 / 12</span>
            </div>
          </div>
        )}

        {/* ============================================================= */}
        {/* SLIDE 7: TABLE & QR CODE MANAGEMENT (Sections 6 & 7) */}
        {/* ============================================================= */}
        {(viewMode === "doc" || currentSlide === 6) && (
          <div className="slide-card bg-white border border-[#e8e8e8] rounded-3xl overflow-hidden shadow-2xl mb-8 p-8 md:p-12 min-h-[580px] print:min-h-[90vh] print:border-none print:shadow-none print:p-0 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-xs uppercase font-extrabold tracking-widest text-[#d86400]">
                  Floor Plan &amp; Hardware
                </span>
                <h3 className="text-2xl md:text-3xl font-serif font-black text-white mt-1">
                  7. Table Management &amp; Standee QR Generator
                </h3>
              </div>
              <span className="text-xs font-mono px-3 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-full border border-[#dedede]">
                Slide 07 &bull; QR Engine
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 my-auto">
              <div className="bg-[#f7f7f7] p-6 rounded-2xl border border-[#e8e8e8] space-y-3">
                <span className="px-2.5 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-md font-mono text-xs font-bold">TABLES</span>
                <h4 className="font-bold text-white text-base">Table Entity Attributes</h4>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Every dining table is a first-class citizen in the data layer:
                </p>
                <ul className="text-xs text-stone-600 space-y-1.5 list-disc list-inside">
                  <li><strong>Table Number:</strong> Table 1 to Table 12</li>
                  <li><strong>Seating Capacity:</strong> 2, 4, 6, or 8 guests</li>
                  <li><strong>Permanent QR Token:</strong> Unique cryptographic slug</li>
                  <li><strong>Table Status:</strong> AVAILABLE, OCCUPIED, BILL_GENERATED</li>
                </ul>
              </div>

              <div className="bg-[#f7f7f7] p-6 rounded-2xl border border-[#e8e8e8] space-y-3">
                <span className="px-2.5 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-md font-mono text-xs font-bold">QR ENGINE</span>
                <h4 className="font-bold text-white text-base">Pure TypeScript QR Generator</h4>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Written completely in-house in <code className="text-[#d86400] font-mono">lib/qr.ts</code> with zero external dependencies:
                </p>
                <ul className="text-xs text-stone-600 space-y-1.5 list-disc list-inside">
                  <li>ISO/IEC 18004 QR matrix encoding</li>
                  <li>Generates scalable vector SVG</li>
                  <li>Zero network latency / offline capable</li>
                  <li>Direct SVG vector download button</li>
                </ul>
              </div>

              <div className="bg-[#f7f7f7] p-6 rounded-2xl border border-[#e8e8e8] space-y-3">
                <span className="px-2.5 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-md font-mono text-xs font-bold">PRINT</span>
                <h4 className="font-bold text-white text-base">Printable Table Standee</h4>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Manager can click <strong>&quot;Print Standee&quot;</strong> to open an instant browser print layout:
                </p>
                <ul className="text-xs text-stone-600 space-y-1.5 list-disc list-inside">
                  <li>Gold &amp; black bordered tent card styling</li>
                  <li>High resolution vector QR matrix</li>
                  <li>Clear scanning instructions for customers</li>
                  <li>One-click QR token regeneration if lost</li>
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-[#e8e8e8] text-xs text-stone-500 font-mono flex justify-between">
              <span>Section 6 &amp; 7 &bull; Permanent Table Token URLs (Zero Session Stored in QR)</span>
              <span>Slide 07 / 12</span>
            </div>
          </div>
        )}

        {/* ============================================================= */}
        {/* SLIDE 8: TABLE SESSION MANAGEMENT (Section 8 & 12) */}
        {/* ============================================================= */}
        {(viewMode === "doc" || currentSlide === 7) && (
          <div className="slide-card bg-white border border-[#e8e8e8] rounded-3xl overflow-hidden shadow-2xl mb-8 p-8 md:p-12 min-h-[580px] print:min-h-[90vh] print:border-none print:shadow-none print:p-0 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-xs uppercase font-extrabold tracking-widest text-[#d86400]">
                  Dining Session Core
                </span>
                <h3 className="text-2xl md:text-3xl font-serif font-black text-white mt-1">
                  8. Table Session Management &amp; Multi-Order Grouping
                </h3>
              </div>
              <span className="text-xs font-mono px-3 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-full border border-[#dedede]">
                Slide 08 &bull; Session Logic
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center my-auto">
              <div className="lg:col-span-6 space-y-3">
                <h4 className="text-xl font-serif font-bold text-white">
                  Multi-Order Architecture (Session TS-10045)
                </h4>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Guests frequently order drinks first, then appetizers, main courses, and finally desserts. All orders must stay grouped under one dining session:
                </p>

                <div className="space-y-2 text-xs">
                  <div className="p-3 bg-[#f7f7f7] rounded-xl border border-[#e8e8e8]">
                    <span className="font-bold text-[#d86400] block">Rule 1: Exactly 1 Active Session Per Table</span>
                    A table can only have one open dining session at any given moment.
                  </div>
                  <div className="p-3 bg-[#f7f7f7] rounded-xl border border-[#e8e8e8]">
                    <span className="font-bold text-[#d86400] block">Rule 3: First Order Initiates Session</span>
                    Session TS-10045 is instantiated only when the first valid order is placed.
                  </div>
                  <div className="p-3 bg-[#f7f7f7] rounded-xl border border-[#e8e8e8]">
                    <span className="font-bold text-[#d86400] block">Rule 4: Multi-Order Aggregation</span>
                    Subsequent orders from Table 8 attach to TS-10045 with running totals.
                  </div>
                </div>
              </div>

              {/* Sample Running Session Table Spec */}
              <div className="lg:col-span-6">
                <div className="bg-[#f7f7f7] p-6 rounded-2xl border border-[#e8e8e8] space-y-4">
                  <div className="flex justify-between items-center pb-2 border-b border-[#e8e8e8]">
                    <div>
                      <span className="text-xs text-stone-400">Active Dining Session</span>
                      <h5 className="font-mono font-bold text-[#d86400] text-base">Table 8 &bull; TS-10045</h5>
                    </div>
                    <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-400 text-xs font-mono font-bold rounded-lg border border-emerald-500/30">
                      ACTIVE
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between p-2.5 bg-white rounded-lg">
                      <span>Order #101 (Starters &amp; Drinks)</span>
                      <span className="font-mono font-bold text-white">₹600</span>
                    </div>
                    <div className="flex justify-between p-2.5 bg-white rounded-lg">
                      <span>Order #108 (Main Course Curries)</span>
                      <span className="font-mono font-bold text-white">₹350</span>
                    </div>
                    <div className="flex justify-between p-2.5 bg-white rounded-lg">
                      <span>Order #115 (Breads &amp; Desserts)</span>
                      <span className="font-mono font-bold text-white">₹200</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#e8e8e8] flex justify-between items-center">
                    <span className="text-xs text-stone-400 font-bold uppercase">Combined Running Total:</span>
                    <span className="text-2xl font-mono font-black text-[#d86400]">₹1,150</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#e8e8e8] text-xs text-stone-500 font-mono flex justify-between">
              <span>Section 8 &amp; 12 &bull; Unified Running Tab &amp; Historical Archival</span>
              <span>Slide 08 / 12</span>
            </div>
          </div>
        )}

        {/* ============================================================= */}
        {/* SLIDE 9: BILLING, INVOICE & SETTLEMENT (Sections 13, 14, 15) */}
        {/* ============================================================= */}
        {(viewMode === "doc" || currentSlide === 8) && (
          <div className="slide-card bg-white border border-[#e8e8e8] rounded-3xl overflow-hidden shadow-2xl mb-8 p-8 md:p-12 min-h-[580px] print:min-h-[90vh] print:border-none print:shadow-none print:p-0 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-xs uppercase font-extrabold tracking-widest text-[#d86400]">
                  Fiscal Settlement
                </span>
                <h3 className="text-2xl md:text-3xl font-serif font-black text-white mt-1">
                  9. Billing, Tax Invoices &amp; Automatic Table Release
                </h3>
              </div>
              <span className="text-xs font-mono px-3 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-full border border-[#dedede]">
                Slide 09 &bull; Billing &amp; Settle
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 my-auto">
              <div className="bg-[#f7f7f7] p-6 rounded-2xl border border-[#e8e8e8] space-y-3">
                <span className="px-2.5 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-md font-mono text-xs font-bold">CALCULATION</span>
                <h4 className="font-bold text-white text-base">Tax &amp; Discount Engine</h4>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Aggregates only accepted items across all session orders (Rule 6). Calculates dynamic tax (5% GST) and custom discount deductions:
                </p>
                <div className="p-3 bg-white rounded-xl space-y-1 font-mono text-xs text-stone-600">
                  <div className="flex justify-between"><span>Subtotal:</span><span>₹1,150.00</span></div>
                  <div className="flex justify-between text-[#d86400]"><span>Tax (5%):</span><span>+ ₹57.50</span></div>
                  <div className="flex justify-between text-rose-400"><span>Discount:</span><span>- ₹0.00</span></div>
                  <div className="flex justify-between font-bold text-white pt-1 border-t border-[#e8e8e8]">
                    <span>Grand Total:</span><span>₹1,207.50</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#f7f7f7] p-6 rounded-2xl border border-[#e8e8e8] space-y-3">
                <span className="px-2.5 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-md font-mono text-xs font-bold">INVOICE</span>
                <h4 className="font-bold text-white text-base">Printable Tax Invoice</h4>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Generates sequential invoices (e.g., <code className="text-[#d86400] font-mono">INV-2026-0042</code>) formatted for standard thermal POS printers and A4:
                </p>
                <ul className="text-xs text-stone-600 space-y-1 list-disc list-inside">
                  <li>Restaurant Name, Address &amp; Phone</li>
                  <li>Official GSTIN / Tax ID</li>
                  <li>Itemized lines with rates &amp; quantities</li>
                  <li>Date, timestamp &amp; Table Number</li>
                  <li>Invoice footer message</li>
                </ul>
              </div>

              <div className="bg-[#f7f7f7] p-6 rounded-2xl border border-emerald-500/40 space-y-3">
                <span className="px-2.5 py-1 bg-emerald-950 text-emerald-400 border border-emerald-800 rounded-md font-mono text-xs font-bold">PAYMENT</span>
                <h4 className="font-bold text-emerald-400 text-base">Rule 7 &amp; 8: One-Click Payment</h4>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Manager records payment mode (<strong>Cash</strong>, <strong>UPI</strong>, or <strong>Card</strong>) and clicks <strong>&quot;Mark as Paid&quot;</strong>. The backend automatically:
                </p>
                <ol className="text-xs text-stone-600 space-y-1.5 list-decimal list-inside">
                  <li>Saves payment audit transaction</li>
                  <li>Marks invoice as PAID</li>
                  <li>Marks session as CLOSED</li>
                  <li><strong>Sets Table back to AVAILABLE</strong></li>
                </ol>
              </div>
            </div>

            <div className="pt-4 border-t border-[#e8e8e8] text-xs text-stone-500 font-mono flex justify-between">
              <span>Rule 7 &amp; 8 Automated Session Closing Lifecycle</span>
              <span>Slide 09 / 12</span>
            </div>
          </div>
        )}

        {/* ============================================================= */}
        {/* SLIDE 10: REPORTS & BUSINESS INTELLIGENCE (Section 17) */}
        {/* ============================================================= */}
        {(viewMode === "doc" || currentSlide === 9) && (
          <div className="slide-card bg-white border border-[#e8e8e8] rounded-3xl overflow-hidden shadow-2xl mb-8 p-8 md:p-12 min-h-[580px] print:min-h-[90vh] print:border-none print:shadow-none print:p-0 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-xs uppercase font-extrabold tracking-widest text-[#d86400]">
                  Analytics &amp; Auditing
                </span>
                <h3 className="text-2xl md:text-3xl font-serif font-black text-white mt-1">
                  10. Sales Reports &amp; Business Intelligence
                </h3>
              </div>
              <span className="text-xs font-mono px-3 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-full border border-[#dedede]">
                Slide 10 &bull; Reports
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 my-auto">
              <div className="bg-[#f7f7f7] p-5 rounded-2xl border border-[#e8e8e8]">
                <span className="text-xs text-stone-400 uppercase font-mono font-bold">Daily Revenue</span>
                <div className="text-2xl font-black font-mono text-[#d86400] mt-2">Today Sales ₹</div>
                <p className="text-xs text-stone-400 mt-1">Accrued from paid table invoices</p>
              </div>

              <div className="bg-[#f7f7f7] p-5 rounded-2xl border border-[#e8e8e8]">
                <span className="text-xs text-stone-400 uppercase font-mono font-bold">Volume</span>
                <div className="text-2xl font-black font-mono text-white mt-2">Today Orders</div>
                <p className="text-xs text-stone-400 mt-1">Total dining tickets processed</p>
              </div>

              <div className="bg-[#f7f7f7] p-5 rounded-2xl border border-[#e8e8e8]">
                <span className="text-xs text-stone-400 uppercase font-mono font-bold">Payment Methods</span>
                <div className="text-2xl font-black font-mono text-emerald-400 mt-2">Cash &bull; UPI &bull; Card</div>
                <p className="text-xs text-stone-400 mt-1">Distribution across tender types</p>
              </div>

              <div className="bg-[#f7f7f7] p-5 rounded-2xl border border-[#e8e8e8]">
                <span className="text-xs text-stone-400 uppercase font-mono font-bold">Menu Performance</span>
                <div className="text-2xl font-black font-mono text-purple-400 mt-2">Top Selling Items</div>
                <p className="text-xs text-stone-400 mt-1">Ranked by volume &amp; revenue</p>
              </div>
            </div>

            <div className="p-4 bg-[#f7f7f7] rounded-2xl border border-[#e8e8e8] text-xs text-stone-600 flex items-center justify-between">
              <span>Section 17: Preserves historical audit log of cancelled and rejected orders for manager review.</span>
              <span className="text-[#d86400] font-mono font-bold">Rules 9 &amp; 10 Compliant</span>
            </div>
          </div>
        )}

        {/* ============================================================= */}
        {/* SLIDE 11: THE 10 CORE BUSINESS RULES MATRIX (Section 21) */}
        {/* ============================================================= */}
        {(viewMode === "doc" || currentSlide === 10) && (
          <div className="slide-card bg-white border border-[#e8e8e8] rounded-3xl overflow-hidden shadow-2xl mb-8 p-8 md:p-12 min-h-[580px] print:min-h-[90vh] print:border-none print:shadow-none print:p-0 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-xs uppercase font-extrabold tracking-widest text-[#d86400]">
                  Business Invariants
                </span>
                <h3 className="text-2xl md:text-3xl font-serif font-black text-white mt-1">
                  11. The 10 Core Business Rules Matrix
                </h3>
              </div>
              <span className="text-xs font-mono px-3 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-full border border-[#dedede]">
                Slide 11 &bull; Business Rules
              </span>
            </div>

            <div className="my-auto overflow-x-auto rounded-2xl border border-[#e8e8e8] bg-[#f7f7f7] text-xs">
              <table className="w-full text-left">
                <thead className="bg-[#f1f1f1] text-[#c45b00] font-mono uppercase text-[11px] border-b border-[#e8e8e8]">
                  <tr>
                    <th className="py-2.5 px-4 w-20">Rule #</th>
                    <th className="py-2.5 px-4">Business Specification</th>
                    <th className="py-2.5 px-4">Engineering Enforcement Mechanism</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/60 text-stone-600">
                  <tr>
                    <td className="py-2 px-4 font-mono font-bold text-[#d86400]">Rule 1</td>
                    <td className="py-2 px-4 font-semibold text-white">One table has max 1 active session</td>
                    <td className="py-2 px-4 font-mono text-[11px] text-stone-400">MongoDB session status index</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-mono font-bold text-[#d86400]">Rule 2</td>
                    <td className="py-2 px-4 font-semibold text-white">Scanning QR does not create a session</td>
                    <td className="py-2 px-4 font-mono text-[11px] text-stone-400">GET /t/[token] is read-only; zero database writes</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-mono font-bold text-[#d86400]">Rule 3</td>
                    <td className="py-2 px-4 font-semibold text-white">First order opens the session</td>
                    <td className="py-2 px-4 font-mono text-[11px] text-stone-400">createCustomerOrder() auto-creates session &amp; sets OCCUPIED</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-mono font-bold text-[#d86400]">Rule 4</td>
                    <td className="py-2 px-4 font-semibold text-white">Additional orders attach to same session</td>
                    <td className="py-2 px-4 font-mono text-[11px] text-stone-400">Reuses existing active session ID for new order rows</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-mono font-bold text-[#d86400]">Rule 5</td>
                    <td className="py-2 px-4 font-semibold text-white">Manager approves orders before kitchen</td>
                    <td className="py-2 px-4 font-mono text-[11px] text-stone-400">Order starts as PLACED; KDS query filters for ACCEPTED</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-mono font-bold text-[#d86400]">Rule 6</td>
                    <td className="py-2 px-4 font-semibold text-white">Only accepted orders in final bill</td>
                    <td className="py-2 px-4 font-mono text-[11px] text-stone-400">generateBill() excludes rejected and unapproved orders</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-mono font-bold text-[#d86400]">Rule 7</td>
                    <td className="py-2 px-4 font-semibold text-white">Session closes automatically on payment</td>
                    <td className="py-2 px-4 font-mono text-[11px] text-stone-400">settlePayment() sets session status to PAID and CLOSED</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-mono font-bold text-[#d86400]">Rule 8</td>
                    <td className="py-2 px-4 font-semibold text-white">Table becomes available after payment</td>
                    <td className="py-2 px-4 font-mono text-[11px] text-stone-400">settlePayment() resets table status to AVAILABLE</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-mono font-bold text-[#d86400]">Rule 9 &amp; 10</td>
                    <td className="py-2 px-4 font-semibold text-white">Past history and orders never deleted</td>
                    <td className="py-2 px-4 font-mono text-[11px] text-stone-400">Invoices, payments, and closed sessions archived indefinitely</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="pt-4 border-t border-[#e8e8e8] text-xs text-stone-500 font-mono flex justify-between">
              <span>Section 21 &bull; 100% Strict Rule Adherence Verified</span>
              <span>Slide 11 / 12</span>
            </div>
          </div>
        )}

        {/* ============================================================= */}
        {/* SLIDE 12: TECHNICAL ARCHITECTURE & STACK (Section 22 & 23) */}
        {/* ============================================================= */}
        {(viewMode === "doc" || currentSlide === 11) && (
          <div className="slide-card bg-white border border-[#e8e8e8] rounded-3xl overflow-hidden shadow-2xl mb-8 p-8 md:p-12 min-h-[580px] print:min-h-[90vh] print:border-none print:shadow-none print:p-0 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-xs uppercase font-extrabold tracking-widest text-[#d86400]">
                  Full Stack Implementation
                </span>
                <h3 className="text-2xl md:text-3xl font-serif font-black text-white mt-1">
                  12. Technology Stack &amp; Relational Schema
                </h3>
              </div>
              <span className="text-xs font-mono px-3 py-1 bg-[#f1f1f1] text-[#c45b00] rounded-full border border-[#dedede]">
                Slide 12 &bull; Tech Stack
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 my-auto text-xs">
              <div className="bg-[#f7f7f7] p-5 rounded-2xl border border-[#e8e8e8] space-y-3">
                <h4 className="font-bold text-[#d86400] text-sm">Full-Stack Application Framework</h4>
                <ul className="space-y-1.5 text-stone-600 list-disc list-inside">
                  <li><strong>Next.js 16 + React 19:</strong> Fast Turbopack SSR and App Router architecture</li>
                  <li><strong>Tailwind CSS v4:</strong> Bespoke custom color tokens, modern typography &amp; print styles</li>
                  <li><strong>TypeScript:</strong> 100% strictly typed domain models in <code className="text-[#d86400] font-mono">lib/types.ts</code></li>
                  <li><strong>MongoDB Store:</strong> Persistent operational data with indexed collections and connection pooling</li>
                    <li><strong>MongoDB + Cloudinary Ready:</strong> Operational data in MongoDB and CDN assets in Cloudinary</li>
                </ul>
              </div>

              <div className="bg-[#f7f7f7] p-5 rounded-2xl border border-[#e8e8e8] space-y-3">
                <h4 className="font-bold text-[#d86400] text-sm">Relational Entity Architecture</h4>
                <div className="font-mono text-[11px] text-stone-600 space-y-1 bg-white p-3 rounded-xl border border-[#e8e8e8]">
                  <div>restaurant_settings (1)</div>
                  <div>&boxur;&boxh;&boxh; restaurant_tables (1:N)</div>
                  <div>&nbsp;&nbsp;&nbsp;&nbsp;&boxur;&boxh;&boxh; table_sessions (1:N)</div>
                  <div>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&boxvr;&boxh;&boxh; orders (1:N) &rarr; order_items (1:N)</div>
                  <div>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&boxur;&boxh;&boxh; invoices (1:1) &rarr; payments (1:N)</div>
                  <div className="pt-1 text-stone-500">menu_categories (1:N) &rarr; menu_items</div>
                </div>
              </div>
            </div>

            <div className="p-4 bg-[#f7f7f7] rounded-2xl border border-[#e8e8e8] text-xs text-stone-400 flex items-center justify-between">
              <span>Ready for immediate deployment or presentation demonstration.</span>
              <div className="flex gap-2">
                <Link href="/" className="px-3 py-1 bg-[#ff7a00] text-stone-950 rounded-lg font-bold">
                  Open Live App &rarr;
                </Link>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Print Styles for Perfect 1-Slide-Per-Page PDF Export */}
      <style jsx global>{`
        @media (max-width: 639px) {
          .slide-card {
            min-height: auto !important;
            margin-bottom: 0.75rem !important;
            border-radius: 1rem !important;
            padding: 1rem !important;
          }
          .slide-card > div:first-child,
          .slide-card > div:last-child {
            flex-wrap: wrap;
            gap: 0.75rem;
          }
          .slide-card table {
            min-width: 42rem;
          }
        }
        @media print {
          @page {
            size: A4 landscape;
            margin: 12mm;
          }
          body {
            background-color: #ffffff !important;
            color: #242424 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print {
            display: none !important;
          }
          .slide-card {
            page-break-after: always;
            break-after: page;
            margin-bottom: 0 !important;
            min-height: 94vh !important;
            border: 1px solid #e8e8e8 !important;
            background-color: #ffffff !important;
            padding: 24px !important;
          }
        }
      `}</style>
    </div>
  );
}
