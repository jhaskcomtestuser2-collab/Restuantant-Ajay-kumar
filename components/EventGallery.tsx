"use client";

import Image from "next/image";
import { useState } from "react";
import uploadedImages from "@/public/events/cloudinary.json";

const events = [
  {
    slug: "original-celebration",
    name: "At our café",
    detail: "Our original celebration setup, photographed at the café.",
  },
  {
    slug: "birthday",
    name: "Birthday",
    detail: "Playful pastels, balloons and a cake-table moment.",
  },
  {
    slug: "wedding",
    name: "Wedding",
    detail: "Ivory florals and gold details for your special day.",
  },
  {
    slug: "anniversary",
    name: "Anniversary",
    detail: "Burgundy roses and a warm, romantic celebration.",
  },
  {
    slug: "engagement",
    name: "Engagement",
    detail: "Blush blooms and champagne accents for a new beginning.",
  },
  {
    slug: "baby-shower",
    name: "Baby shower",
    detail: "Soft colours and cloud-inspired details to welcome joy.",
  },
  {
    slug: "haldi-mehendi",
    name: "Haldi & Mehendi",
    detail: "Marigolds, bright drapes and festive traditional details.",
  },
  {
    slug: "romantic-dinner",
    name: "Romantic dinner",
    detail: "An intimate table for two with roses and a soft glow.",
  },
];

export default function EventGallery({ onBook }: { onBook: () => void }) {
  const [paused, setPaused] = useState(false);

  return (
    <section
      id="event-inspiration"
      aria-labelledby="event-gallery-heading"
      className="overflow-hidden scroll-mt-28 bg-[#fff8f1] py-14 lg:py-20"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <p className="text-xs font-black uppercase tracking-[0.2em] text-[#a84e00]">
              Your moments, beautifully celebrated
            </p>
            <h2
              id="event-gallery-heading"
              className="mt-3 text-3xl font-black tracking-tight text-[#1f1b17] sm:text-4xl"
            >
              Every occasion deserves its own style.
            </h2>
            <p className="mt-4 text-sm leading-7 text-[#6b5d52]">
              From birthdays to wedding celebrations, find inspiration for your
              next gathering at our café.
            </p>
          </div>
          <button
            type="button"
            aria-controls="event-photo-slider"
            aria-pressed={paused}
            onClick={() => setPaused(!paused)}
            className="min-h-11 rounded-full border border-[#ddcebf] bg-white px-5 text-xs font-bold text-[#554a41]"
          >
            {paused ? "Resume sliding" : "Pause sliding"}
          </button>
        </div>
      </div>
      <div
        id="event-photo-slider"
        className={`event-window ${paused ? "is-paused" : ""}`}
        tabIndex={0}
        role="region"
        aria-label="Event photos continuously scrolling left to right"
      >
        <div className="event-track">
          {[0, 1].map((copy) => (
            <div
              key={copy}
              className="event-set"
              aria-hidden={copy === 1 ? true : undefined}
            >
              {events.map((event, index) => (
                <figure
                  key={event.slug}
                  className="event-card overflow-hidden rounded-3xl border border-[#e8ded3] bg-white"
                >
                  <div className="relative aspect-[2/3] w-full bg-[#eee7df]">
                    <Image
                      src={
                        uploadedImages[
                          event.slug as keyof typeof uploadedImages
                        ]
                      }
                      alt={
                        copy === 1
                          ? ""
                          : index === 0
                            ? "Original birthday celebration photographed at Z Cafe & Restro"
                            : `AI-generated ${event.name.toLowerCase()} decoration concept in the café`
                      }
                      fill
                      sizes="(max-width: 640px) 78vw, (max-width: 1024px) 300px, 340px"
                      className="object-contain"
                    />
                  </div>
                  <figcaption className="p-5">
                    <h3 className="text-xl font-black text-[#1f1b17]">
                      {event.name}
                    </h3>
                    <p className="mt-2 min-h-12 text-sm leading-6 text-[#6b5d52]">
                      {event.detail}
                    </p>
                  </figcaption>
                </figure>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mx-auto mt-7 max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 rounded-2xl border border-[#e8ded3] bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="font-black text-[#1f1b17]">
              Let&apos;s plan your next celebration Here.
            </p>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-[#776b61]">
              Concept images illustrate possible styles. Décor, arrangements and
              availability are confirmed with our team.
            </p>
          </div>
          <button
            type="button"
            onClick={onBook}
            className="min-h-12 shrink-0 rounded-full bg-[#9c4800] px-6 text-sm font-black text-white hover:bg-[#783700]"
          >
            Plan your celebration <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
      <style jsx>{`
        .event-window {
          overflow: hidden;
          outline-offset: -4px;
        }
        .event-track {
          display: flex;
          width: max-content;
          animation: event-slide-right 100s linear infinite;
          will-change: transform;
        }
        .event-set {
          display: flex;
          flex-shrink: 0;
          gap: 20px;
          padding-right: 20px;
        }
        .event-card {
          width: min(78vw, 340px);
          flex-shrink: 0;
        }
        .event-window:hover .event-track,
        .event-window:focus-within .event-track,
        .is-paused .event-track {
          animation-play-state: paused;
        }
        @keyframes event-slide-right {
          from {
            transform: translateX(-50%);
          }
          to {
            transform: translateX(0);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .event-window {
            overflow-x: auto;
          }
          .event-track {
            animation: none;
            transform: none;
            will-change: auto;
          }
          .event-set[aria-hidden="true"] {
            display: none;
          }
        }
      `}</style>
    </section>
  );
}
