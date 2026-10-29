"use client";

import {
  useRef,
  type CSSProperties,
  type HTMLAttributes,
  type PointerEvent,
  type ReactNode,
} from "react";

type SpotlightCardProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  spotlightColor?: string;
};

type SpotlightStyle = CSSProperties & {
  "--spotlight-x": string;
  "--spotlight-y": string;
  "--spotlight-color": string;
};

export default function SpotlightCard({
  children,
  className = "",
  spotlightColor = "rgba(255, 122, 0, 0.22)",
  onPointerMove,
  onPointerLeave,
  ...props
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch") return;
    const card = cardRef.current;
    if (!card) return;

    const rect = card.getBoundingClientRect();
    card.style.setProperty("--spotlight-x", `${event.clientX - rect.left}px`);
    card.style.setProperty("--spotlight-y", `${event.clientY - rect.top}px`);
    onPointerMove?.(event);
  }

  function handlePointerLeave(event: PointerEvent<HTMLDivElement>) {
    const card = cardRef.current;
    if (card) {
      card.style.setProperty("--spotlight-x", "50%");
      card.style.setProperty("--spotlight-y", "50%");
    }
    onPointerLeave?.(event);
  }

  const style: SpotlightStyle = {
    "--spotlight-x": "50%",
    "--spotlight-y": "50%",
    "--spotlight-color": spotlightColor,
  };

  return (
    <div
      ref={cardRef}
      className={`react-bits-spotlight-card ${className}`}
      style={style}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      {...props}
    >
      <span className="react-bits-spotlight-card__glow" aria-hidden="true" />
      <div className="relative z-[1] h-full">{children}</div>
    </div>
  );
}
