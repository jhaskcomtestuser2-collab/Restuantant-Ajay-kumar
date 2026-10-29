"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

type CurvedMenuLoopProps = {
  text: string;
  speed?: number;
  className?: string;
};

const WAVE_PATH =
  "M-220 150 C-20 238 180 62 380 150 S780 238 980 150 S1380 62 1580 150 S1980 238 2180 150";

export default function CurvedMenuLoop({
  text,
  speed = 34,
  className = "",
}: CurvedMenuLoopProps) {
  const measureRef = useRef<SVGTextElement>(null);
  const textPathRef = useRef<SVGTextPathElement>(null);
  const [spacing, setSpacing] = useState(0);
  const id = `menu-wave-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const normalizedText = useMemo(() => `${text.trim()} \u00A0`, [text]);
  const repeatedText = spacing
    ? normalizedText.repeat(Math.ceil(2600 / spacing) + 2)
    : normalizedText;

  useEffect(() => {
    const measure = () => {
      if (measureRef.current) setSpacing(measureRef.current.getComputedTextLength());
    };
    measure();
    document.fonts?.ready.then(measure);
  }, [normalizedText]);

  useEffect(() => {
    const textPath = textPathRef.current;
    if (!textPath || !spacing) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let offset = -spacing;
    let frame = 0;
    let previous = 0;

    const animate = (now: number) => {
      if (previous && !reduceMotion) {
        offset -= ((now - previous) / 1000) * speed;
        if (offset <= -spacing * 2) offset += spacing;
        textPath.setAttribute("startOffset", `${offset}px`);
      }
      previous = now;
      frame = window.requestAnimationFrame(animate);
    };

    textPath.setAttribute("startOffset", `${offset}px`);
    frame = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frame);
  }, [spacing, speed]);

  return (
    <div
      className={`relative h-64 w-full overflow-hidden bg-[#fffaf5] sm:h-72 ${className}`}
      style={{
        maskImage: "linear-gradient(to right, transparent, black 5%, black 95%, transparent)",
        WebkitMaskImage: "linear-gradient(to right, transparent, black 5%, black 95%, transparent)",
      }}
    >
      <svg
        className="absolute left-1/2 top-1/2 h-[300px] max-w-none -translate-x-1/2 -translate-y-1/2 select-none"
        style={{ width: "max(2200px, calc(100% + 360px))" }}
        viewBox="0 0 2000 300"
        role="img"
        aria-label={text}
      >
        <defs>
          <path id={id} d={WAVE_PATH} fill="none" />
          <linearGradient id={`${id}-fill`} x1="0" x2="1">
            <stop offset="0" stopColor="#e96f00" />
            <stop offset="0.5" stopColor="#ff8b24" />
            <stop offset="1" stopColor="#d85d00" />
          </linearGradient>
        </defs>
        <use href={`#${id}`} fill="none" stroke={`url(#${id}-fill)`} strokeWidth="76" strokeLinecap="round" />
        <text ref={measureRef} className="text-[29px] font-black uppercase tracking-[0.04em]" style={{ opacity: 0 }}>
          {normalizedText}
        </text>
        {spacing > 0 && (
          <text className="fill-white text-[29px] font-black uppercase tracking-[0.04em]">
            <textPath ref={textPathRef} href={`#${id}`} startOffset={-spacing}>
              {repeatedText}
            </textPath>
          </text>
        )}
      </svg>
    </div>
  );
}
