"use client";

import Image from "next/image";
import { useState, useCallback, useEffect, useRef } from "react";

interface GalleryItem {
  src: string;
  alt: string;
  caption: string;
  category: "food" | "ambiance" | "events";
  span?: "tall" | "wide" | "normal";
}

const galleryItems: GalleryItem[] = [
  {
    src: "/gallery/food-spread.jpg",
    alt: "Signature curries and biryani spread at Z Cafe & Restro",
    caption: "Our Signature Spread",
    category: "food",
    span: "wide",
  },
  {
    src: "/gallery/group-dining.jpg",
    alt: "Group dining celebration at Z Cafe & Restro",
    caption: "Group Celebrations",
    category: "ambiance",
    span: "wide",
  },
  {
    src: "/gallery/event-stage.jpg",
    alt: "Z Cafe & Restro event stage with floral decoration and branding",
    caption: "Event Stage Setup",
    category: "events",
    span: "tall",
  },
  {
    src: "/gallery/curries-bowls.jpg",
    alt: "Assorted curry bowls with garnish at Z Cafe & Restro",
    caption: "Homestyle Curries",
    category: "food",
    span: "tall",
  },
  {
    src: "/gallery/ring-ceremony.jpg",
    alt: "Ring ceremony decoration with floral arch at Z Cafe & Restro",
    caption: "Ring Ceremony Décor",
    category: "events",
    span: "tall",
  },
  {
    src: "/gallery/restaurant-interior.jpg",
    alt: "Z Cafe & Restro interior with families dining",
    caption: "Our Cozy Interior",
    category: "ambiance",
    span: "wide",
  },
  {
    src: "/gallery/noodle-soup.jpg",
    alt: "Hot noodle soup served with chopsticks",
    caption: "Noodle Soup",
    category: "food",
    span: "tall",
  },
  {
    src: "/gallery/ai-tandoor-platter.png",
    alt: "Tandoor platter with kebabs, paneer tikka, and naan at Z Cafe & Restro",
    caption: "Tandoor Specialties",
    category: "food",
    span: "normal",
  },
  {
    src: "/gallery/ai-dessert-spread.png",
    alt: "Dessert spread with gulab jamun, kheer and Indian sweets",
    caption: "Sweet Endings",
    category: "food",
    span: "normal",
  },
  {
    src: "/gallery/ai-romantic-table.png",
    alt: "Romantic candlelit dinner table setup at Z Cafe & Restro",
    caption: "Romantic Dinner Setup",
    category: "events",
    span: "normal",
  },
];

type Category = "all" | "food" | "ambiance" | "events";

const filters: { label: string; value: Category; icon: JSX.Element }[] = [
  {
    label: "All Photos",
    value: "all",
    icon: (
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    label: "Food",
    value: "food",
    icon: (
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <path d="M4 3v7a3 3 0 003 3V3M7 3v18M15 3v8a3 3 0 003 3h2V3M18 14v7" />
      </svg>
    ),
  },
  {
    label: "Ambiance",
    value: "ambiance",
    icon: (
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <path d="M12 3v3M5.6 5.6l2.1 2.1M3 12h3M18 12h3M16.3 7.7l2.1-2.1" /><path d="M8 15a4 4 0 118 0c0 1.6-1 2.4-1.8 3.2-.5.5-.7 1-.7 1.8h-3c0-.8-.2-1.3-.7-1.8C9 17.4 8 16.6 8 15ZM10.5 23h3" />
      </svg>
    ),
  },
  {
    label: "Events",
    value: "events",
    icon: (
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" />
      </svg>
    ),
  },
];

const categoryColors: Record<Category | "food" | "ambiance" | "events", string> = {
  all: "bg-[#ff7a00] text-white",
  food: "bg-amber-500/10 text-amber-700 border border-amber-200",
  ambiance: "bg-blue-500/10 text-blue-700 border border-blue-200",
  events: "bg-rose-500/10 text-rose-700 border border-rose-200",
};

export default function PhotoGallery() {
  const [activeFilter, setActiveFilter] = useState<Category>("all");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [imageErrors, setImageErrors] = useState<Set<string>>(new Set());
  const gridRef = useRef<HTMLDivElement>(null);

  const filtered = (
    activeFilter === "all"
      ? galleryItems
      : galleryItems.filter((item) => item.category === activeFilter)
  ).filter((item) => !imageErrors.has(item.src));

  const handleImageError = useCallback((src: string) => {
    setImageErrors((prev) => new Set(prev).add(src));
  }, []);

  const openLightbox = useCallback((index: number) => {
    setLightboxIndex(index);
    document.body.style.overflow = "hidden";
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxIndex(null);
    document.body.style.overflow = "";
  }, []);

  const navigate = useCallback(
    (direction: -1 | 1) => {
      if (lightboxIndex === null) return;
      setLightboxIndex(
        (lightboxIndex + direction + filtered.length) % filtered.length
      );
    },
    [lightboxIndex, filtered.length]
  );

  useEffect(() => {
    if (lightboxIndex === null) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") navigate(-1);
      if (e.key === "ArrowRight") navigate(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIndex, closeLightbox, navigate]);

  return (
    <section
      id="gallery"
      className="scroll-mt-20 border-y border-orange-100 bg-gradient-to-b from-[#fffcf9] via-white to-[#fff8f1] px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-24"
      aria-labelledby="gallery-heading"
    >
      <div className="mx-auto max-w-[1320px]">
        {/* Header */}
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white/85 px-3.5 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-[#a84900] shadow-sm backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#ff7a00] animate-pulse" aria-hidden="true" />
            Real moments at our café
          </div>
          <h2
            id="gallery-heading"
            className="mt-5 text-3xl font-black tracking-tight text-[#1f1b17] sm:text-4xl lg:text-[2.75rem]"
          >
            A glimpse inside{" "}
            <span className="text-gradient-animated">Z Cafe & Restro</span>
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-[#6b5d52]">
            Our food, ambiance, and celebrations — captured in real moments
            and curated visuals from Z Cafe & Restro.
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2 sm:mt-10">
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setActiveFilter(f.value)}
              className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-xs font-extrabold transition-all duration-200 ${
                activeFilter === f.value
                  ? "bg-[#ff7a00] text-white shadow-[0_8px_20px_rgba(255,122,0,0.24)] scale-[1.02]"
                  : "border border-[#e4d8cd] bg-white text-[#554a41] hover:border-[#ff7a00] hover:text-[#c55c00] hover:shadow-sm"
              }`}
              aria-pressed={activeFilter === f.value}
            >
              {f.icon}
              {f.label}
              {activeFilter === f.value && (
                <span className="ml-0.5 rounded-full bg-white/25 px-1.5 py-0.5 text-[10px] font-bold">
                  {filtered.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Gallery Grid — responsive bento style */}
        <div
          ref={gridRef}
          className="mt-10 grid auto-rows-[180px] grid-cols-2 gap-3 sm:auto-rows-[220px] sm:gap-4 md:grid-cols-3 lg:auto-rows-[260px] lg:grid-cols-4 lg:gap-5"
        >
          {filtered.map((item, index) => {
            const spanClass =
              item.span === "wide"
                ? "col-span-2"
                : item.span === "tall"
                  ? "row-span-2"
                  : "";

            return (
              <figure
                key={item.src}
                className={`gallery-card group relative overflow-hidden rounded-2xl border border-[#eee4d8] bg-[#f5efe8] transition-all duration-500 hover:border-[#ff7a00]/50 hover:shadow-[0_18px_45px_rgba(255,122,0,0.12)] sm:rounded-[22px] ${spanClass}`}
                style={{ animationDelay: `${index * 60}ms` }}
              >
                <button
                  type="button"
                  onClick={() => openLightbox(index)}
                  className="absolute inset-0 z-10 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff7a00] focus-visible:ring-inset"
                  aria-label={`View: ${item.caption}`}
                />
                <Image
                  src={item.src}
                  alt={item.alt}
                  fill
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                  onError={() => handleImageError(item.src)}
                />
                {/* Gradient overlay */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-black/0 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

                {/* Category badge */}
                <span
                  className={`pointer-events-none absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider opacity-0 transition-all duration-300 group-hover:opacity-100 ${categoryColors[item.category]}`}
                >
                  {item.category}
                </span>

                {/* Caption overlay */}
                <div className="pointer-events-none absolute bottom-0 left-0 right-0 translate-y-full p-4 transition-transform duration-500 ease-out group-hover:translate-y-0">
                  <p className="text-sm font-black text-white drop-shadow-lg">
                    {item.caption}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold text-white/90 backdrop-blur-sm">
                      <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                        <path d="M15 3h6v6M14 10l6.1-6.1M9 21H3v-6M10 14l-6.1 6.1" />
                      </svg>
                      View
                    </span>
                  </div>
                </div>
              </figure>
            );
          })}
        </div>

        {/* Bottom stats strip */}
        <div className="mx-auto mt-10 flex max-w-2xl flex-wrap items-center justify-center gap-6 rounded-2xl border border-[#e8ded3] bg-white/80 px-6 py-4 backdrop-blur-sm sm:gap-10">
          <div className="text-center">
            <p className="text-2xl font-black text-[#ff7a00]">{galleryItems.filter(i => !imageErrors.has(i.src)).length}+</p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#9b8e82]">Photos</p>
          </div>
          <div className="h-8 w-px bg-[#e8ded3]" aria-hidden="true" />
          <div className="text-center">
            <p className="text-2xl font-black text-[#ff7a00]">3</p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#9b8e82]">Categories</p>
          </div>
          <div className="h-8 w-px bg-[#e8ded3]" aria-hidden="true" />
          <div className="text-center">
            <p className="text-2xl font-black text-[#ff7a00]">100%</p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#9b8e82]">Real Vibes</p>
          </div>
        </div>
      </div>

      {/* Lightbox */}
      {lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center overflow-hidden bg-black/95"
          onClick={closeLightbox}
          role="dialog"
          aria-modal="true"
          aria-label={`Viewing ${filtered[lightboxIndex].caption}`}
        >
          {/* Blurred background image fill */}
          <div className="pointer-events-none absolute inset-0 -m-8">
            <Image
              src={filtered[lightboxIndex].src}
              alt=""
              fill
              sizes="100vw"
              className="object-cover blur-[60px] brightness-[0.35] saturate-150 scale-125"
              priority
            />
            <div className="absolute inset-0 bg-black/40" />
          </div>
          {/* Close */}
          <button
            type="button"
            onClick={closeLightbox}
            className="absolute right-4 top-4 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/20"
            aria-label="Close"
          >
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>

          {/* Counter */}
          <div className="absolute left-4 top-4 z-20 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white/80 backdrop-blur-sm">
            {lightboxIndex + 1} / {filtered.length}
          </div>

          {/* Prev */}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); navigate(-1); }}
            className="absolute left-3 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm transition-all hover:bg-white/20 hover:scale-110 sm:left-6"
            aria-label="Previous"
          >
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>

          {/* Next */}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); navigate(1); }}
            className="absolute right-3 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm transition-all hover:bg-white/20 hover:scale-110 sm:right-6"
            aria-label="Next"
          >
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>

          {/* Main image */}
          <div
            className="relative max-h-[88vh] max-w-[92vw] overflow-hidden rounded-2xl shadow-2xl sm:max-w-[82vw] lg:max-w-[75vw]"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={filtered[lightboxIndex].src}
              alt={filtered[lightboxIndex].alt}
              width={1400}
              height={900}
              sizes="90vw"
              className="max-h-[88vh] w-auto rounded-2xl object-contain"
              priority
            />
            <div className="absolute bottom-0 left-0 right-0 rounded-b-2xl bg-gradient-to-t from-black/80 via-black/40 to-transparent px-6 pb-6 pt-14">
              <span className={`inline-block rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${categoryColors[filtered[lightboxIndex].category]}`}>
                {filtered[lightboxIndex].category}
              </span>
              <p className="mt-2 text-lg font-black text-white sm:text-xl">
                {filtered[lightboxIndex].caption}
              </p>
            </div>
          </div>

          {/* Thumbnail strip */}
          <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 gap-2 rounded-full bg-black/40 p-2 backdrop-blur-md">
            {filtered.map((item, i) => (
              <button
                key={item.src}
                type="button"
                onClick={(e) => { e.stopPropagation(); setLightboxIndex(i); }}
                className={`relative h-10 w-10 overflow-hidden rounded-lg transition-all sm:h-12 sm:w-12 ${
                  i === lightboxIndex
                    ? "ring-2 ring-[#ff7a00] ring-offset-1 ring-offset-black/50 scale-110"
                    : "opacity-50 hover:opacity-80"
                }`}
                aria-label={`Go to ${item.caption}`}
              >
                <Image
                  src={item.src}
                  alt=""
                  fill
                  sizes="48px"
                  className="object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      )}

      <style jsx>{`
        .gallery-card {
          animation: gallery-fade-in 600ms ease-out both;
        }
        @keyframes gallery-fade-in {
          from {
            opacity: 0;
            transform: translateY(16px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>
    </section>
  );
}
