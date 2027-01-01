"use client";

import Image from "next/image";
import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import { CameraIcon, LocationIcon, PhoneIcon, useRestaurantHeader } from "@/components/RestaurantHeader";
import EventGallery from "@/components/EventGallery";
import PhotoGallery from "@/components/PhotoGallery";
import CurvedMenuLoop from "@/components/react-bits/CurvedMenuLoop";
import GradientText from "@/components/react-bits/GradientText";
import FlyingButton from "@/components/react-bits/FlyingButton";
import Magnet from "@/components/react-bits/Magnet";
import ScrollExpand from "@/components/react-bits/ScrollExpand";
import SpotlightCard from "@/components/react-bits/SpotlightCard";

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

function ClockIcon({ className = "h-5 w-5 text-[#ff7a00]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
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

export default function HomePage() {
  const { header, restaurantOpen, settings, brand, phone, phoneHref, whatsappHref, openEventModal, setIsScannerOpen } = useRestaurantHeader();
  const openingHours = settings?.opening_hours || "11:00 AM - 11:00 PM";
  const address = settings?.address || "First Floor, Z CAFE & RESTRO, Beur Jail Road, Anisabad, Patna, Bihar 800002";
  const email = settings?.email || "contact@zcaferestro.in";
  const emailHref = `mailto:${email}`;

  return (
    <main className="app-shell overflow-x-clip text-[#242424]">
      {/* Top Banner (Responsive) */}
      <div className="border-b border-orange-100 bg-[#fff3e8] px-3 py-2 text-[11px] font-semibold text-[#6f3c16] sm:text-xs">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2">
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              {restaurantOpen && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />}
              <span className={`relative inline-flex h-2 w-2 rounded-full ${restaurantOpen ? "bg-emerald-400" : "bg-rose-400"}`} />
            </span>
            <span className="truncate">
              <strong className="text-[#c55c00]">Happy New Year 2027!</strong> · {restaurantOpen ? "Open now" : "Closed now"}: {openingHours} · Beur Jail Road, Anisabad
            </span>
          </p>

          <div className="hidden shrink-0 items-center gap-3 sm:flex">
            {phoneHref && <a href={phoneHref} className="font-bold text-[#b65300] hover:underline">Call {phone}</a>}
            {whatsappHref && <a href={whatsappHref} target="_blank" rel="noreferrer" className="font-bold text-emerald-700 hover:underline">WhatsApp</a>}
          </div>
        </div>
      </div>

      {header}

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
              <div className="flex flex-wrap items-center justify-center gap-2">
                <div className="inline-flex min-h-9 items-center gap-2 rounded-full border border-amber-300/80 bg-gradient-to-r from-[#fff3d6] via-[#ffe6ba] to-[#fff3d6] px-3.5 text-[11px] font-black uppercase tracking-[0.16em] text-[#9a3f00] shadow-sm">
                  <span aria-hidden="true">🎉</span>
                  Happy New Year 2027
                </div>
                <div className="inline-flex min-h-9 items-center gap-2 rounded-full border border-orange-200 bg-white/85 px-3.5 text-[11px] font-black uppercase tracking-[0.16em] text-[#a84900] shadow-sm backdrop-blur-md">
                  <span className={`h-2 w-2 rounded-full ${restaurantOpen ? "bg-emerald-400" : "bg-rose-400"}`} aria-hidden="true" />
                  {restaurantOpen ? "Open now" : "Currently closed"} · {openingHours}
                </div>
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
