import Image from "next/image";
import Link from "next/link";

type BrandLogoProps = {
  name?: string;
  subtitle?: string;
  href?: string;
  inverse?: boolean;
  compact?: boolean;
  className?: string;
};

export default function BrandLogo({
  name = "ZCafe & Restro",
  subtitle,
  href = "/",
  inverse = false,
  compact = false,
  className = "",
}: BrandLogoProps) {
  return (
    <Link href={href} className={`group inline-flex min-w-0 items-center gap-2 sm:gap-3 ${className}`}>
      <Image
        src="/zcafe-logo.png"
        alt=""
        width={44}
        height={44}
        priority
        className="h-9 w-9 sm:h-11 sm:w-11 shrink-0 rounded-xl sm:rounded-2xl bg-white object-contain p-0.5 shadow-sm ring-1 ring-black/5 transition-transform group-hover:scale-105"
      />
      {!compact && (
        <span className="min-w-0">
          <strong className={`block truncate text-sm sm:text-[16px] md:text-[17px] font-black tracking-tight ${inverse ? "text-white" : "text-[#242424]"}`}>
            {name}
          </strong>
          {subtitle && (
            <small className={`hidden sm:block truncate text-[9px] font-bold tracking-[.14em] ${inverse ? "text-white/65" : "text-[#858585]"}`}>
              {subtitle}
            </small>
          )}
        </span>
      )}
    </Link>
  );
}
