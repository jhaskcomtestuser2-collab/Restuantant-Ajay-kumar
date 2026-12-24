export function parseTimeToMinutes(timeStr?: string | null): number | null {
  if (!timeStr || typeof timeStr !== "string") return null;
  const trimmed = timeStr.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*(AM|PM))?$/i);
  if (!match) return null;
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === "PM" && hours < 12) hours += 12;
  if (meridiem === "AM" && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

export function getCurrentTimeMinutes(now = new Date()): number {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: process.env.RESTAURANT_TIMEZONE || "Asia/Kolkata",
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23",
    });
    const parts = formatter.formatToParts(now);
    const hour = parseInt(parts.find((p) => p.type === "hour")?.value || "0", 10);
    const minute = parseInt(parts.find((p) => p.type === "minute")?.value || "0", 10);
    return hour * 60 + minute;
  } catch {
    return now.getHours() * 60 + now.getMinutes();
  }
}

type Schedule = {
  opening_time?: string;
  closing_time?: string;
  is_ordering_enabled?: boolean;
  closed_message?: string;
};

function clock(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return `${hours % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}`;
}

export function isRestaurantOpen(settings?: Schedule | null, now = new Date()): {
  isOpen: boolean;
  reason?: string;
  hours?: string;
} {
  const start = parseTimeToMinutes(settings?.opening_time);
  const end = parseTimeToMinutes(settings?.closing_time);
  const hours = start !== null && end !== null ? `${clock(start)} - ${clock(end)}` : undefined;
  // Older installations saved a fixed reopening promise as the default notice.
  const saved = settings?.closed_message?.trim();
  const notice = saved && !/^The kitchen is closed\. QR ordering opens tomorrow at /i.test(saved) ? saved : "";
  if (settings?.is_ordering_enabled === false || start === end && start !== null) {
    return { isOpen: false, hours, reason: notice || "QR ordering is currently paused by the restaurant." };
  }
  if (start === null || end === null) return { isOpen: true };

  const current = getCurrentTimeMinutes(now);
  const open = start < end
    ? current >= start && current < end
    : current >= start || current < end;
  if (open) return { isOpen: true, hours };

  const day = current < start ? "today" : "tomorrow";
  return {
    isOpen: false,
    hours,
    reason: `${notice || "The kitchen is closed."} QR ordering opens ${day} at ${clock(start)}.`,
  };
}
