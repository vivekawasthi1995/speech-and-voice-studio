/**
 * Generates an RFC 5545 recurring daily calendar invite (.ics) for Google Calendar,
 * Apple Calendar, and Outlook — solves PWA daily habit retention without noisy browser push.
 */
export function buildDailyReminderIcs(timeHHMM: string, minutesPerDay: number, url = "https://speechvoicestudio.com/app"): string {
  const [rawH, rawM] = timeHHMM.split(":").map(Number);
  const h = Number.isFinite(rawH) ? Math.min(23, Math.max(0, rawH)) : 7;
  const m = Number.isFinite(rawM) ? Math.min(59, Math.max(0, rawM)) : 30;
  const dur = Math.max(5, Math.min(60, Math.round(minutesPerDay || 10)));

  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0);
  if (start.getTime() < now.getTime()) {
    start.setDate(start.getDate() + 1);
  }
  const end = new Date(start.getTime() + dur * 60_000);

  const pad = (n: number) => String(n).padStart(2, "0");
  const fmtLocal = (d: Date) =>
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const fmtUtc = (d: Date) =>
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Speech & Voice Studio//Daily Riyaz Reminder//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:vss-daily-riyaz-${fmtLocal(start)}@speechvoicestudio.com`,
    `DTSTAMP:${fmtUtc(now)}`,
    `DTSTART:${fmtLocal(start)}`,
    `DTEND:${fmtLocal(end)}`,
    "RRULE:FREQ=DAILY",
    `SUMMARY:Daily Voice & Speech Riyaz (${dur} min)`,
    `DESCRIPTION:Time for your ${dur}-minute Nadi Shodhana, resonance, and clarity routine.\\nOpen: ${url}`,
    `URL:${url}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT5M",
    "ACTION:DISPLAY",
    "DESCRIPTION:5 minutes to your daily voice warm-up!",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return lines.join("\r\n");
}

export function downloadDailyReminderIcs(timeHHMM: string, minutesPerDay: number): void {
  const ics = buildDailyReminderIcs(timeHHMM, minutesPerDay, typeof window !== "undefined" ? `${window.location.origin}/app` : undefined);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "speech-voice-daily-reminder.ics";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
