"use client";

import Image from "next/image";
import Link from "next/link";

export type BrandLogoSize = "sm" | "md" | "lg" | "xl";

export type BrandLogoProps = {
  name?: string;
  subtitle?: string;
  href?: string | null;
  inverse?: boolean;
  compact?: boolean;
  size?: BrandLogoSize;
  className?: string;
};

const sizeConfig: Record<
  BrandLogoSize,
  {
    box: string;
    px: number;
    title: string;
    subtitle: string;
    gap: string;
  }
> = {
  sm: {
    box: "h-8 w-8 sm:h-9 sm:w-9 rounded-xl",
    px: 72,
    title: "text-xs sm:text-[13px]",
    subtitle: "text-[7.5px] sm:text-[8px] tracking-[0.14em]",
    gap: "gap-2",
  },
  md: {
    box: "h-9 w-9 sm:h-11 sm:w-11 rounded-xl sm:rounded-2xl",
    px: 88,
    title: "text-sm sm:text-[15.5px] md:text-[16.5px]",
    subtitle: "text-[8.5px] sm:text-[9.5px] tracking-[0.18em]",
    gap: "gap-2 sm:gap-3",
  },
  lg: {
    box: "h-12 w-12 sm:h-14 sm:w-14 rounded-2xl",
    px: 112,
    title: "text-base sm:text-lg md:text-xl",
    subtitle: "text-[9.5px] sm:text-[10.5px] tracking-[0.2em]",
    gap: "gap-3 sm:gap-3.5",
  },
  xl: {
    box: "h-16 w-16 sm:h-20 sm:w-20 rounded-3xl",
    px: 160,
    title: "text-xl sm:text-2xl",
    subtitle: "text-xs tracking-[0.22em]",
    gap: "gap-4",
  },
};

export default function BrandLogo({
  name = "Z CAFE & RESTRO",
  subtitle = "Good Food • Great Vibes • Together",
  href = "/",
  inverse = false,
  compact = false,
  size = "md",
  className = "",
}: BrandLogoProps) {
  const cfg = sizeConfig[size] || sizeConfig.md;

  const content = (
    <>
      {/* Luxury Golden Z Medallion */}
      <span
        className={`relative shrink-0 flex items-center justify-center overflow-hidden border transition-all duration-300 group-hover:scale-105 ${
          cfg.box
        } ${
          inverse
            ? "bg-[#110f0d] border-[#d4af37]/45 ring-1 ring-amber-500/25 shadow-[0_4px_16px_rgba(0,0,0,0.5)] group-hover:border-amber-400 group-hover:ring-amber-400/50 group-hover:shadow-[0_4px_22px_rgba(212,175,55,0.25)]"
            : "bg-[#141210] border-[#c59b27]/40 ring-1 ring-black/10 shadow-[0_3px_12px_rgba(20,15,10,0.18)] group-hover:border-amber-500/70 group-hover:shadow-[0_4px_18px_rgba(197,155,39,0.24)]"
        }`}
      >
        <Image
          src="/image.png"
          alt={name}
          width={cfg.px}
          height={cfg.px}
          priority
          className="h-full w-full object-cover object-[50%_39%] scale-[2.15] transition-transform duration-500 ease-out group-hover:scale-[2.3]"
        />
        {/* Subtle glass bevel & inner metallic highlight */}
        <span className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/20" />
      </span>

      {/* Brand Typography & Tagline */}
      {!compact && (
        <span className="min-w-0 flex flex-col justify-center text-left">
          <strong
            className={`block truncate font-black tracking-wider uppercase transition-colors leading-tight ${
              cfg.title
            } ${
              inverse
                ? "text-white group-hover:text-amber-200"
                : "text-[#1c1917] group-hover:text-[#b45309]"
            }`}
          >
            {name}
          </strong>
          {subtitle && (
            <small
              className={`hidden xs:block sm:block truncate font-bold uppercase transition-colors leading-none mt-0.5 sm:mt-1 ${
                cfg.subtitle
              } ${
                inverse
                  ? "text-amber-400/85 group-hover:text-amber-300"
                  : "text-[#b45309] group-hover:text-amber-700"
              }`}
            >
              {subtitle}
            </small>
          )}
        </span>
      )}
    </>
  );

  const containerClasses = `group inline-flex min-w-0 items-center ${cfg.gap} ${className}`;

  if (href) {
    return (
      <Link href={href} className={containerClasses} aria-label={`${name} Home`}>
        {content}
      </Link>
    );
  }

  return <span className={containerClasses}>{content}</span>;
}

/**
 * Full Luxury Emblem Card for intros, heroes, modals, and landing sections
 */
export function BrandEmblemBanner({
  className = "",
  showTagline = true,
}: {
  className?: string;
  showTagline?: boolean;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl sm:rounded-3xl border border-[#d4af37]/45 bg-[#12100e] p-2 sm:p-2.5 shadow-[0_16px_45px_rgba(0,0,0,0.7)] ring-1 ring-amber-400/25 ${className}`}
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl sm:rounded-2xl">
        <Image
          src="/image.png"
          alt="Z CAFE & RESTRO"
          fill
          priority
          sizes="(max-width: 640px) 100vw, 520px"
          className="object-cover"
        />
        <div className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/10" />
      </div>
      {showTagline && (
        <div className="mt-2 text-center">
          <p className="text-[10px] sm:text-xs font-black tracking-[0.2em] uppercase text-amber-400/90">
            Good Food • Great Vibes • Together
          </p>
        </div>
      )}
    </div>
  );
}
