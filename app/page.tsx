"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import EventPrebookingForm from "@/components/EventPrebookingForm";
import EventGallery from "@/components/EventGallery";
import PhotoGallery from "@/components/PhotoGallery";
import TableQRScannerModal from "@/components/TableQRScannerModal";
import CurvedMenuLoop from "@/components/react-bits/CurvedMenuLoop";
import GradientText from "@/components/react-bits/GradientText";
import FlyingButton from "@/components/react-bits/FlyingButton";
import Magnet from "@/components/react-bits/Magnet";
import ScrollExpand from "@/components/react-bits/ScrollExpand";
import SpotlightCard from "@/components/react-bits/SpotlightCard";
import type { RestaurantSettings } from "@/lib/types";

const foodItems = [
  {
    id: "tandoor",
    name: "Tandoor Starters",
    shortTitle: "Paneer tikka, kebabs and tandoori favourites",
    image: "/food/tandoor-starters.jpg",
  },
  {
    id: "chinese",
    name: "Chinese Favourites",
    shortTitle: "Noodles, fried rice, chilli paneer and Manchurian",
    image: "/food/chinese-favourites.jpg",
  },
  {
    id: "coffee",
    name: "Coffee & Hot Drinks",
    shortTitle: "Hot coffee, cold coffee and chocolate coffee",
    image: "/food/coffee-hot-drinks.jpg",
  },
  {
    id: "drinks",
    name: "Shakes & Mocktails",
    shortTitle: "Classic shakes, fruit punch, mojitos and coolers",
    image: "/food/shakes-mocktails.jpg",
  },
];

const menuLoopText =
  "INDIAN & TANDOOR ✦ CHINESE STARTERS ✦ BIRYANI ✦ NOODLES & RICE ✦ ROLLS & LIGHT BITES ✦ COFFEE & SHAKES ✦ MOCKTAILS ✦ DESSERTS ✦";

function CameraIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
}

function LocationIcon({ className = "h-5 w-5 text-[#ff7a00]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function ClockIcon({ className = "h-5 w-5 text-[#ff7a00]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function PhoneIcon({ className = "h-5 w-5 text-[#ff7a00]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

function MailIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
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

export default function HomePage() {
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [activeSection, setActiveSection] = useState("");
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
  }, []);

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

  const brand = settings?.name || "Z CAFE & RESTRO";
  const openingHours = settings?.opening_hours || "11:00 AM - 11:00 PM";
  const address = settings?.address || "First Floor, Z CAFE & RESTRO, Beur Jail Road, Anisabad, Patna, Bihar 800002";
  const phone = settings?.phone && !settings.phone.includes("98765") ? settings.phone : "+91 88093 61802";
  const phoneHref = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : "";
  const whatsappNumber = phone.replace(/\D/g, "");
  const whatsappHref = whatsappNumber ? `https://wa.me/${whatsappNumber}` : "";
  const email = settings?.email || "contact@zcaferestro.in";
  const emailHref = `mailto:${email}`;
  const restaurantOpen = settings?.is_open ?? settings?.is_ordering_enabled !== false;
  const desktopNavClass = (sectionId: string) => `inline-flex min-h-11 items-center rounded-full px-4 transition-all ${activeSection === sectionId
      ? "bg-white text-[#c55c00] shadow-sm ring-1 ring-orange-900/5"
      : "hover:bg-white hover:text-[#d86400] hover:shadow-sm"
    }`;
  const mobileNavClass = (sectionId: string) => `flex min-h-11 items-center gap-3 rounded-xl px-4 text-sm font-bold transition-colors ${activeSection === sectionId
      ? "bg-[#fff3e8] text-[#b65300]"
      : "text-[#444] hover:bg-[#fff3e8] hover:text-[#b65300]"
    }`;

  return (
    <main className="app-shell overflow-x-clip text-[#242424]">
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

      {/* Top Banner (Responsive) */}
      <div className="border-b border-orange-100 bg-[#fff3e8] px-3 py-2 text-[11px] font-semibold text-[#6f3c16] sm:text-xs">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2">
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              {restaurantOpen && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />}
              <span className={`relative inline-flex h-2 w-2 rounded-full ${restaurantOpen ? "bg-emerald-400" : "bg-rose-400"}`} />
            </span>
            <span className="truncate">{restaurantOpen ? "Open now" : "Closed now"}: {openingHours} · Beur Jail Road, Anisabad</span>
          </p>

          <div className="hidden shrink-0 items-center gap-3 sm:flex">
            {phoneHref && <a href={phoneHref} className="font-bold text-[#b65300] hover:underline">Call {phone}</a>}
            {whatsappHref && <a href={whatsappHref} target="_blank" rel="noreferrer" className="font-bold text-emerald-700 hover:underline">WhatsApp</a>}
          </div>
        </div>
      </div>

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
            <a href="/menu" className={desktopNavClass("food-items")} aria-current={activeSection === "food-items" ? "location" : undefined}>
              Menu
            </a>
            <a href="#gallery" className={desktopNavClass("gallery")} aria-current={activeSection === "gallery" ? "location" : undefined}>
              Gallery
            </a>
            <a href="#atmosphere" className={desktopNavClass("atmosphere")} aria-current={activeSection === "atmosphere" ? "location" : undefined}>
              About
            </a>
            <button type="button" onClick={openEventModal} className={desktopNavClass("events")}>
              Events
            </button>
            <a href="#visit" className={desktopNavClass("visit")} aria-current={activeSection === "visit" ? "location" : undefined}>
              Location
            </a>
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
            <Link
              href="/menu"
              className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full bg-[#193b40] px-3 text-xs font-black text-white transition-colors hover:bg-[#28565c] sm:px-4"
            >
              <span className="hidden sm:inline">View&nbsp;</span>Menu
            </Link>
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
            className="mx-auto mt-2 max-w-[1220px] rounded-2xl border border-[#e8ded3] bg-white p-3 shadow-xl xl:hidden"
          >
            <div className="mb-2 flex items-center justify-between border-b border-stone-100 px-2 pb-2.5">
              <span className="text-xs font-black uppercase tracking-[0.16em] text-stone-500">Explore</span>
              <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${restaurantOpen ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-rose-200 bg-rose-50 text-rose-700"}`}>
                {restaurantOpen ? "Open now" : "Closed now"}
              </span>
            </div>
            <div className="grid gap-1">
              <a
                href="/menu"
                className={mobileNavClass("food-items")}
                onClick={() => setMobileNavOpen(false)}
              >
                <FoodNavIcon />
                Menu
              </a>
              <a
                href="#gallery"
                className={mobileNavClass("gallery")}
                onClick={() => setMobileNavOpen(false)}
              >
                <CameraIcon className="h-4 w-4" />
                Gallery
              </a>
              <a
                href="#atmosphere"
                className={mobileNavClass("atmosphere")}
                onClick={() => setMobileNavOpen(false)}
              >
                <AmbianceNavIcon />
                About Us
              </a>
              <button
                type="button"
                onClick={openEventModal}
                className={mobileNavClass("events")}
              >
                <CalendarNavIcon />
                Party &amp; Event Booking
              </button>
              <a
                href="#visit"
                className={mobileNavClass("visit")}
                onClick={() => setMobileNavOpen(false)}
              >
                <LocationIcon className="h-4 w-4" />
                Location & Hours
              </a>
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

      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-[#fffaf5] px-4 pb-0 pt-10 sm:px-6 sm:pt-14 lg:px-8 lg:pt-16" aria-labelledby="hero-restaurant-heading">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 top-0 h-80 w-80 rounded-full bg-[#ffb067]/20 blur-[110px]" />
          <div className="absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-[#ffd8b5]/30 blur-[130px]" />
          <div className="absolute inset-0 opacity-[0.22] [background-image:radial-gradient(circle_at_center,#d8bba2_1px,transparent_1px)] [background-size:28px_28px]" />
        </div>

        <div className="relative mx-auto max-w-[1240px]">
          <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
            <div className="flex w-full flex-col items-center">
              <div className="inline-flex min-h-9 items-center gap-2 rounded-full border border-orange-200 bg-white/85 px-3.5 text-[11px] font-black uppercase tracking-[0.16em] text-[#a84900] shadow-sm backdrop-blur-md">
                <span className={`h-2 w-2 rounded-full ${restaurantOpen ? "bg-emerald-400" : "bg-rose-400"}`} aria-hidden="true" />
                {restaurantOpen ? "Open now" : "Currently closed"} · {openingHours}
              </div>

              <h1 id="hero-restaurant-heading" className="mt-6 flex w-full flex-col items-center text-center text-4xl font-black leading-[0.98] tracking-[-0.045em] text-[#201914] sm:text-6xl lg:text-7xl">
                <span className="block">Good food.</span>
                <GradientText className="block pb-1 text-center">Great moments.</GradientText>
              </h1>

              <p className="mx-auto mt-6 max-w-xl text-center text-sm font-medium leading-7 text-[#6b5d52] sm:text-base">
                Welcome to {brand}, a neighbourhood café and restaurant in Anisabad, Patna. Join us for Indian and Chinese favourites, tandoor dishes, biryani, coffee, shakes, and mocktails.
              </p>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <Magnet>
                  <a href="/menu" className="inline-flex min-h-12 items-center gap-2.5 rounded-full bg-[#ff7a00] px-5 text-sm font-black text-white shadow-[0_14px_36px_rgba(255,122,0,0.25)] transition-colors hover:bg-[#e96f00] active:bg-[#cf6200]">
                    Explore our food
                    <span aria-hidden="true">→</span>
                  </a>
                </Magnet>
                <button type="button" onClick={openEventModal} className="inline-flex min-h-12 items-center rounded-full border border-[#ded2c7] bg-white/85 px-5 text-sm font-black text-[#44382f] transition-colors hover:border-[#ff7a00] hover:text-[#b65300]">
                  Book a party or event
                </button>
              </div>

              <p className="mx-auto mt-7 flex max-w-2xl items-start justify-center gap-2 text-xs font-bold leading-5 text-[#79685b]"><LocationIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#ff7a00]" />{address}</p>
            </div>
          </div>
        </div>

        <div className="relative mt-10 sm:mt-14">
          <ScrollExpand
            src="/z-cafe-exterior-hero.png"
            alt="Z Cafe & Restro exterior in Anisabad, Patna"
            startWidth={88}
            startHeight={78}
            startRadius={30}
            endRadius={20}
            mediaZoom={1.04}
            scrollDistance={0.1}
            holdDistance={0}
            smoothing={0.08}
            overlayScrim={0}
            useWindowScroll
          />
        </div>

        <div className="mt-6 -mx-4 border-y border-orange-100 sm:-mx-6 lg:-mx-8">
          <CurvedMenuLoop text={menuLoopText} />
        </div>
      </section>

      {/* FOOD ITEMS SECTION (RESPONSIVE GRID FOR MOBILE, TABLET & LAPTOP) */}
      <section id="food-items" className="scroll-mt-20 bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20" aria-labelledby="creations-heading">
        <div className="mx-auto max-w-[1280px]">
          <div className="text-center max-w-xl mx-auto">
            <span className="text-[10px] font-black uppercase tracking-widest text-[#d86400]">
              A taste of our menu
            </span>
            <h2 id="creations-heading" className="mt-1.5 sm:mt-2 text-2xl sm:text-3xl lg:text-4xl font-black text-[#1f1b17] tracking-tight">
              Something for every craving
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#776b61]">Explore a wide selection across Indian, Chinese, tandoor, biryani, drinks, and desserts.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3 text-sm font-bold">
              <Link href="/menu" className="rounded-full bg-[#193b40] px-5 py-3 text-white">View full menu &amp; prices</Link>
              <a href="/restaurant-menu/z-cafe-menu.pdf" download className="rounded-full border border-stone-300 px-5 py-3">Download PDF ↓</a>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:mt-10 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4">
            {foodItems.map((dish) => (
              <SpotlightCard
                key={dish.id}
                spotlightColor="rgba(255, 122, 0, 0.16)"
                className="group rounded-2xl border border-[#eee4d8] bg-[#fffcf9] p-2.5 transition-all duration-300 hover:-translate-y-1 hover:border-[#ff7a00] hover:shadow-lg sm:rounded-[24px] sm:p-3"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl sm:rounded-[18px] bg-[#1a1816]">
                  <Image
                    src={dish.image}
                    alt={dish.name}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>

                <div className="mt-2.5 sm:mt-3 px-1.5 pb-1">
                  <h3 className="text-sm sm:text-base font-black text-[#1f1b17] group-hover:text-[#ff7a00] transition-colors">
                    {dish.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-5 text-[#776b61]">{dish.shortTitle}</p>
                </div>
              </SpotlightCard>
            ))}
          </div>

          <div className="relative mt-10 h-[300px] overflow-hidden rounded-[28px] border border-orange-100 bg-gradient-to-br from-[#fffaf5] to-[#fff1e2] sm:mt-12">
            <div className="pointer-events-none absolute inset-x-0 top-6 z-[2] px-5 text-center">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-[#c55c00]">Dining with us?</p>
              <p className="mt-1 text-sm font-bold text-[#5f5045]">Scan the QR code at your table to place an order.</p>
            </div>
            <FlyingButton
              theme="light"
              size="medium"
              altitude={88}
              hoverTime={1.6}
              jets={2}
              thrusters
              trigger="hover"
              carryCursor={false}
              smoke={0.55}
              turbulence={0.45}
              wobble={0.4}
              ramp={false}
              thrustColor="#ff9a3c"
              smokeColor="#eadfd5"
              buttonColor="#ff7a00"
              textColor="#ffffff"
              onClick={() => setIsScannerOpen(true)}
            >
              Scan QR to order
            </FlyingButton>
          </div>
        </div>
      </section>

      <EventGallery onBook={openEventModal} />

      {/* PHOTO GALLERY */}
      <PhotoGallery />

      {/* ABOUT THE RESTAURANT */}
      <section id="atmosphere" className="scroll-mt-20 border-y border-orange-100 bg-[#fff8f1] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20" aria-labelledby="ambiance-heading">
        <div className="mx-auto max-w-[1280px]">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-14">
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl shadow-[0_20px_45px_rgba(65,39,18,0.12)] sm:rounded-[28px]">
                <Image src="/food/tandoor-starters.jpg" alt="Tandoor favourites served at Z Cafe & Restro" fill sizes="(max-width: 1024px) 50vw, 25vw" className="object-cover" />
              </div>
              <div className="relative mt-8 aspect-[4/5] overflow-hidden rounded-2xl shadow-[0_20px_45px_rgba(65,39,18,0.12)] sm:rounded-[28px]">
                <Image src="/food/shakes-mocktails.jpg" alt="Shakes and mocktails from the Z Cafe & Restro menu" fill sizes="(max-width: 1024px) 50vw, 25vw" className="object-cover" />
              </div>
            </div>

            <div className="px-1 sm:px-0">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#c55c00]">
                About {brand}
              </span>
              <h2 id="ambiance-heading" className="mt-2 text-2xl font-black leading-tight tracking-tight text-[#1f1b17] sm:text-3xl lg:text-4xl">
                Familiar flavours, relaxed café moments.
              </h2>
              <p className="mt-4 text-sm leading-7 text-[#6b5d52]">
                Whether you are stopping by for coffee, sharing starters with friends, or sitting down for a full family meal, our menu brings together popular Indian and Chinese dishes in one welcoming place.
              </p>
              <p className="mt-3 text-sm leading-7 text-[#6b5d52]">
                Visit us on Beur Jail Road in Anisabad and enjoy your favourites at a pace that feels easy.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsScannerOpen(true)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#ff7a00] px-4 text-xs font-black text-white transition-colors hover:bg-[#e66e00] sm:px-5"
                >
                  <CameraIcon className="h-3.5 w-3.5" />
                  <span>Scan Table QR</span>
                </button>

                {phoneHref && (
                  <a
                    href={phoneHref}
                    className="inline-flex min-h-11 items-center rounded-full border border-[#e4d8cd] bg-white px-4 text-xs font-bold text-[#44382f] transition-colors hover:border-[#ff7a00] hover:text-[#b65300] sm:px-5"
                  >
                    Call: {phone}
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* LOCATION & HOURS SECTION (RESPONSIVE 3-COL / STACK) */}
      <section id="visit" className="scroll-mt-20 bg-gradient-to-br from-[#fffaf5] via-white to-[#fff3e8] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20" aria-labelledby="visit-heading">
        <div className="mx-auto max-w-[1280px]">
          <div className="text-center max-w-xl mx-auto">
            <span className="text-[10px] font-black uppercase tracking-widest text-[#d86400]">
              Visit Us
            </span>
            <h2 id="visit-heading" className="mt-1.5 sm:mt-2 text-2xl sm:text-3xl lg:text-4xl font-black text-[#1f1b17] tracking-tight">
              Location & Hours
            </h2>
          </div>

          <dl className="mt-8 sm:mt-10 grid gap-4 sm:gap-6 grid-cols-1 md:grid-cols-3">
            <SpotlightCard spotlightColor="rgba(255, 122, 0, 0.14)" className="rounded-2xl border border-[#eee4d8] bg-white p-5 shadow-sm sm:rounded-[24px] sm:p-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff0df]">
                <LocationIcon />
              </span>
              <dt className="mt-3.5 text-xs font-black uppercase tracking-wider text-[#d86400]">Address</dt>
              <dd className="mt-1 text-xs sm:text-sm font-extrabold text-[#242424] leading-relaxed">{address}</dd>
            </SpotlightCard>

            <SpotlightCard spotlightColor="rgba(255, 122, 0, 0.14)" className="rounded-2xl border border-[#eee4d8] bg-white p-5 shadow-sm sm:rounded-[24px] sm:p-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff0df]">
                <ClockIcon />
              </span>
              <dt className="mt-3.5 text-xs font-black uppercase tracking-wider text-[#d86400]">Service Hours</dt>
              <dd className="mt-1 text-base sm:text-lg font-black text-[#242424]">{openingHours}</dd>
              <p className="mt-1 text-xs text-[#776b61]">Monday through Sunday</p>
            </SpotlightCard>

            <SpotlightCard spotlightColor="rgba(255, 122, 0, 0.14)" className="rounded-2xl border border-[#eee4d8] bg-white p-5 shadow-sm sm:rounded-[24px] sm:p-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff0df]">
                <PhoneIcon />
              </span>
              <dt className="mt-3.5 text-xs font-black uppercase tracking-wider text-[#d86400]">Contact & Support</dt>
              <dd className="mt-1 space-y-0.5 text-sm sm:text-base font-black text-[#242424]">
                <div>{phoneHref ? <a href={phoneHref} className="hover:text-[#ff7a00]">{phone}</a> : phone}</div>
                <div><a href="tel:06124615932" className="hover:text-[#ff7a00]">0612-4615932</a></div>
              </dd>
              <dd className="mt-2 space-y-1 text-xs sm:text-sm font-bold text-[#d86400]">
                <div>
                  <a href={emailHref} className="hover:underline inline-flex items-center gap-1.5">
                    <MailIcon className="h-3.5 w-3.5" />
                    {email}
                  </a>
                </div>
                <div>
                  <a href="mailto:zcaferestro@gmail.com" className="hover:underline inline-flex items-center gap-1.5">
                    <MailIcon className="h-3.5 w-3.5" />
                    zcaferestro@gmail.com
                  </a>
                </div>
              </dd>
            </SpotlightCard>
          </dl>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-[#e8ded3] bg-white px-4 py-7 sm:px-6 sm:py-8 text-xs text-[#707070] lg:px-8">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-4 sm:flex-row">
          <BrandLogo name={brand} subtitle="GOOD FOOD • GREAT VIBES • TOGETHER" />

          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 font-bold text-[#554a41]">
            <a href="/menu" className="hover:text-[#ff7a00]">Food Items</a>
            <a href="#gallery" className="hover:text-[#ff7a00]">Gallery</a>
            <a href="#atmosphere" className="hover:text-[#ff7a00]">Ambiance</a>
            <button type="button" onClick={openEventModal} className="hover:text-[#ff7a00]">Book an Event</button>
            <a href="#visit" className="hover:text-[#ff7a00]">Location</a>
            <a href={emailHref} className="hover:text-[#ff7a00] inline-flex items-center gap-1">
              <MailIcon className="h-3 w-3" />
              Support
            </a>
            <Link href="/auth" className="hover:text-[#ff7a00]">Staff</Link>
          </div>

          <p className="text-[11px] text-[#888]">© {brand}. All rights reserved.</p>
          <div className="flex items-center gap-4 text-[11px] text-[#999]">
            <Link href="/privacy-policy" className="hover:text-[#ff7a00]">Privacy Policy</Link>
            <Link href="/terms-and-conditions" className="hover:text-[#ff7a00]">Terms & Conditions</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
