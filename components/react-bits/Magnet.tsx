"use client";

import {
  useEffect,
  useRef,
  type HTMLAttributes,
  type PointerEvent,
  type ReactNode,
} from "react";

type MagnetProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  padding?: number;
  magnetStrength?: number;
  maxOffset?: number;
  innerClassName?: string;
};

export default function Magnet({
  children,
  padding = 72,
  magnetStrength = 3,
  maxOffset = 14,
  className = "",
  innerClassName = "",
  onPointerMove,
  onPointerLeave,
  ...props
}: MagnetProps) {
  const innerRef = useRef<HTMLDivElement>(null);
  const reduceMotionRef = useRef(false);

  useEffect(() => {
    reduceMotionRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  function reset() {
    if (innerRef.current) innerRef.current.style.transform = "translate3d(0, 0, 0)";
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch" || reduceMotionRef.current) return;
    const inner = innerRef.current;
    if (!inner) return;

    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - (rect.left + rect.width / 2);
    const y = event.clientY - (rect.top + rect.height / 2);
    const outsideX = Math.max(0, Math.abs(x) - rect.width / 2);
    const outsideY = Math.max(0, Math.abs(y) - rect.height / 2);
    if (Math.hypot(outsideX, outsideY) > padding) {
      reset();
      return;
    }

    const offsetX = Math.max(-maxOffset, Math.min(maxOffset, x / magnetStrength));
    const offsetY = Math.max(-maxOffset, Math.min(maxOffset, y / magnetStrength));
    inner.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0)`;
    onPointerMove?.(event);
  }

  function handlePointerLeave(event: PointerEvent<HTMLDivElement>) {
    reset();
    onPointerLeave?.(event);
  }

  return (
    <div
      className={className}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      {...props}
    >
      <div
        ref={innerRef}
        className={`will-change-transform transition-transform duration-300 ease-out ${innerClassName}`}
      >
        {children}
      </div>
    </div>
  );
}
