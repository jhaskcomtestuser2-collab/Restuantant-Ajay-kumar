"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import QRCodeSVG from "@/components/QRCodeSVG";
import type { RestaurantSettings, RestaurantTable } from "@/lib/types";

const heroImage = "/zcafe-hero-dining-v2.webp";

const orderSteps = [
  {
    number: "01",
    title: "Scan the table QR",
    description: "Open your phone camera and tap the link. The correct table menu opens automatically.",
    detail: "Scanning identifies the table, but it does not start a dining session until an order is submitted.",
  },
  {
    number: "02",
    title: "Choose at your pace",
    description: "Browse available dishes, adjust quantities, and add a note for the kitchen when needed.",
    detail: "Search the menu, filter dietary choices, and review quantities before sending anything to staff.",
  },
  {
    number: "03",
    title: "Send for confirmation",
    description: "Submit the order to the restaurant team, then follow its progress from your table.",
    detail: "A manager reviews the request before the confirmed order appears on the kitchen display.",
  },
];

const orderStatuses = [
  { label: "Order placed", description: "Your request has reached the restaurant team." },
  { label: "Staff confirmed", description: "A manager has reviewed and accepted the order." },
  { label: "Preparing", description: "The kitchen is preparing the confirmed items." },
  { label: "Ready to serve", description: "The order is ready for the service team." },
];

const previewFeatures = [
  { number: "01", title: "Live menu", description: "Current categories, prices, and availability." },
  { number: "02", title: "Easy ordering", description: "Quantities, preferences, and kitchen notes." },
  { number: "03", title: "Clear progress", description: "Table-specific order and status tracking." },
];

const heroWords = [
  "Deliciously Simple.",
  "Direct To Kitchen.",
  "Zero Waiting.",
  "Pure Culinary Joy.",
];

const marqueeItems = [
  {
    id: "qr",
    text: "Instant QR Table Scan",
    icon: (
      <svg className="h-3.5 w-3.5 text-[#ff7a00]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect width="6" height="6" x="3" y="3" rx="1" />
        <rect width="6" height="6" x="15" y="3" rx="1" />
        <rect width="6" height="6" x="3" y="15" rx="1" />
        <path d="M15 15h2v2h-2zM19 19h2v2h-2zM15 19h2v2h-2zM19 15h2v2h-2z" />
      </svg>
    ),
  },
  {
    id: "kitchen",
    text: "Real-Time Kitchen Display Dispatch",
    icon: (
      <svg className="h-3.5 w-3.5 text-[#ff7a00]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 14h16v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
        <path d="M6 14V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v9" />
        <line x1="9" x2="15" y1="9" y2="9" />
      </svg>
    ),
  },
  {
    id: "browser",
    text: "100% Browser-Based · No App Download",
    icon: (
      <svg className="h-3.5 w-3.5 text-[#ff7a00]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
        <path d="M12 18h.01" />
      </svg>
    ),
  },
  {
    id: "waiter",
    text: "1-Tap Waiter Call & Water Service",
    icon: (
      <svg className="h-3.5 w-3.5 text-[#ff7a00]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
    ),
  },
  {
    id: "billing",
    text: "Seamless Order & Bill Management",
    icon: (
      <svg className="h-3.5 w-3.5 text-[#ff7a00]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect width="20" height="14" x="2" y="5" rx="2" />
        <line x1="2" x2="22" y1="10" y2="10" />
      </svg>
    ),
  },
  {
    id: "dietary",
    text: "Live Dietary & Allergen Indicators",
    icon: (
      <svg className="h-3.5 w-3.5 text-[#ff7a00]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
      </svg>
    ),
  },
  {
    id: "speed",
    text: "Fast Order Confirmation (<90s)",
    icon: (
      <svg className="h-3.5 w-3.5 text-[#ff7a00]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    ),
  },
  {
    id: "security",
    text: "Secure At-Table Dining Sessions",
    icon: (
      <svg className="h-3.5 w-3.5 text-[#ff7a00]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    ),
  },
];

type LoadState = "loading" | "ready" | "error";

export default function HomePage() {
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [selectedTableIndex, setSelectedTableIndex] = useState(0);
  const [originUrl, setOriginUrl] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [activeOrderStep, setActiveOrderStep] = useState<number | null>(null);
  const [activeStatusIndex, setActiveStatusIndex] = useState(0);
  const [statusCycleKey, setStatusCycleKey] = useState(0);
  const [heroWordIndex, setHeroWordIndex] = useState(0);

  // Suspense Opening Loading Screen States
  const [introProgress, setIntroProgress] = useState(0);
  const [introPhase, setIntroPhase] = useState<"building" | "opening" | "completed">("building");
  const [introStatusText, setIntroStatusText] = useState("INITIALIZING DIGITAL DINING...");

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

    // Stage 1: Initial anticipation
    timeouts.push(window.setTimeout(() => {
      setIntroProgress(35);
      setIntroStatusText("INITIALIZING AT-TABLE SESSIONS...");
    }, 120));

    // Stage 2: Suspense building
    timeouts.push(window.setTimeout(() => {
      setIntroProgress(70);
      setIntroStatusText("SYNCING DIGITAL MENUS & KITCHEN...");
    }, 320));

    // Stage 3: High tension & completion
    timeouts.push(window.setTimeout(() => {
      setIntroProgress(100);
      setIntroStatusText("WELCOME TO ZCAFE & RESTRO");
    }, 550));

    // Stage 4: Swift dramatic curtain lift
    timeouts.push(window.setTimeout(() => {
      setIntroPhase("opening");
    }, 750));

    // Stage 5: Full unmount of curtain
    timeouts.push(window.setTimeout(() => {
      setIntroPhase("completed");
    }, 1100));

    return () => {
      timeouts.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  useEffect(() => {
    const motionPref = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motionPref.matches) return;

    const timer = window.setInterval(() => {
      setHeroWordIndex((prev) => (prev + 1) % heroWords.length);
    }, 3200);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadHomeData() {
      try {
        const [tablesResponse, settingsResponse] = await Promise.all([
          fetch("/api/tables", { signal: controller.signal }),
          fetch("/api/settings", { signal: controller.signal }),
        ]);

        if (!tablesResponse.ok || !settingsResponse.ok) {
          throw new Error("The restaurant details could not be loaded.");
        }

        const tablesData = (await tablesResponse.json()) as { tables?: RestaurantTable[] };
        const settingsData = (await settingsResponse.json()) as { settings?: RestaurantSettings | null };

        setTables(Array.isArray(tablesData.tables) ? tablesData.tables : []);
        setSettings(settingsData.settings ?? null);
        setOriginUrl(window.location.origin);
        setSelectedTableIndex(0);
        setLoadState("ready");
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadState("error");
      }
    }

    void loadHomeData();
    return () => controller.abort();
  }, [loadAttempt]);

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileNavOpen(false);
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let intervalId: number | undefined;

    function syncStatusAnimation() {
      if (intervalId !== undefined) window.clearInterval(intervalId);
      intervalId = undefined;

      if (!motionPreference.matches) {
        intervalId = window.setInterval(() => {
          setActiveStatusIndex((current) => (current + 1) % orderStatuses.length);
        }, 2800);
      }
    }

    syncStatusAnimation();
    motionPreference.addEventListener("change", syncStatusAnimation);

    return () => {
      if (intervalId !== undefined) window.clearInterval(intervalId);
      motionPreference.removeEventListener("change", syncStatusAnimation);
    };
  }, [statusCycleKey]);

  const brand = settings?.name || "Z CAFE & RESTRO";
  const tagline = settings?.tagline || "Fresh food. Easy ordering.";
  const openingHours = settings?.opening_hours || "11:00 AM - 11:00 PM";
  const address = settings?.address || "First Floor, Z CAFE & RESTRO, Beur Jail Road, Anisabad, Patna, Bihar 800002";
  const phone = settings?.phone || "";
  const activeTable = tables[selectedTableIndex] || null;
  const productionBaseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://qr-six-ashy.vercel.app";
  const qrTargetUrl = activeTable
    ? `${productionBaseUrl}/t/${activeTable.qr_token}`
    : "https://qr-six-ashy.vercel.app/";
  const phoneHref = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : "";
  const menuHref = activeTable ? `/t/${activeTable.qr_token}` : "#how-it-works";
  const activeStatus = orderStatuses[activeStatusIndex];

  function closeMobileNavigation() {
    setMobileNavOpen(false);
  }

  function handleSkipIntro() {
    setIntroProgress(100);
    setIntroPhase("opening");
    window.setTimeout(() => {
      setIntroPhase("completed");
    }, 650);
  }

  return (
    <main className="app-shell overflow-hidden">
      {/* Suspense Loading Screen / Dramatic Curtain Reveal */}
      {introPhase !== "completed" && (
        <aside
          aria-label="Welcome to ZCafe & Restro"
          role="status"
          aria-live="polite"
          className={`fixed inset-0 z-50 flex flex-col justify-between bg-[#141414] text-white overflow-hidden transition-transform duration-[850ms] ease-[cubic-bezier(0.85,0,0.15,1)] ${
            introPhase === "opening" ? "-translate-y-full pointer-events-none" : "translate-y-0"
          }`}
        >
          {/* Ambient Lighting & Rings */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
            <div className="h-[460px] w-[460px] rounded-full border border-orange-500/15 sm:h-[620px] sm:w-[620px]" />
            <div className="h-[680px] w-[680px] rounded-full border border-orange-500/10 sm:h-[860px] sm:w-[860px]" />
            <div className="absolute h-72 w-72 rounded-full bg-[#ff7a00]/15 blur-[100px]" />
          </div>

          {/* Top Bar of Loading Screen */}
          <div className="relative z-10 flex items-center justify-between px-6 py-6 sm:px-10">
            <div className="flex items-center gap-3">
              <span className="h-0.5 w-8 bg-[#ff7a00]" aria-hidden="true" />
              <span className="text-[10px] font-black tracking-[0.24em] uppercase text-orange-200/90 sm:text-xs">
                {brand} · Experience
              </span>
            </div>

            <div className="flex items-center gap-2 font-mono text-xs font-black tracking-wider text-[#ff7a00]">
              <span className="text-white/40">[</span>
              <span>{introProgress}%</span>
              <span className="text-white/40">]</span>
            </div>
          </div>

          {/* Center Stage: Suspense Heartbeat & Brand Reveal */}
          <div className="relative z-10 mx-auto flex flex-col items-center justify-center px-4 text-center">
            {/* Glowing Brand Crest with Radar Rings */}
            <div className="relative mb-6 flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center">
              <span className="animate-suspense-ring absolute inset-0 rounded-full border border-[#ff7a00]/50" aria-hidden="true" />
              <span className="animate-suspense-glow absolute inset-2 rounded-2xl bg-gradient-to-tr from-[#ff7a00] to-[#ffb067] opacity-25 blur-lg" aria-hidden="true" />
              <div className="relative flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-2xl bg-[#1e1e1e] p-3 shadow-2xl ring-1 ring-orange-500/40">
                <img
                  src="/zcafe-logo.png"
                  alt=""
                  className="h-full w-full object-contain"
                />
              </div>
            </div>

            {/* Brand Title */}
            <h2 className="text-xl sm:text-3xl font-black tracking-widest uppercase text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.6)]">
              {brand}
            </h2>

            {/* Dynamic Status Text */}
            <p className="mt-3 min-h-[1.5rem] text-[11px] sm:text-xs font-black tracking-[0.25em] uppercase text-[#ff7a00]">
              {introStatusText}
            </p>

            {/* Suspense Progress Runner Bar */}
            <div className="mt-6 h-1 w-60 sm:w-80 overflow-hidden rounded-full bg-white/10 p-px ring-1 ring-white/10">
              <div
                className="h-full suspense-progress-bar rounded-full transition-all duration-300 ease-out"
                style={{ width: `${introProgress}%` }}
              />
            </div>
          </div>

          {/* Bottom Bar: Quick Context & Skip Option */}
          <div className="relative z-10 flex items-center justify-between px-6 py-6 sm:px-10">
            <span className="hidden text-[10px] font-bold tracking-widest uppercase text-white/50 sm:block">
              Contactless Table Ordering · Real-Time Kitchen Sync
            </span>

            <button
              type="button"
              onClick={handleSkipIntro}
              className="ml-auto inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 py-1.5 text-xs font-bold text-white/80 backdrop-blur transition-all duration-200 hover:border-orange-400 hover:bg-orange-500/20 hover:text-white"
            >
              <span>Skip Intro</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </aside>
      )}
      <div className="bg-[#242424] px-4 py-2.5 text-xs font-semibold text-white">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-4">
          <p className="flex min-w-0 items-center gap-2.5">
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <span className="truncate">Service hours: {openingHours}</span>
          </p>
          <p className="hidden truncate text-white/70 sm:block">{address.split(",")[0]}</p>
        </div>
      </div>

      <header className="sticky top-0 z-40 bg-[#fffaf5]/85 px-3 py-3 backdrop-blur-xl sm:px-5">
        <div className="mx-auto flex min-h-[68px] max-w-[1240px] items-center justify-between gap-3 rounded-full border border-white/80 bg-white/95 px-3 shadow-[0_14px_45px_rgba(54,39,27,.1)] ring-1 ring-[#e8e8e8]/80 sm:px-4 lg:px-5">
          <BrandLogo
            name={brand}
            subtitle="CAFÉ · RESTAURANT · TABLE ORDERING"
            className="max-w-[13rem] sm:max-w-none"
          />

          <nav aria-label="Primary navigation" className="hidden items-center rounded-full border border-[#e8e8e8] bg-[#f7f7f7] p-1 text-xs font-bold text-[#5b5b5b] lg:flex">
            <a href="#how-it-works" className="nav-link">How it works</a>
            <a href="#table-preview" className="nav-link">Table preview</a>
            <a href="#visit" className="nav-link">Visit us</a>
          </nav>

          <Link href="/auth" className="nav-staff-button hidden md:inline-flex">
            Staff sign in
            <span aria-hidden="true">→</span>
          </Link>

          <button
            type="button"
            className="icon-button md:hidden"
            aria-label={mobileNavOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileNavOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMobileNavOpen((open) => !open)}
          >
            {mobileNavOpen ? (
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" strokeWidth="2" strokeLinecap="round" />
              </svg>
            ) : (
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" strokeWidth="2" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </div>

        {mobileNavOpen && (
          <nav id="mobile-navigation" aria-label="Mobile navigation" className="mx-auto mt-3 max-w-[1240px] rounded-[28px] border border-white/80 bg-white/95 p-3 shadow-[0_18px_55px_rgba(54,39,27,.14)] ring-1 ring-[#e8e8e8]/80 md:hidden">
            <div className="grid gap-1">
              <a href="#how-it-works" className="rounded-xl px-3 py-3 text-sm font-semibold text-[#444444] hover:bg-[#fff3e8] hover:text-[#b65300]" onClick={closeMobileNavigation}>How it works</a>
              <a href="#table-preview" className="rounded-xl px-3 py-3 text-sm font-semibold text-[#444444] hover:bg-[#fff3e8] hover:text-[#b65300]" onClick={closeMobileNavigation}>Table preview</a>
              <a href="#visit" className="rounded-xl px-3 py-3 text-sm font-semibold text-[#444444] hover:bg-[#fff3e8] hover:text-[#b65300]" onClick={closeMobileNavigation}>Visit us</a>
              <Link href="/auth" className="nav-staff-button mt-3" onClick={closeMobileNavigation}>Staff sign in <span aria-hidden="true">→</span></Link>
            </div>
          </nav>
        )}
      </header>

      <section className="relative overflow-hidden border-b border-[#e8ded3] bg-gradient-to-b from-[#fffaf5] via-[#fff5eb] to-[#fff0e0] px-4 pt-8 pb-10 sm:px-8 sm:pt-10 sm:pb-14 lg:px-12 lg:pt-12 lg:pb-16" aria-labelledby="home-heading">
        {/* Subtle geometric wireframe circles in warm brand orange */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          <div className="h-[520px] w-[520px] rounded-full border border-[#ff7a00]/12 sm:h-[680px] sm:w-[680px] lg:h-[840px] lg:w-[840px]" />
          <div className="h-[740px] w-[740px] rounded-full border border-[#ff7a00]/8 sm:h-[940px] sm:w-[940px] lg:h-[1140px] lg:w-[1140px]" />
          <div className="h-full w-px bg-[#ff7a00]/8" />
          <div className="h-px w-full bg-[#ff7a00]/8" />
        </div>

        {/* Warm Ambient Glow Orb */}
        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[32rem] w-[46rem] rounded-full bg-[#ff7a00]/10 blur-[110px]" />

        <div className="relative mx-auto flex min-h-[540px] max-w-[1360px] flex-col justify-between sm:min-h-[600px] lg:min-h-[680px]">


          {/* Center Stage: Prominent Brand Lockup + Giant Typography in Brand Primary Orange */}
          <div className="relative my-auto flex w-full flex-col items-center justify-center py-8 sm:py-12 lg:py-16 text-center">
            {/* Center Brand Badge with Official Logo */}
            <div className="mb-4 sm:mb-6 inline-flex items-center gap-3 rounded-full border border-orange-200/90 bg-white/95 px-5 py-2 shadow-[0_8px_24px_rgba(255,122,0,0.12)] backdrop-blur-md">
              <img
                src="/zcafe-logo.png"
                alt="ZCafe & Restro Logo"
                className="h-8 w-8 rounded-xl object-contain shadow-sm ring-1 ring-orange-200/80"
              />
              <div className="text-left">
                <span className="block text-xs sm:text-sm font-black tracking-wider uppercase text-[#242424]">
                  {brand}
                </span>
                <span className="block text-[9px] font-extrabold tracking-[0.16em] uppercase text-[#ff7a00]">
                  Café · Restaurant · Table Dining
                </span>
              </div>
            </div>

            {/* Giant Monumental Typography */}
            <h1
              id="home-heading"
              className="w-full text-center font-black tracking-[-0.045em] uppercase text-[#ff7a00] drop-shadow-[0_12px_45px_rgba(255,122,0,0.22)] select-none"
            >
              <span className="block text-[clamp(4.2rem,16.5vw,14.5rem)] leading-[0.80]">
                ORDER
              </span>
              <span className="block text-[clamp(4.2rem,16.5vw,14.5rem)] leading-[0.80]">
                SMARTER
              </span>
            </h1>

            {/* Brand Signature Tagline */}
            <p className="mt-4 sm:mt-5 text-xs sm:text-sm font-bold tracking-[0.2em] uppercase text-[#8a7260]">
              {brand} · {tagline}
            </p>
          </div>

          {/* Bottom Bar: Iconic Pill Button + Stepper Context */}
          <div className="relative z-20 flex flex-wrap items-end justify-between gap-6 pt-4">
            <div className="flex flex-col items-start gap-3">
              <Link
                href={menuHref}
                className="group inline-flex items-center gap-3.5 rounded-full bg-[#242424] pl-6 pr-2.5 py-2.5 text-sm font-black text-white shadow-[0_16px_36px_rgba(36,36,36,0.2)] transition-all duration-300 hover:bg-[#ff7a00] hover:scale-105 active:scale-95"
              >
                <span>{activeTable ? `Open Table ${activeTable.table_number} Menu` : "Explore Table Menu"}</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ff7a00] text-sm font-bold text-white transition-all duration-300 group-hover:bg-[#242424] group-hover:translate-x-1.5" aria-hidden="true">
                  →
                </span>
              </Link>
              <p className="text-[11px] font-semibold tracking-wide text-[#707070]">
                Point phone camera at table standee · Zero app download
              </p>
            </div>

            {/* Step Progression with Brand Styling */}
            <div className="hidden items-center gap-4 text-xs font-black tracking-wider uppercase text-[#333] md:flex lg:gap-6">
              <span className="flex items-center gap-2">
                <span className="text-[#ff7a00] font-black">01</span> Scan QR
              </span>
              <span className="text-orange-300" aria-hidden="true">•</span>
              <span className="flex items-center gap-2">
                <span className="text-[#ff7a00] font-black">02</span> Customize Dish
              </span>
              <span className="text-orange-300" aria-hidden="true">•</span>
              <span className="flex items-center gap-2">
                <span className="text-[#ff7a00] font-black">03</span> Kitchen Prepares
              </span>
            </div>
          </div>
        </div>

        {/* Dynamic Continuous Marquee Ticker Ribbon in Deep Brand Charcoal */}
        <div className="mt-10 -mx-4 border-y border-orange-200/70 bg-[#242424] py-3 text-white shadow-inner sm:-mx-8 lg:-mx-12">
          <div className="animate-marquee-track flex items-center gap-8 text-xs font-black uppercase tracking-wider text-white">
            {marqueeItems.concat(marqueeItems).map((item, idx) => (
              <span key={`${item.id}-${idx}`} className="flex items-center gap-8 shrink-0">
                <span className="flex items-center gap-2.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-white/5 ring-1 ring-white/10" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.text}</span>
                </span>
                <span className="text-[#ff7a00] font-bold" aria-hidden="true">✦</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 bg-white px-5 py-16 sm:py-20 lg:px-8 lg:py-24" aria-labelledby="how-heading">
        <div className="mx-auto max-w-[1240px]">
          <div className="grid gap-8 lg:grid-cols-[.8fr_1.2fr] lg:items-end">
            <div>
              <p className="eyebrow">How it works</p>
              <h2 id="how-heading" className="home-display mt-4 max-w-xl text-4xl leading-[1.02] tracking-[-0.04em] text-[#242424] sm:text-5xl">
                A clear path from table to kitchen.
              </h2>
            </div>
            <p className="home-copy max-w-2xl text-base leading-7 text-[#707070] lg:justify-self-end">
              The QR code opens the menu for the table you are sitting at. Nothing is sent to the kitchen until the restaurant team confirms the order.
            </p>
          </div>

          <div className="mt-12 grid items-start gap-5 lg:grid-cols-3">
            {orderSteps.map((step, index) => {
              const isActive = activeOrderStep === index;

              return (
                <button
                  key={step.number}
                  type="button"
                  aria-expanded={isActive}
                  aria-controls={`order-step-detail-${index}`}
                  onClick={() => setActiveOrderStep(isActive ? null : index)}
                  className={`journey-step-card surface-card h-full w-full p-6 text-left sm:p-7 ${isActive ? "is-active" : ""}`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#ff7a00] text-sm font-black text-white">{step.number}</span>
                    <span className="h-px flex-1 bg-gradient-to-r from-[#ffb067] to-transparent" aria-hidden="true" />
                  </div>
                  <h3 className="mt-7 text-lg font-extrabold tracking-[-0.02em] text-[#242424]">{step.title}</h3>
                  <p className="home-copy mt-3 text-sm leading-6 text-[#707070]">{step.description}</p>
                  <span className="mt-5 inline-flex items-center gap-2 text-xs font-extrabold text-[#b65300]">
                    {isActive ? "Hide details" : "View details"}
                    <span className={`transition-transform duration-200 ${isActive ? "rotate-90" : ""}`} aria-hidden="true">→</span>
                  </span>
                  {isActive && (
                    <span id={`order-step-detail-${index}`} className="journey-step-detail mt-4 block border-t border-[#ffd5ad] pt-4 text-xs leading-5 text-[#5f5146]">
                      {step.detail}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-8 grid overflow-hidden rounded-[28px] bg-[#242424] text-white shadow-[0_24px_70px_rgba(36,36,36,.18)] lg:grid-cols-[.7fr_1.3fr]">
            <div className="border-b border-white/10 p-7 sm:p-9 lg:border-b-0 lg:border-r">
              <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-orange-300">After you order</p>
              <h3 className="mt-3 text-2xl font-bold tracking-tight">Follow every stage.</h3>
              <p key={activeStatus.label} className="status-copy-enter mt-3 text-sm leading-6 text-white/65">
                <strong className="text-white">{activeStatus.label}:</strong> {activeStatus.description}
              </p>
            </div>
            <ol className="grid gap-px bg-white/10 sm:grid-cols-4" aria-label="Order status progression">
              {orderStatuses.map((status, index) => (
                <li key={`${status.label}-${index === activeStatusIndex ? statusCycleKey : "idle"}`} className="bg-[#242424]">
                  <button
                    type="button"
                    aria-pressed={index === activeStatusIndex}
                    aria-label={`Show status: ${status.label}`}
                    onClick={() => {
                      setActiveStatusIndex(index);
                      setStatusCycleKey((key) => key + 1);
                    }}
                    className={`order-status-button relative flex min-h-36 w-full flex-col p-6 text-left ${index === activeStatusIndex ? "is-active" : ""}`}
                  >
                    <span
                      className={`absolute inset-x-0 top-0 h-1 origin-left bg-[#ff7a00] ${index < activeStatusIndex
                        ? "scale-x-100 opacity-60"
                        : index === activeStatusIndex
                          ? "order-status-progress"
                          : "scale-x-0"
                        }`}
                      aria-hidden="true"
                    />
                    <span className="flex items-center gap-2 text-xs font-bold text-orange-300">
                      {index < activeStatusIndex ? "✓" : `0${index + 1}`}
                      {index === activeStatusIndex && <span className="status-live-dot h-2 w-2 rounded-full bg-orange-300" aria-hidden="true" />}
                    </span>
                    <span className="mt-5 block text-sm font-bold text-white">{status.label}</span>
                    <span className="mt-auto pt-4 text-[11px] font-semibold text-white/45">
                      {index === activeStatusIndex ? "Current stage" : index < activeStatusIndex ? "Completed" : "View stage"}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section id="table-preview" className="scroll-mt-24 border-y border-[#e8e8e8] bg-[#f7f7f7] px-5 py-16 sm:py-20 lg:px-8 lg:py-24" aria-labelledby="preview-heading">
        <div className="mx-auto grid max-w-[1240px] gap-12 lg:grid-cols-[.78fr_1.22fr] lg:items-center lg:gap-16">
          <div className="max-w-lg">
            <p className="eyebrow">Table menu preview</p>
            <h2 id="preview-heading" className="home-display mt-4 text-4xl leading-[1.02] tracking-[-0.04em] text-[#242424] sm:text-5xl lg:text-6xl">
              Preview the complete guest journey.
            </h2>
            <p className="home-copy mt-5 text-base leading-7 text-[#707070]">
              Every configured table gets one permanent QR link. Use this area to check the exact menu and ordering flow before placing the standee.
            </p>

            <div className="mt-8 grid gap-3">
              {previewFeatures.map((feature) => (
                <div key={feature.number} className="preview-feature-card flex items-center gap-4 rounded-2xl border border-[#e8e8e8] bg-white p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fff3e8] text-xs font-black text-[#d86400]">{feature.number}</span>
                  <div>
                    <p className="text-sm font-extrabold text-[#242424]">{feature.title}</p>
                    <p className="mt-0.5 text-xs leading-5 text-[#707070]">{feature.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="preview-shell relative min-h-[540px] overflow-hidden rounded-[32px] border border-[#e4ded8] bg-white p-5 shadow-[0_28px_70px_rgba(45,35,27,.12)] sm:p-7">
            <div aria-hidden="true" className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#ff7a00]/10 blur-3xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-[#eeeeee] pb-5">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#d86400]">Guest preview</p>
                <p className="mt-1 text-sm font-extrabold text-[#242424]">{activeTable?.table_number || "Table connection"}</p>
              </div>
              <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[#e8e8e8] bg-white px-3 text-[11px] font-bold text-[#5b5b5b] shadow-sm">
                <span
                  className={`h-2 w-2 rounded-full ${loadState === "error"
                    ? "bg-rose-500"
                    : loadState === "ready" && activeTable
                      ? "bg-emerald-500"
                      : "bg-amber-500"
                    }`}
                  aria-hidden="true"
                />
                {loadState === "loading" ? "Connecting" : loadState === "error" ? "Unavailable" : activeTable ? "Preview ready" : "Setup needed"}
              </span>
            </div>

            {loadState === "loading" && (
              <div className="preview-state-card relative mt-6 min-h-[420px] overflow-hidden rounded-[26px] border border-[#eeeeee] bg-[#fffaf5] p-7" role="status">
                <span className="sr-only">Loading the latest restaurant setup.</span>
                <div className="grid h-full min-h-[362px] animate-pulse items-center gap-8 sm:grid-cols-[180px_1fr]">
                  <div className="mx-auto h-64 w-40 rounded-[24px] bg-[#f0e9e2]" />
                  <div className="space-y-4">
                    <div className="h-3 w-24 rounded-full bg-[#f0e9e2]" />
                    <div className="h-8 w-4/5 rounded-xl bg-[#eee5dc]" />
                    <div className="h-4 w-full rounded-lg bg-[#f0e9e2]" />
                    <div className="h-4 w-3/4 rounded-lg bg-[#f0e9e2]" />
                    <div className="h-11 w-40 rounded-full bg-[#ffe0c2]" />
                  </div>
                </div>
              </div>
            )}

            {loadState === "error" && (
              <div className="preview-state-card mt-6 flex min-h-[420px] flex-col items-center justify-center rounded-[26px] border border-rose-100 bg-rose-50/55 p-7 text-center" role="alert">
                <span className="state-icon" aria-hidden="true">!</span>
                <h3 className="mt-5 text-xl font-extrabold text-[#242424]">Preview unavailable</h3>
                <p className="mt-2 max-w-sm text-sm leading-6 text-[#707070]">We could not load the latest table details. Check the connection and try again.</p>
                <button
                  type="button"
                  className="primary-button mt-6 px-6 text-sm"
                  onClick={() => {
                    setLoadState("loading");
                    setLoadAttempt((attempt) => attempt + 1);
                  }}
                >
                  Try again
                </button>
              </div>
            )}

            {loadState === "ready" && !activeTable && (
              <div className="preview-state-card relative mt-6 min-h-[420px] overflow-hidden rounded-[26px] border border-[#ffd7b2] bg-gradient-to-br from-[#fffaf5] via-white to-[#fff1e3] p-6 sm:p-8">
                <div aria-hidden="true" className="absolute -bottom-20 -right-16 h-52 w-52 rounded-full bg-[#ff7a00]/10 blur-3xl" />
                <div className="relative grid min-h-[356px] items-center gap-8 sm:grid-cols-[190px_1fr]">
                  <div className="float-gentle relative mx-auto w-[174px] rotate-[-2deg] rounded-[26px] border-2 border-[#ff9b3d] bg-white p-5 text-center shadow-[0_22px_45px_rgba(164,86,17,.18)]">
                    <p className="text-[9px] font-black uppercase tracking-[.18em] text-[#b65300]">Scan to order</p>
                    <p className="mt-2 truncate text-sm font-black text-[#242424]">{brand}</p>
                    <svg className="mx-auto mt-5 h-24 w-24 text-[#242424]" viewBox="0 0 96 96" fill="none" aria-hidden="true">
                      <rect x="5" y="5" width="27" height="27" rx="3" stroke="currentColor" strokeWidth="5" />
                      <rect x="64" y="5" width="27" height="27" rx="3" stroke="currentColor" strokeWidth="5" />
                      <rect x="5" y="64" width="27" height="27" rx="3" stroke="currentColor" strokeWidth="5" />
                      <rect x="13" y="13" width="11" height="11" rx="1" fill="#ff7a00" />
                      <rect x="72" y="13" width="11" height="11" rx="1" fill="#ff7a00" />
                      <rect x="13" y="72" width="11" height="11" rx="1" fill="#ff7a00" />
                      <path d="M43 7h8v8h-8zM39 21h8v8h-8zM49 35h8v8h-8zM63 41h8v8h-8zM77 39h12v8H77zM39 51h8v8h-8zM51 55h8v12h-8zM65 57h8v8h-8zM79 53h10v10H79zM39 71h8v8h-8zM51 77h8v12h-8zM65 69h10v8H65zM79 79h10v10H79z" fill="currentColor" />
                    </svg>
                    <span className="mt-4 inline-flex rounded-full bg-[#fff3e8] px-3 py-1 text-[10px] font-extrabold text-[#d86400]">TABLE —</span>
                  </div>

                  <div>
                    <span className="inline-flex rounded-full bg-[#fff0df] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[.16em] text-[#b65300]">Quick setup</span>
                    <h3 className="mt-4 text-2xl font-extrabold tracking-[-0.03em] text-[#242424]">Bring your first table online.</h3>
                    <p className="mt-3 text-sm leading-6 text-[#707070]">Create a table to generate its permanent QR code and unlock the live guest-menu preview.</p>
                    <ol className="mt-5 space-y-2.5 text-xs font-semibold text-[#4f4f4f]">
                      <li className="flex items-center gap-2.5"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[10px] font-black text-[#d86400] shadow-sm">1</span>Add the table number</li>
                      <li className="flex items-center gap-2.5"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[10px] font-black text-[#d86400] shadow-sm">2</span>Download or print its QR</li>
                      <li className="flex items-center gap-2.5"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[10px] font-black text-[#d86400] shadow-sm">3</span>Place the standee and start</li>
                    </ol>
                    <Link href="/tables" className="primary-button mt-6 px-6 text-sm">Set up first table <span aria-hidden="true">→</span></Link>
                  </div>
                </div>
              </div>
            )}

            {loadState === "ready" && activeTable && (
              <div className="relative mt-6">
                <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl bg-[#fff8f1] p-4">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#d86400]">Live standee preview</p>
                    <h3 className="mt-1 text-xl font-extrabold tracking-tight text-[#242424]">{activeTable.table_number}</h3>
                  </div>
                  {tables.length > 1 && (
                    <label className="text-xs font-bold text-[#5b5b5b]">
                      Preview table
                      <select
                        value={selectedTableIndex}
                        onChange={(event) => setSelectedTableIndex(Number(event.target.value))}
                        className="workspace-input ml-2 min-h-10 rounded-xl px-3 py-2 text-xs font-bold"
                      >
                        {tables.map((table, index) => <option key={table.id} value={index}>{table.table_number}</option>)}
                      </select>
                    </label>
                  )}
                </div>

                <div className="my-7 flex justify-center rounded-[26px] border border-[#eeeeee] bg-[#fafafa] px-5 py-7">
                  <div className="relative w-full max-w-[330px] rounded-[28px] border-2 border-[#ff7a00] bg-white p-6 text-center shadow-md">
                    <div className="pointer-events-none absolute inset-1.5 rounded-[21px] border border-dashed border-[#ff7a00]/45" />
                    <p className="relative text-[10px] font-extrabold uppercase tracking-[.2em] text-[#b65300]">Scan to order</p>
                    <p className="relative mt-2 text-xl font-black text-[#242424]">{brand}</p>
                    <span className="relative mt-3 inline-flex rounded-full bg-[#ff7a00] px-4 py-1.5 text-xs font-bold text-white">{activeTable.table_number}</span>
                    <div className="relative my-4 flex justify-center">
                      <QRCodeSVG value={qrTargetUrl} size={170} tableNumber={activeTable.table_number} restaurantName={brand} showDownload={false} />
                    </div>
                    <p className="relative text-xs font-semibold text-[#5b5b5b]">Point your camera at the QR code</p>
                  </div>
                </div>

                <Link href={`/t/${activeTable.qr_token}`} className="primary-button w-full text-sm">Open {activeTable.table_number} menu <span aria-hidden="true">→</span></Link>
              </div>
            )}
          </div>
        </div>
      </section>

      <section id="visit" className="scroll-mt-24 bg-gradient-to-br from-[#fffaf5] via-white to-[#fff3e8] px-5 py-16 sm:py-20 lg:px-8 lg:py-24" aria-labelledby="visit-heading">
        <div className="mx-auto max-w-[1240px]">
          <div className="grid gap-8 lg:grid-cols-[.8fr_1.2fr] lg:items-end">
            <div>
              <p className="eyebrow">Visit us</p>
              <h2 id="visit-heading" className="home-display mt-4 text-5xl leading-[.98] tracking-[-0.045em] text-[#242424] sm:text-6xl">Come hungry. We’ll keep ordering easy.</h2>
            </div>
            <p className="home-copy max-w-xl border-l-4 border-[#ff7a00] pl-5 text-lg font-bold leading-8 text-[#3f3f3f] lg:justify-self-end">{tagline}</p>
          </div>

          <dl className="mt-12 grid gap-4 lg:grid-cols-[1.35fr_.8fr_.8fr]">
            <div className="visit-detail-card interactive-card surface-card p-7 sm:p-8">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#fff0df] text-[#d86400]" aria-hidden="true">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 21s7-5.2 7-12a7 7 0 10-14 0c0 6.8 7 12 7 12z" /><circle cx="12" cy="9" r="2.5" /></svg>
              </span>
              <dt className="mt-6 text-xs font-extrabold uppercase tracking-[.2em] text-[#d86400]">Address</dt>
              <dd className="mt-3 text-lg font-extrabold leading-7 text-[#242424]">{address}</dd>
              <div className="mt-4 pt-3 border-t border-[#f0e8df] flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">GSTIN:</span>
                <span className="font-mono text-xs font-bold text-stone-800">{settings?.gst_number || "10KZPPK2402C1ZU"}</span>
              </div>
            </div>
            <div className="visit-detail-card interactive-card surface-card p-7 sm:p-8">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#fff0df] text-[#d86400]" aria-hidden="true">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path strokeLinecap="round" d="M12 7v5l3 2" /></svg>
              </span>
              <dt className="mt-6 text-xs font-extrabold uppercase tracking-[.2em] text-[#d86400]">Service hours</dt>
              <dd className="mt-3 text-xl font-extrabold leading-7 text-[#242424]">{openingHours}</dd>
            </div>
            <div className="visit-detail-card interactive-card surface-card p-7 sm:p-8">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#fff0df] text-[#d86400]" aria-hidden="true">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M7 3h3l1.5 4-2 1.5a15 15 0 006 6L17 12.5l4 1.5v3c0 2.2-1.8 4-4 4C9.3 21 3 14.7 3 7c0-2.2 1.8-4 4-4z" /></svg>
              </span>
              <dt className="mt-6 text-xs font-extrabold uppercase tracking-[.2em] text-[#d86400]">Contact</dt>
              <dd className="mt-3 text-xl font-extrabold leading-7 text-[#242424]">
                {phoneHref ? <a href={phoneHref} className="decoration-[#ffb067] underline-offset-4 hover:text-[#b65300] hover:underline">{phone}</a> : "Ask restaurant staff for contact details"}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <footer className="border-t border-[#e8e8e8] bg-white px-5 py-9 text-xs text-[#707070] lg:px-8">
        <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-between gap-6 sm:flex-row">
          <BrandLogo name={brand} subtitle="FRESH FOOD · EASY ORDERING" />
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 font-semibold">
            <a href="#how-it-works" className="hover:text-[#b65300]">How it works</a>
            <a href="#visit" className="hover:text-[#b65300]">Visit us</a>
            <Link href="/auth" className="hover:text-[#b65300]">Staff sign in</Link>
          </nav>
          <div className="text-center sm:text-right text-[11px] text-[#929292] space-y-0.5">
            <p>© {brand}. All rights reserved.</p>
            <p className="font-mono text-[10px] text-stone-500">GSTIN: {settings?.gst_number || "10KZPPK2402C1ZU"}</p>
          </div>
        </div>
      </footer>
    </main>
  );
}
