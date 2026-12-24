"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import EventPrebookingForm from "@/components/EventPrebookingForm";
import TableQRScannerModal from "@/components/TableQRScannerModal";
import type { RestaurantSettings } from "@/lib/types";

export function CameraIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
}

export function LocationIcon({ className = "h-5 w-5 text-[#ff7a00]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

export function PhoneIcon({ className = "h-5 w-5 text-[#ff7a00]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

function WhatsAppIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.5L3 20.5l1.4-4.7A8.5 8.5 0 1 1 20.5 11.6Z" />
      <path d="M8.2 7.5c.2-.4.4-.4.7-.4h.5c.2 0 .4 0 .5.4l.7 1.7c.1.3 0 .5-.1.7l-.6.7c-.2.2-.1.4 0 .6.7 1.2 1.6 2.1 2.8 2.7.2.1.4.2.6 0l.8-1c.2-.2.4-.3.7-.2l1.7.8c.3.1.5.2.5.4 0 .2-.1 1.3-.8 1.8-.6.5-1.4.7-2.2.5-1-.2-2.2-.7-3.8-2-2-1.7-3.3-3.8-3.7-4.8-.4-.9 0-1.5.3-1.9Z" />
    </svg>
  );
}

function FoodNavIcon() {
  return <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 3v7a3 3 0 0 0 3 3V3M7 3v18M15 3v8a3 3 0 0 0 3 3h2V3M18 14v7" /></svg>;
}

function AmbianceNavIcon() {
  return <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v3M5.6 5.6l2.1 2.1M3 12h3M18 12h3M16.3 7.7l2.1-2.1" /><path d="M8 15a4 4 0 1 1 8 0c0 1.6-1 2.4-1.8 3.2-.5.5-.7 1-.7 1.8h-3c0-.8-.2-1.3-.7-1.8C9 17.4 8 16.6 8 15ZM10.5 23h3" /></svg>;
}

function CalendarNavIcon() {
  return <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></svg>;
}

export function useRestaurantHeader(menuPage = false) {
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [activeSection, setActiveSection] = useState(menuPage ? "food-items" : "");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventFormDirty, setEventFormDirty] = useState(false);
  const eventDialogRef = useRef<HTMLDivElement>(null);

  function openEventModal() {
    setEventFormDirty(false);
    setMobileNavOpen(false);
    setEventModalOpen(true);
  }

  const closeEventModal = useCallback(() => {
    if (eventFormDirty && !window.confirm("Discard the event booking details you entered?")) return;
    setEventModalOpen(false);
    setEventFormDirty(false);
  }, [eventFormDirty]);

  // Keep the visible navigation item in sync with the current section.
  useEffect(() => {
    if (menuPage) return;
    let ticking = false;

    function handleScroll() {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const y = window.scrollY;
          const sectionOffset = y + Math.min(260, window.innerHeight * 0.32);
          let nextSection = "";
          for (const sectionId of ["food-items", "gallery", "atmosphere", "visit"]) {
            const section = document.getElementById(sectionId);
            if (section && sectionOffset >= section.offsetTop) nextSection = sectionId;
          }
          setActiveSection((current) => current === nextSection ? current : nextSection);
          ticking = false;
        });
        ticking = true;
      }
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, [menuPage]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSettings() {
      try {
        const res = await fetch("/api/settings", { signal: controller.signal });
        if (!res.ok) return;
        const data = (await res.json()) as { settings?: RestaurantSettings | null };
        setSettings(data.settings ?? null);
      } catch { }
    }

    void loadSettings();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!eventModalOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const dialog = eventDialogRef.current;
    const focusable = () => Array.from(dialog?.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]") || []);
    focusable()[0]?.focus();

    function handleDialogKeydown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeEventModal();
        return;
      }
      if (event.key !== "Tab") return;
      const elements = focusable();
      if (elements.length === 0) return;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleDialogKeydown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleDialogKeydown);
    };
  }, [eventModalOpen, closeEventModal]);

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileNavOpen(false);
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

  const restaurantOpen = settings?.is_open ?? settings?.is_ordering_enabled !== false;
  const brand = settings?.name || "Z CAFE & RESTRO";
  const phone = settings?.phone && !settings.phone.includes("98765") ? settings.phone : "+91 88093 61802";
  const phoneHref = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : "";
  const whatsappNumber = phone.replace(/\D/g, "");
  const whatsappHref = whatsappNumber ? `https://wa.me/${whatsappNumber}` : "";
  const desktopNavClass = (sectionId: string) => `inline-flex min-h-11 items-center rounded-full px-4 transition-all ${activeSection === sectionId
      ? "bg-white text-[#c55c00] shadow-sm ring-1 ring-orange-900/5"
      : "hover:bg-white hover:text-[#d86400] hover:shadow-sm"
    }`;
  const mobileNavClass = (sectionId: string) => `flex min-h-11 items-center gap-3 rounded-xl px-4 text-sm font-bold transition-colors ${activeSection === sectionId
      ? "bg-[#fff3e8] text-[#b65300]"
      : "text-[#444] hover:bg-[#fff3e8] hover:text-[#b65300]"
    }`;

  const header = (
    <>
      {/* Table QR Camera Scanner Modal */}
      <TableQRScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
      />

      {eventModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-950/60 p-3 backdrop-blur-sm sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) closeEventModal(); }}>
          <div ref={eventDialogRef} role="dialog" aria-modal="true" aria-labelledby="event-booking-title" className="max-h-[94dvh] w-full max-w-5xl overflow-y-auto rounded-[28px] bg-[#fff8f1] shadow-2xl">
            <div className="border-b border-orange-100 px-5 py-6 sm:px-8 sm:py-7">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#c55c00]">Celebrate at Z Cafe</p>
              <h2 id="event-booking-title" className="mt-1 text-2xl font-black text-stone-900 sm:text-3xl">Plan your party or special event</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-stone-600">Send your guest count, preferred date, and food choices. Our team will contact you to confirm availability and pricing.</p>
              <div className="mt-4 grid gap-2 text-xs sm:grid-cols-3">
                <p className="rounded-xl bg-white px-3 py-2 font-bold text-stone-700"><strong className="text-[#b65300]">24-hour notice</strong><br />Book at least one full day ahead.</p>
                <p className="rounded-xl bg-white px-3 py-2 font-bold text-stone-700"><strong className="text-[#b65300]">2–200 guests</strong><br />For family and corporate events.</p>
                <p className="rounded-xl bg-white px-3 py-2 font-bold text-stone-700"><strong className="text-[#b65300]">Menu planning</strong><br />Choose dishes and quantities.</p>
              </div>
            </div>
            <div className="p-3 sm:p-5">
              <EventPrebookingForm onCancel={closeEventModal} onDirtyChange={setEventFormDirty} />
            </div>
          </div>
        </div>
      )}

      {/* Main Sticky Header (Desktop, Tablet & Mobile) */}
      <header className="sticky top-0 z-40 border-b border-orange-950/5 bg-[#fffaf5]/90 px-3 py-2 backdrop-blur-xl sm:px-5 sm:py-3">
        <div className="mx-auto grid min-h-[64px] max-w-[1220px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-[#eee2d7] bg-white/95 px-3 shadow-[0_14px_40px_rgba(54,39,27,.09)] sm:min-h-[72px] sm:px-4 xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-5 lg:px-5">
          <BrandLogo
            name={brand}
            subtitle="GOOD FOOD • GREAT VIBES • TOGETHER"
            size="md"
            className="w-fit max-w-full shrink min-w-0"
          />

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 rounded-full border border-[#eee5dc] bg-[#faf7f3] p-1 text-xs font-extrabold text-[#554a41] xl:flex">
            <a href={menuPage ? "#dishes" : "/menu"} className={desktopNavClass("food-items")} aria-current={menuPage ? "page" : activeSection === "food-items" ? "location" : undefined}>
              Menu
            </a>
            <Link href="/#gallery" className={desktopNavClass("gallery")} aria-current={activeSection === "gallery" ? "location" : undefined}>
              Gallery
            </Link>
            <Link href="/#atmosphere" className={desktopNavClass("atmosphere")} aria-current={activeSection === "atmosphere" ? "location" : undefined}>
              About
            </Link>
            <button type="button" onClick={openEventModal} className={desktopNavClass("events")}>
              Events
            </button>
            <Link href="/#visit" className={desktopNavClass("visit")} aria-current={activeSection === "visit" ? "location" : undefined}>
              Location
            </Link>
          </nav>

          <div className="flex shrink-0 items-center justify-end gap-2 sm:gap-2.5">
            {phoneHref && (
              <a href={phoneHref} className="hidden h-11 w-11 items-center justify-center rounded-full border border-[#e7dbd0] bg-white text-[#44382f] transition-colors hover:border-[#ff7a00] hover:bg-[#fff8f1] hover:text-[#c55c00] lg:inline-flex" aria-label={`Call ${phone}`} title={`Call ${phone}`}>
                <PhoneIcon className="h-4 w-4" />
              </a>
            )}
            {whatsappHref && (
              <a href={whatsappHref} target="_blank" rel="noreferrer" className="hidden h-11 w-11 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors hover:border-emerald-400 hover:bg-emerald-100 lg:inline-flex" aria-label="Chat with us on WhatsApp" title="WhatsApp">
                <WhatsAppIcon className="h-4 w-4" />
              </a>
            )}
            <a href={menuPage ? "#dishes" : "/menu"} className="inline-flex min-h-11 items-center rounded-full bg-[#193b40] px-3 text-xs font-black text-white xl:hidden">Menu</a>
            <button
              type="button"
              aria-label="Scan Table QR"
              onClick={() => setIsScannerOpen(true)}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#ff7a00] px-3.5 text-xs font-black text-white shadow-[0_8px_20px_rgba(255,122,0,0.24)] transition-all hover:-translate-y-0.5 hover:bg-[#e66e00] hover:shadow-[0_11px_24px_rgba(255,122,0,0.3)] active:translate-y-0 active:scale-[0.98] sm:px-4"
            >
              <CameraIcon className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Scan Table QR</span>
              <span className="hidden min-[480px]:inline sm:hidden">Scan QR</span>
            </button>

            <button
              type="button"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#e5dcd3] bg-white text-[#44382f] transition-colors hover:border-[#ff7a00] hover:bg-[#fff7ef] hover:text-[#c55c00] xl:hidden"
              aria-label={mobileNavOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMobileNavOpen((open) => !open)}
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                {mobileNavOpen ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <nav
            id="mobile-navigation"
            aria-label="Mobile navigation"
            className="mx-auto mt-2 max-h-[calc(100dvh-7rem)] max-w-[1220px] overflow-y-auto rounded-2xl border border-[#e8ded3] bg-white p-3 shadow-xl xl:hidden"
          >
            <div className="mb-2 flex items-center justify-between border-b border-stone-100 px-2 pb-2.5">
              <span className="text-xs font-black uppercase tracking-[0.16em] text-stone-500">Explore</span>
              <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${restaurantOpen ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-rose-200 bg-rose-50 text-rose-700"}`}>
                {restaurantOpen ? "Open now" : "Closed now"}
              </span>
            </div>
            <div className="grid gap-1">
              <a
                href={menuPage ? "#dishes" : "/menu"}
                className={mobileNavClass("food-items")}
                onClick={() => setMobileNavOpen(false)}
              >
                <FoodNavIcon />
                Menu
              </a>
              <Link
                href="/#gallery"
                className={mobileNavClass("gallery")}
                onClick={() => setMobileNavOpen(false)}
              >
                <CameraIcon className="h-4 w-4" />
                Gallery
              </Link>
              <Link
                href="/#atmosphere"
                className={mobileNavClass("atmosphere")}
                onClick={() => setMobileNavOpen(false)}
              >
                <AmbianceNavIcon />
                About Us
              </Link>
              <button
                type="button"
                onClick={openEventModal}
                className={mobileNavClass("events")}
              >
                <CalendarNavIcon />
                Party &amp; Event Booking
              </button>
              <Link
                href="/#visit"
                className={mobileNavClass("visit")}
                onClick={() => setMobileNavOpen(false)}
              >
                <LocationIcon className="h-4 w-4" />
                Location & Hours
              </Link>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-stone-100 pt-3">
              <a href={phoneHref} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#e8ded3] bg-[#faf7f3] px-3 text-xs font-black text-[#44382f] hover:border-[#ff7a00] hover:text-[#c55c00]">
                <PhoneIcon className="h-4 w-4" /> Call
              </a>
              <a href={whatsappHref} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-black text-emerald-700 hover:bg-emerald-100">
                <WhatsAppIcon className="h-4 w-4" /> WhatsApp
              </a>
            </div>
          </nav>
        )}
      </header>
    </>
  );

  return { header, restaurantOpen, settings, brand, phone, phoneHref, whatsappHref, openEventModal, setIsScannerOpen };
}

export default function MenuHeader() {
  return useRestaurantHeader(true).header;
}
