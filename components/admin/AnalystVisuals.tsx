import { memo, type ReactNode } from "react";
import Image from "next/image";
import styles from "./AdminAiClient.module.css";

const glyphs = {
  wave: <path d="M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4" />,
  mic: <><rect x="9" y="2" width="6" height="13" rx="3" /><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-3 0h6" /></>,
  keyboard: <><rect x="2" y="5" width="20" height="14" rx="3" /><path d="M6 10h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M7 14h.1m3 0h6" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></>,
  down: <path d="m7 10 5 5 5-5" />,
  spark: <><path d="m10 3 1.8 5.2L17 10l-5.2 1.8L10 17l-1.8-5.2L3 10l5.2-1.8L10 3Z" /><path d="m18 14 .9 2.9L22 18l-3.1 1.1L18 22l-1.1-2.9L14 18l2.9-1.1L18 14Z" /></>,
  sales: <><path d="M4 4v15h16M8 14l4-4 3 2 5-6m-4 0h4v4" /></>,
  menu: <><path d="M4 17a8 8 0 0 1 16 0M2 19h20m-11-13a1 1 0 1 1 2 0v2h-2z" /></>,
  guests: <><circle cx="9" cy="8" r="3" /><path d="M3 19v-2a5 5 0 0 1 5-4h2a5 5 0 0 1 5 4v2m1-14a3 3 0 0 1 0 6m2 3a4 4 0 0 1 3 4v1" /></>,
  kitchen: <><path d="M7 14a4 4 0 1 1 .4-7.9 5 5 0 0 1 9.2 0A4 4 0 1 1 17 14v6H7v-6Zm0 3h10" /></>,
  shield: <><path d="m12 2 8 3v6c0 5-4.5 8.5-8 11-3.5-2.5-8-6-8-11V5l8-3Z" /><path d="m8.5 11.5 2.5 2.5 4.5-5" /></>,
  dashboard: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  exit: <><path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5m-1-8h12m-4-4 4 4-4 4" /></>,
  text: <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M7 9h10M7 13h7" /></>,
  pause: <><path d="M8 5v14M16 5v14" strokeWidth="3.5" /></>,
  play: <path d="m8 5 10 7-10 7V5Z" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  enter: <path d="M20 5v8a2 2 0 0 1-2 2H4m5-5-5 5 5 5" />,
} satisfies Record<string, ReactNode>;

export function AnalystIcon({ name, size = 18 }: { name: keyof typeof glyphs; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{glyphs[name]}</svg>;
}

export const VoiceOrb = memo(function VoiceOrb() {
  return (
    <div className={styles.orbStage} aria-hidden="true">
      <div className={styles.orbit} />
      <div className={styles.orbArt}>
        <Image src="/jarvis-orb.webp" alt="" width={576} height={576} sizes="256px" loading="eager" className={styles.mesh} />
      </div>
    </div>
  );
});
