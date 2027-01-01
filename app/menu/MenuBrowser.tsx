"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import sections from "./menu.json";

const pages = [
  "Cover", "Soups & starters", "Kebabs & curries", "Biryani & breads",
  "Chinese & café", "Birthdays", "Anniversaries", "Thalis & contact",
];
const imagePath = (page: number) => `/restaurant-menu/page-${page}.webp`;
const pdf = "/restaurant-menu/z-cafe-menu.pdf";
const categories = Array.from(new Set(sections.map(section => section.title)));

export default function MenuBrowser() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const viewer = useRef<HTMLDivElement>(null);

  function showPage(number: number) {
    setPage(number);
    setZoom(false);
    viewer.current?.scrollTo(0, 0);
    dialog.current?.showModal();
  }

  const words = query.toLowerCase().trim().split(/\s+/);
  const matches = sections.filter(section => !category || category === section.title)
    .map(section => ({
      ...section,
      items: section.items.filter(item => {
        const text = [section.title, item.name, item.details].join(" ").toLowerCase();
        return words.every(word => text.includes(word));
      }),
    })).filter(section => section.items.length);

  return (
    <>
      <section className="relative isolate overflow-hidden bg-[#123439] text-white">
        <Image src="/food/tandoor-starters.jpg" alt="" fill preload sizes="100vw" className="-z-20 object-cover object-center md:ml-[37%] md:!w-[63%]" />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#123439] via-[#123439]/90 to-[#123439]/40 md:to-transparent" />
        <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#ffce83]">Happy New Year 2027 · Anisabad · Patna</p>
          <h1 className="my-3 font-serif text-4xl leading-tight sm:text-6xl">Z Cafe &amp; Restro<br />Menu</h1>
          <div className="mt-6 flex flex-wrap gap-3 text-sm font-bold">
            <a href="#dishes" className="rounded-full bg-[#ffd18b] px-5 py-3 text-[#123439]">Find a dish</a>
            <a href={pdf} download className="rounded-full border border-white/60 bg-[#123439]/50 px-5 py-3">Download PDF ↓</a>
          </div>
        </div>
      </section>
      <div className="mx-auto max-w-6xl px-4 pb-12 sm:px-8">
        <section aria-label="Menu images" className="py-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-serif text-2xl">Browse by page</h2>
            <a className="text-sm font-semibold underline underline-offset-4" href={pdf} target="_blank" rel="noopener">Open PDF ↗</a>
          </div>
          <div className="flex snap-x gap-3 overflow-x-auto pb-3 md:grid md:grid-cols-8">
            {pages.map((label, i) => (
              <button key={label} onClick={() => showPage(i + 1)} className="group w-28 shrink-0 snap-start cursor-zoom-in text-left md:w-auto">
                <Image src={imagePath(i + 1)} alt={`Z Cafe menu page ${i + 1}`} width={1600} height={2263} sizes="128px" className="rounded-md shadow-sm transition group-hover:brightness-125" />
                <span className="mt-2 block text-xs font-bold">{label}</span>
              </button>
            ))}
          </div>
        </section>
        <dialog ref={dialog} aria-label="Printed menu" onKeyDown={e => {
          if (e.key === "ArrowLeft" && page > 1) showPage(page - 1);
          if (e.key === "ArrowRight" && page < pages.length) showPage(page + 1);
        }} className="fixed inset-0 m-auto w-[98vw] max-w-5xl rounded-xl bg-[#102b30] text-white backdrop:bg-black/80">
          <div className="flex items-center justify-between px-3 py-2 text-sm">
            <span aria-live="polite">{page} / 8 · {pages[page - 1]}</span>
            <button className="p-3" onClick={() => setZoom(!zoom)}>{zoom ? "Fit" : "Zoom +"}</button>
            <button className="p-3" onClick={() => dialog.current?.close()}>Close ×</button>
          </div>
          <div ref={viewer} className="h-[68dvh] overflow-auto overscroll-contain">
            <Image src={imagePath(page)} alt={`Z Cafe & Restro menu: ${pages[page - 1]}`} unoptimized width={1600} height={2263}
              className={zoom ? "mx-auto w-[1100px] max-w-none" : "h-full w-full object-contain"} />
          </div>
          <div className="flex items-center justify-between px-3 py-1 text-sm font-bold">
            <button disabled={page === 1} className="py-3 disabled:opacity-40" onClick={() => showPage(page - 1)}>← Previous</button>
            <a href={imagePath(page)} download className="py-3 underline">Save image</a>
            <button disabled={page === pages.length} className="py-3 disabled:opacity-40" onClick={() => showPage(page + 1)}>Next →</button>
          </div>
        </dialog>
        <section id="dishes" className="scroll-mt-24 sm:scroll-mt-28 border-t border-[#193b40]/20 pt-7">
          <h2 className="font-serif text-3xl">Dishes &amp; prices</h2>
          <p className="mt-2 text-sm">Dining here? Scan your table QR code for current availability and ordering.</p>
          <div className="sticky top-[81px] z-10 sm:top-[97px] grid gap-2 bg-[#faf7ef] py-4 sm:grid-cols-[1fr_18rem]">
            <input type="search" aria-label="Search the menu" placeholder="Search biryani, paneer, thali…" className="min-w-0 rounded-xl border bg-white px-4 py-3" value={query} onChange={e => setQuery(e.target.value)} />
            <select aria-label="Menu category" value={category} onChange={e => setCategory(e.target.value)} className="min-w-0 rounded-xl border bg-white px-4 py-3">
              <option value="">All categories</option>
              {categories.map(title => <option key={title}>{title}</option>)}
            </select>
          </div>
          <div aria-live="polite" className="mb-4 flex items-center justify-between text-sm">
            {matches.length ? `${matches.reduce((count, section) => count + section.items.length, 0)} items` : "No matches. Try another dish."}
            {(query || category) && <button className="font-bold underline" onClick={() => { setCategory(""); setQuery(""); }}>Clear filters</button>}
          </div>
          <div className="gap-6 md:columns-2">
            {matches.map(section => (
              <section key={section.title + section.page} className="mb-5 break-inside-avoid rounded-2xl border border-[#ece4d4] bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-2xl">{section.title}</h3>
                  <button onClick={() => showPage(section.page)} className="shrink-0 rounded-full bg-[#faf3e6] px-3 py-2 text-xs font-bold text-[#815521]">Page {section.page} ↗</button>
                </div>
                <ul className="mt-2 divide-y divide-stone-100">
                  {section.items.map(item => (
                    <li key={item.name} className="flex justify-between gap-3 py-3 text-sm">
                      <div><strong>{item.name}</strong>{item.details && <p className="mt-1 leading-5 text-stone-600">{item.details}</p>}</div>
                      <span className="whitespace-nowrap font-bold tabular-nums">₹{item.price.replace("/", " / ₹")}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
