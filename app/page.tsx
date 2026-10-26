"use client";

import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import BrandLogo from "@/components/BrandLogo";
import TableQRScannerModal from "@/components/TableQRScannerModal";
import type { RestaurantSettings } from "@/lib/types";

const foodItems = [
  {
    id: "burger",
    name: "Artisan Double Smash Burger",
    shortTitle: "Smash Burger",
    image: "/food/burger.jpg",
  },
  {
    id: "pizza",
    name: "Wood-Fired Neapolitan Pizza",
    shortTitle: "Neapolitan Pizza",
    image: "/food/pizza.jpg",
  },
  {
    id: "coffee",
    name: "Velvet Rosetta Artisan Latte",
    shortTitle: "Artisan Coffee",
    image: "/food/coffee.jpg",
  },
  {
    id: "sizzler",
    name: "Sizzling Tandoori Tikka Platter",
    shortTitle: "Sizzling Platter",
    image: "/food/sizzler.jpg",
  },
  {
    id: "drinks",
    name: "Passionfruit Mojito & Hazelnut Shake",
    shortTitle: "Craft Coolers",
    image: "/food/drinks.jpg",
  },
];

const marqueeVibeItems = [
  "WOOD-FIRED PIZZAS",
  "ARTISAN SMASH BURGERS",
  "SPECIALTY ARABICA ESPRESSO",
  "SIZZLING PLATTERS",
  "HANDCRAFTED SHAKES",
  "COZY AMBIENCE",
  "AUTHENTIC INGREDIENTS",
  "GOURMET EXCELLENCE",
];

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

export default function HomePage() {
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [activeDishIndex, setActiveDishIndex] = useState(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  // Scroll animation state
  const [scrollY, setScrollY] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const heroRef = useRef<HTMLElement | null>(null);

  // Touch swipe support for mobile
  const touchStartXRef = useRef<number | null>(null);

  // Suspense Opening Loading Screen States
  const [introProgress, setIntroProgress] = useState(0);
  const [introPhase, setIntroPhase] = useState<"building" | "opening" | "completed">("building");

  useEffect(() => {
    const motionPref = window.matchMedia("(prefers-reduced-motion: reduce)");
    const alreadySeen = typeof window !== "undefined" && window.sessionStorage?.getItem("zcafe_intro_seen");
    if (motionPref.matches || alreadySeen) {
      setIntroPhase("completed");
      return;
    }
    try {
      window.sessionStorage?.setItem("zcafe_intro_seen", "1");
    } catch {}

    const timeouts: number[] = [];
    timeouts.push(window.setTimeout(() => setIntroProgress(50), 100));
    timeouts.push(window.setTimeout(() => setIntroProgress(100), 320));
    timeouts.push(window.setTimeout(() => setIntroPhase("opening"), 520));
    timeouts.push(window.setTimeout(() => setIntroPhase("completed"), 800));

    return () => timeouts.forEach((id) => window.clearTimeout(id));
  }, []);

  // Track scroll position for dynamic multi-image hero animation
  useEffect(() => {
    let ticking = false;

    function handleScroll() {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const y = window.scrollY;
          setScrollY(y);
          if (heroRef.current) {
            const total = heroRef.current.offsetHeight || 800;
            const progress = Math.max(0, Math.min(1, y / total));
            setScrollProgress(progress);
          }
          ticking = false;
        });
        ticking = true;
      }
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Auto cycle dishes slowly
  useEffect(() => {
    const interval = window.setInterval(() => {
      setActiveDishIndex((prev) => (prev + 1) % foodItems.length);
    }, 5000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSettings() {
      try {
        const res = await fetch("/api/settings", { signal: controller.signal });
        if (!res.ok) return;
        const data = (await res.json()) as { settings?: RestaurantSettings | null };
        setSettings(data.settings ?? null);
      } catch {}
    }

    void loadSettings();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileNavOpen(false);
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

  // Touch swipe handlers for mobile
  function handleTouchStart(e: React.TouchEvent) {
    touchStartXRef.current = e.touches[0].clientX;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartXRef.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartXRef.current - touchEndX;

    if (Math.abs(diff) > 40) {
      if (diff > 0) {
        // swipe left -> next dish
        setActiveDishIndex((prev) => (prev + 1) % foodItems.length);
      } else {
        // swipe right -> prev dish
        setActiveDishIndex((prev) => (prev - 1 + foodItems.length) % foodItems.length);
      }
    }
    touchStartXRef.current = null;
  }

  const brand = settings?.name || "Z CAFE & RESTRO";
  const openingHours = settings?.opening_hours || "11:00 AM - 11:00 PM";
  const address = settings?.address || "First Floor, Z CAFE & RESTRO, Beur Jail Road, Anisabad, Patna, Bihar 800002";
  const phone = settings?.phone || "+91 98765 43210";
  const phoneHref = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : "";
  const activeDish = foodItems[activeDishIndex];

  return (
    <main className="app-shell overflow-x-clip text-[#242424]">
      {/* Table QR Camera Scanner Modal */}
      <TableQRScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
      />

      {/* Intro Curtain Screen */}
      {introPhase !== "completed" && (
        <aside
          aria-label="Welcome to Z Cafe & Restro"
          role="status"
          aria-live="polite"
          className={`fixed inset-0 z-50 flex flex-col justify-between bg-[#141210] text-white overflow-hidden transition-transform duration-[700ms] ease-[cubic-bezier(0.85,0,0.15,1)] ${
            introPhase === "opening" ? "-translate-y-full pointer-events-none" : "translate-y-0"
          }`}
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
            <div className="h-[480px] w-[480px] rounded-full border border-orange-500/20" />
            <div className="absolute h-80 w-80 rounded-full bg-[#ff7a00]/20 blur-[110px]" />
          </div>

          <div className="relative z-10 flex items-center justify-between px-5 py-5 sm:px-10">
            <span className="text-[10px] font-black tracking-[0.24em] uppercase text-orange-200/90 sm:text-xs">
              {brand}
            </span>
            <span className="font-mono text-xs font-black tracking-wider text-[#ff7a00]">
              [{introProgress}%]
            </span>
          </div>

          <div className="relative z-10 mx-auto flex flex-col items-center justify-center px-4 text-center">
            <div className="relative mb-4 w-60 sm:w-72 overflow-hidden rounded-2xl sm:rounded-3xl border border-[#d4af37]/45 bg-[#12100e] p-2 shadow-[0_20px_50px_rgba(0,0,0,0.85)] ring-1 ring-amber-400/30">
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl sm:rounded-2xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/image.png" alt={brand} className="h-full w-full object-cover" />
                <div className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/15" />
              </div>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black tracking-widest uppercase text-white">
              {brand}
            </h2>

            <p className="mt-1.5 text-xs font-bold tracking-[0.22em] uppercase text-amber-400">
              Good Food • Great Vibes • Together
            </p>

            <div className="mt-4 h-1 w-52 sm:w-72 overflow-hidden rounded-full bg-white/10 p-px">
              <div
                className="h-full suspense-progress-bar rounded-full transition-all duration-300 ease-out"
                style={{ width: `${introProgress}%` }}
              />
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-end px-5 py-5 sm:px-10">
            <button
              type="button"
              onClick={() => setIntroPhase("completed")}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-4 py-1.5 text-xs font-bold text-white/80 transition-all hover:bg-orange-500/20 hover:text-white"
            >
              <span>Enter</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </aside>
      )}

      {/* Top Banner (Responsive) */}
      <div className="bg-[#1f1d1b] px-3 py-2 text-[11px] sm:text-xs font-semibold text-white/90">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2">
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <span className="truncate">Open Daily: {openingHours} · Beur Jail Road, Anisabad</span>
          </p>

          {phone && (
            <a href={phoneHref} className="hidden sm:inline-block shrink-0 text-orange-300 font-bold hover:underline">
              {phone}
            </a>
          )}
        </div>
      </div>

      {/* Main Sticky Header (Desktop, Tablet & Mobile) */}
      <header className="sticky top-0 z-40 bg-[#fffaf5]/95 px-3 py-2 sm:py-3 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex min-h-[54px] sm:min-h-[66px] max-w-[1280px] items-center justify-between gap-2 rounded-full border border-white/90 bg-white/95 px-3 sm:px-6 shadow-[0_10px_35px_rgba(54,39,27,.06)] ring-1 ring-orange-900/5">
          <BrandLogo
            name={brand}
            subtitle="GOOD FOOD • GREAT VIBES • TOGETHER"
            className="shrink min-w-0"
          />

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 rounded-full border border-[#eee5dc] bg-[#f9f5f0] p-1 text-xs font-bold text-[#554a41] md:flex">
            <a href="#food-items" className="rounded-full px-3.5 py-1.5 hover:bg-white hover:text-[#d86400] transition-colors">
              Food Items
            </a>
            <a href="#atmosphere" className="rounded-full px-3.5 py-1.5 hover:bg-white hover:text-[#d86400] transition-colors">
              Ambiance
            </a>
            <a href="#visit" className="rounded-full px-3.5 py-1.5 hover:bg-white hover:text-[#d86400] transition-colors">
              Location
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Camera Scan Button in Header */}
            <button
              type="button"
              onClick={() => setIsScannerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#ff7a00] px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-black text-white shadow-[0_4px_14px_rgba(255,122,0,0.22)] transition-all hover:bg-[#e66e00] active:scale-95 whitespace-nowrap shrink-0"
            >
              <CameraIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline whitespace-nowrap">Scan Table QR</span>
              <span className="inline sm:hidden whitespace-nowrap text-[11px]">Scan QR</span>
            </button>

            <Link
              href="/auth"
              className="hidden lg:inline-flex items-center rounded-full border border-[#eee0d2] bg-[#fdf9f5] px-3.5 py-1.5 text-xs font-bold text-[#44382f] hover:border-[#ff7a00] hover:text-[#ff7a00] transition-colors shrink-0"
            >
              Staff
            </Link>

            <button
              type="button"
              className="h-8 w-8 min-h-[32px] min-w-[32px] shrink-0 rounded-full flex items-center justify-center border border-[#e5dcd3] bg-white text-[#444] hover:bg-[#f9f5f0] transition-colors md:hidden"
              aria-label="Navigation menu"
              onClick={() => setMobileNavOpen((open) => !open)}
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <nav
            aria-label="Mobile navigation"
            className="mx-auto mt-2 max-w-[1280px] rounded-2xl border border-[#e8ded3] bg-white p-3 shadow-xl md:hidden"
          >
            <div className="mb-2 pb-2.5 border-b border-stone-100 px-2 flex items-center justify-between">
              <BrandLogo size="sm" name={brand} subtitle="GOOD FOOD • GREAT VIBES • TOGETHER" />
              <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                Open Daily
              </span>
            </div>
            <div className="grid gap-1">
              <a
                href="#food-items"
                className="rounded-xl px-4 py-2 text-sm font-semibold text-[#444] hover:bg-[#fff3e8] hover:text-[#b65300]"
                onClick={() => setMobileNavOpen(false)}
              >
                Food Items
              </a>
              <a
                href="#atmosphere"
                className="rounded-xl px-4 py-2 text-sm font-semibold text-[#444] hover:bg-[#fff3e8] hover:text-[#b65300]"
                onClick={() => setMobileNavOpen(false)}
              >
                Ambiance
              </a>
              <a
                href="#visit"
                className="rounded-xl px-4 py-2 text-sm font-semibold text-[#444] hover:bg-[#fff3e8] hover:text-[#b65300]"
                onClick={() => setMobileNavOpen(false)}
              >
                Location & Hours
              </a>
              <Link
                href="/auth"
                className="rounded-xl px-4 py-2 text-sm font-semibold text-[#444] hover:bg-[#fff3e8] hover:text-[#b65300]"
                onClick={() => setMobileNavOpen(false)}
              >
                Staff Portal
              </Link>
            </div>
          </nav>
        )}
      </header>

      {/* HERO SECTION: ADAPTIVE MULTI-IMAGE CULINARY STAGE FOR PHONE, TABLET & LAPTOP */}
      <section
        ref={heroRef}
        className="relative overflow-hidden border-b border-[#e8ded3] bg-gradient-to-b from-[#fffaf5] via-[#fff4e8] to-[#ffeedc] px-3.5 pt-6 pb-10 sm:px-6 sm:pt-10 sm:pb-16 lg:px-8 lg:pt-12 lg:pb-20"
        aria-labelledby="hero-restaurant-heading"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          <div className="h-[480px] w-[480px] sm:h-[650px] sm:w-[650px] lg:h-[850px] lg:w-[850px] rounded-full border border-[#ff7a00]/10" />
          <div className="absolute -top-24 h-72 w-72 sm:h-96 sm:w-96 rounded-full bg-[#ff7a00]/15 blur-[120px]" />
        </div>

        <div className="relative mx-auto max-w-[1360px]">
          {/* Header Title & Pitch */}
          <div className="flex flex-col items-center justify-center text-center px-2">
            <span className="rounded-full border border-orange-200/90 bg-white/95 px-3.5 py-1 text-[11px] sm:text-xs font-black tracking-wider uppercase text-[#ff7a00] shadow-sm">
              {brand}
            </span>

            <h1
              id="hero-restaurant-heading"
              className="mt-4 sm:mt-5 max-w-4xl font-black tracking-[-0.04em] text-[#1f1b17] text-3xl sm:text-5xl md:text-6xl lg:text-7xl leading-[1.08]"
            >
              Crafted With Passion. <br />
              <span className="bg-gradient-to-r from-[#ff7a00] via-[#e65c00] to-[#b64000] bg-clip-text text-transparent">
                Served To Perfection.
              </span>
            </h1>

            <p className="mt-2.5 sm:mt-3 max-w-xl text-xs sm:text-sm md:text-base font-medium text-[#6b5d52] leading-relaxed">
              From stone oven pizzas and double smash burgers to artisan coffee and smoking sizzlers.
            </p>

            {/* ACTION BUTTONS: SCAN TABLE QR BUTTON (CAMERA OPEN) */}
            <div className="mt-5 sm:mt-6 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setIsScannerOpen(true)}
                className="group inline-flex items-center gap-2.5 rounded-full bg-[#1f1d1b] pl-5 pr-2 py-2 sm:py-2.5 text-xs sm:text-sm font-black text-white shadow-xl transition-all duration-300 hover:bg-[#ff7a00] hover:scale-105 active:scale-95"
              >
                <CameraIcon className="h-4 w-4 text-[#ff7a00] group-hover:text-white transition-colors" />
                <span>Scan Table QR</span>
                <span className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-[#ff7a00] text-xs font-bold text-white group-hover:bg-[#1f1d1b]">
                  →
                </span>
              </button>

              <a
                href="#food-items"
                className="rounded-full border border-[#ded5cb] bg-white/90 px-4 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-[#44382f] hover:border-[#ff7a00] hover:text-[#ff7a00] transition-colors"
              >
                View Food Items
              </a>
            </div>

            {/* Dish Switcher Tabs (Touch scrollable on mobile, centered on desktop) */}
            <div className="mt-6 sm:mt-8 w-full max-w-2xl overflow-x-auto no-scrollbar py-1">
              <div className="flex items-center justify-start sm:justify-center gap-2 px-1">
                {foodItems.map((dish, idx) => {
                  const isActive = activeDishIndex === idx;
                  return (
                    <button
                      key={dish.id}
                      type="button"
                      onClick={() => setActiveDishIndex(idx)}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-black transition-all ${
                        isActive
                          ? "bg-[#1f1d1b] text-white shadow-md ring-2 ring-[#ff7a00]"
                          : "bg-white/90 text-[#554a41] border border-[#e8ded3] hover:border-[#ff7a00]"
                      }`}
                    >
                      {dish.shortTitle}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* MULTI-IMAGE CULINARY SHOWCASE */}
          <div className="relative mt-6 sm:mt-8 md:mt-10 min-h-[380px] sm:min-h-[460px] md:min-h-[540px] lg:min-h-[620px] w-full flex items-center justify-center">
            {/* Center Focal Spotlight Card (Touch swipeable on mobile + scroll parallax) */}
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative z-20 w-full max-w-[340px] sm:max-w-[460px] md:max-w-[500px] lg:max-w-[560px] rounded-2xl sm:rounded-[28px] lg:rounded-[32px] border-2 border-white bg-white/95 p-2.5 sm:p-4 shadow-[0_20px_60px_rgba(54,39,27,0.14)] backdrop-blur-xl transition-transform duration-300 ease-out"
              style={{
                transform: `translateY(${Math.min(20, scrollY * 0.04)}px) scale(${1 - Math.min(0.03, scrollProgress * 0.04)})`,
              }}
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl sm:rounded-[20px] lg:rounded-[24px] bg-[#1a1816]">
                <img
                  src={activeDish.image}
                  alt={activeDish.name}
                  className="h-full w-full object-cover transition-all duration-500 hover:scale-105 select-none"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent pointer-events-none" />

                {/* Dish Title Overlay */}
                <div className="absolute bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4 text-white">
                  <h3 className="text-base sm:text-xl md:text-2xl font-black text-white drop-shadow-md">
                    {activeDish.name}
                  </h3>
                </div>
              </div>

              {/* Mobile Swipe / Selector Indicator */}
              <div className="mt-2.5 flex items-center justify-between px-1 md:hidden">
                <span className="text-[10px] font-bold text-[#88776b]">Swipe or tap to change</span>
                <div className="flex gap-1.5">
                  {foodItems.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      aria-label={`Show dish ${i + 1}`}
                      onClick={() => setActiveDishIndex(i)}
                      className={`h-1.5 rounded-full transition-all ${
                        activeDishIndex === i ? "w-5 bg-[#ff7a00]" : "w-1.5 bg-[#dcd0c4]"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* SATELLITE DISH 1 (Laptop & Tablet: Top Left: Burger) */}
            <div
              onClick={() => setActiveDishIndex(0)}
              role="button"
              tabIndex={0}
              className="group absolute -left-2 lg:-left-6 top-2 lg:top-4 hidden md:block w-44 lg:w-56 cursor-pointer rounded-2xl border border-white/90 bg-white/90 p-2 shadow-lg backdrop-blur-md transition-all duration-300 hover:scale-105 hover:z-30 hover:border-[#ff7a00]"
              style={{
                transform: `translate3d(${-(scrollY * 0.1)}px, ${scrollY * 0.06}px, 0) rotate(${ -6 + scrollProgress * 5 }deg)`,
              }}
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl">
                <img src="/food/burger.jpg" alt="Artisan Burger" className="h-full w-full object-cover" />
              </div>
              <p className="mt-1.5 px-1 text-xs font-black text-[#242424] truncate">Artisan Burger</p>
            </div>

            {/* SATELLITE DISH 2 (Laptop & Tablet: Top Right: Pizza) */}
            <div
              onClick={() => setActiveDishIndex(1)}
              role="button"
              tabIndex={0}
              className="group absolute -right-2 lg:-right-6 top-2 hidden md:block w-44 lg:w-56 cursor-pointer rounded-2xl border border-white/90 bg-white/90 p-2 shadow-lg backdrop-blur-md transition-all duration-300 hover:scale-105 hover:z-30 hover:border-[#ff7a00]"
              style={{
                transform: `translate3d(${scrollY * 0.12}px, ${-(scrollY * 0.05)}px, 0) rotate(${ 5 - scrollProgress * 6 }deg)`,
              }}
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl">
                <img src="/food/pizza.jpg" alt="Woodfired Pizza" className="h-full w-full object-cover" />
              </div>
              <p className="mt-1.5 px-1 text-xs font-black text-[#242424] truncate">Neapolitan Pizza</p>
            </div>

            {/* SATELLITE DISH 3 (Laptop only: Bottom Left: Coffee) */}
            <div
              onClick={() => setActiveDishIndex(2)}
              role="button"
              tabIndex={0}
              className="group absolute -left-2 bottom-4 hidden lg:block w-52 cursor-pointer rounded-2xl border border-white/90 bg-white/90 p-2 shadow-lg backdrop-blur-md transition-all duration-300 hover:scale-105 hover:z-30 hover:border-[#ff7a00]"
              style={{
                transform: `translate3d(${-(scrollY * 0.08)}px, ${-(scrollY * 0.08)}px, 0) rotate(${ -4 + scrollProgress * 4 }deg)`,
              }}
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl">
                <img src="/food/coffee.jpg" alt="Artisan Coffee" className="h-full w-full object-cover" />
              </div>
              <p className="mt-1.5 px-1 text-xs font-black text-[#242424] truncate">Artisan Coffee</p>
            </div>

            {/* SATELLITE DISH 4 (Laptop only: Bottom Right: Sizzler) */}
            <div
              onClick={() => setActiveDishIndex(3)}
              role="button"
              tabIndex={0}
              className="group absolute -right-2 bottom-4 hidden lg:block w-52 cursor-pointer rounded-2xl border border-white/90 bg-white/90 p-2 shadow-lg backdrop-blur-md transition-all duration-300 hover:scale-105 hover:z-30 hover:border-[#ff7a00]"
              style={{
                transform: `translate3d(${scrollY * 0.09}px, ${scrollY * 0.07}px, 0) rotate(${ 6 - scrollProgress * 5 }deg)`,
              }}
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl">
                <img src="/food/sizzler.jpg" alt="Sizzling Platter" className="h-full w-full object-cover" />
              </div>
              <p className="mt-1.5 px-1 text-xs font-black text-[#242424] truncate">Sizzling Platter</p>
            </div>
          </div>

          {/* Mobile Food Thumbnail Reel (Exclusive for Mobile & Tablet view) */}
          <div className="mt-5 block md:hidden w-full overflow-x-auto no-scrollbar py-2">
            <div className="flex gap-2.5 px-1">
              {foodItems.map((dish, idx) => {
                const isActive = activeDishIndex === idx;
                return (
                  <button
                    key={dish.id}
                    type="button"
                    onClick={() => setActiveDishIndex(idx)}
                    className={`shrink-0 flex items-center gap-2 rounded-xl p-1.5 pr-3 transition-all ${
                      isActive
                        ? "bg-white shadow-md ring-2 ring-[#ff7a00]"
                        : "bg-white/70 border border-[#e8ded3]"
                    }`}
                  >
                    <img src={dish.image} alt={dish.name} className="h-10 w-10 rounded-lg object-cover" />
                    <span className="text-xs font-black text-[#242424] whitespace-nowrap">{dish.shortTitle}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Marquee Ribbon */}
        <div className="mt-8 sm:mt-10 -mx-3.5 sm:-mx-6 lg:-mx-8 border-y border-orange-200/70 bg-[#1f1d1b] py-2.5 sm:py-3 text-white shadow-inner">
          <div className="animate-marquee-track flex items-center gap-6 sm:gap-8 text-[11px] sm:text-xs font-black uppercase tracking-wider text-white">
            {marqueeVibeItems.concat(marqueeVibeItems).map((text, idx) => (
              <span key={`${text}-${idx}`} className="flex items-center gap-6 sm:gap-8 shrink-0">
                <span className="flex items-center gap-2">
                  <span className="text-[#ff7a00] font-bold">•</span>
                  <span>{text}</span>
                </span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* FOOD ITEMS SECTION (RESPONSIVE GRID FOR MOBILE, TABLET & LAPTOP) */}
      <section id="food-items" className="scroll-mt-20 bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20" aria-labelledby="creations-heading">
        <div className="mx-auto max-w-[1280px]">
          <div className="text-center max-w-xl mx-auto">
            <span className="text-[10px] font-black uppercase tracking-widest text-[#d86400]">
              Culinary Highlights
            </span>
            <h2 id="creations-heading" className="mt-1.5 sm:mt-2 text-2xl sm:text-3xl lg:text-4xl font-black text-[#1f1b17] tracking-tight">
              Featured Food Items
            </h2>
          </div>

          {/* Responsive Grid: 1 Col on Phone, 2 Cols on Tablet, 3 Cols on Laptop */}
          <div className="mt-8 sm:mt-10 grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {foodItems.map((dish) => (
              <div
                key={dish.id}
                className="group overflow-hidden rounded-2xl sm:rounded-[24px] border border-[#eee4d8] bg-[#fffcf9] p-2.5 sm:p-3 transition-all duration-300 hover:border-[#ff7a00] hover:shadow-lg hover:-translate-y-1"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl sm:rounded-[18px] bg-[#1a1816]">
                  <img
                    src={dish.image}
                    alt={dish.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>

                <div className="mt-2.5 sm:mt-3 px-1.5 pb-1">
                  <h3 className="text-sm sm:text-base font-black text-[#1f1b17] group-hover:text-[#ff7a00] transition-colors">
                    {dish.name}
                  </h3>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AMBIANCE SECTION (RESPONSIVE STACK ON PHONE, 2 COLUMNS ON LAPTOP) */}
      <section id="atmosphere" className="scroll-mt-20 bg-[#1f1d1b] text-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20" aria-labelledby="ambiance-heading">
        <div className="mx-auto max-w-[1280px]">
          <div className="grid gap-8 lg:gap-12 grid-cols-1 lg:grid-cols-2 lg:items-center">
            <div className="relative overflow-hidden rounded-2xl sm:rounded-[28px] border border-white/10 shadow-2xl">
              <img
                src="/food/ambiance.jpg"
                alt="Z Cafe & Restro Ambiance"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="px-1 sm:px-0">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ffb067]">
                The Z Experience
              </span>
              <h2 id="ambiance-heading" className="mt-1.5 sm:mt-2 text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight leading-tight">
                Warm Lighting. Cozy Seating. Memorable Moments.
              </h2>
              <p className="mt-3 text-xs sm:text-sm text-white/70 leading-relaxed">
                A welcoming haven on Beur Jail Road, Anisabad. Designed for dates, friendly meetups, and comforting gourmet dining.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsScannerOpen(true)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#ff7a00] px-4 sm:px-5 py-2.5 text-xs font-black text-white hover:bg-[#e66e00] transition-colors"
                >
                  <CameraIcon className="h-3.5 w-3.5" />
                  <span>Scan Table QR</span>
                </button>

                {phoneHref && (
                  <a
                    href={phoneHref}
                    className="rounded-full border border-white/20 bg-white/5 px-4 sm:px-5 py-2.5 text-xs font-bold text-white hover:bg-white/10 transition-colors"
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
            <div className="rounded-2xl sm:rounded-[24px] border border-[#eee4d8] bg-white p-5 sm:p-6 shadow-sm">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff0df]">
                <LocationIcon />
              </span>
              <dt className="mt-3.5 text-xs font-black uppercase tracking-wider text-[#d86400]">Address</dt>
              <dd className="mt-1 text-xs sm:text-sm font-extrabold text-[#242424] leading-relaxed">{address}</dd>
            </div>

            <div className="rounded-2xl sm:rounded-[24px] border border-[#eee4d8] bg-white p-5 sm:p-6 shadow-sm">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff0df]">
                <ClockIcon />
              </span>
              <dt className="mt-3.5 text-xs font-black uppercase tracking-wider text-[#d86400]">Service Hours</dt>
              <dd className="mt-1 text-base sm:text-lg font-black text-[#242424]">{openingHours}</dd>
              <p className="mt-1 text-xs text-[#776b61]">Monday through Sunday</p>
            </div>

            <div className="rounded-2xl sm:rounded-[24px] border border-[#eee4d8] bg-white p-5 sm:p-6 shadow-sm">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff0df]">
                <PhoneIcon />
              </span>
              <dt className="mt-3.5 text-xs font-black uppercase tracking-wider text-[#d86400]">Contact</dt>
              <dd className="mt-1 text-sm sm:text-base font-black text-[#242424]">
                {phoneHref ? <a href={phoneHref} className="hover:text-[#ff7a00]">{phone}</a> : phone}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-[#e8ded3] bg-white px-4 py-7 sm:px-6 sm:py-8 text-xs text-[#707070] lg:px-8">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-4 sm:flex-row">
          <BrandLogo name={brand} subtitle="GOOD FOOD • GREAT VIBES • TOGETHER" />

          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 font-bold text-[#554a41]">
            <a href="#food-items" className="hover:text-[#ff7a00]">Food Items</a>
            <a href="#atmosphere" className="hover:text-[#ff7a00]">Ambiance</a>
            <a href="#visit" className="hover:text-[#ff7a00]">Location</a>
            <Link href="/auth" className="hover:text-[#ff7a00]">Staff</Link>
          </div>

          <p className="text-[11px] text-[#888]">© {brand}. All rights reserved.</p>
        </div>
      </footer>
    </main>
  );
}
