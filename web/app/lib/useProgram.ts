import { useMemo } from "react";
import { FREE_MAX_BUDGET_MIN } from "./catalog";
import { addDays, daysBetween, timeOfDayLabel, ymd } from "./dates";
import { buildWeekPlan, COURSE_WEEKS } from "./engine";
import { isPro, useStore } from "./store";
import type { SessionLog } from "./types";

export function useProgram() {
  const profile = useStore((s) => s.profile);
  const sessions = useStore((s) => s.sessions);
  const entitlement = useStore((s) => s.entitlement);
  const pro = isPro(entitlement);

  return useMemo(() => {
    if (!profile) return null;
    const effectiveProfile = pro
      ? profile
      : { ...profile, minutesPerDay: Math.min(profile.minutesPerDay, FREE_MAX_BUDGET_MIN) };
    const programSessions = sessions.filter((s) => s.kind === "program" && s.completed);
    const plan = buildWeekPlan(effectiveProfile, programSessions.length);
    const weekEnd = addDays(profile.weekStartDate, 7);
    const doneThisWeek = programSessions.filter((s) => {
      const d = ymd(s.startedAt);
      return d >= profile.weekStartDate && d < weekEnd;
    });
    const doneRefs = new Set(doneThisWeek.map((s) => s.refId));
    const nextIndex = plan.findIndex((r) => !doneRefs.has(r.refId));
    const today = ymd();
    const todayDone = doneThisWeek.some((s) => ymd(s.startedAt) === today);
    const dayOfWeek = Math.min(7, Math.max(1, daysBetween(profile.weekStartDate, today) + 1));
    return {
      profile: effectiveProfile,
      plan,
      doneRefs,
      doneThisWeek,
      nextIndex: nextIndex === -1 ? null : nextIndex,
      todayDone,
      weekEnd,
      dayOfWeek,
      inMaintenance: profile.programWeek > COURSE_WEEKS,
      totalProgramSessions: programSessions.length,
    };
  }, [profile, sessions, pro]);
}

export function computeStats(sessions: SessionLog[]) {
  const today = ymd();
  const days = new Set(sessions.map((s) => ymd(s.startedAt)));

  // Streak: consecutive days with practice, ending today or yesterday.
  let streak = 0;
  let cursor = days.has(today) ? today : addDays(today, -1);
  while (days.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }

  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const last7Sessions = sessions.filter((s) => ymd(s.startedAt) >= last7[0]);
  const minutesByDay = last7.map((d) => ({
    date: d,
    minutes: sessions.filter((s) => ymd(s.startedAt) === d).reduce((a, s) => a + s.durationSec / 60, 0),
  }));
  const daysPracticed7 = minutesByDay.filter((d) => d.minutes > 0).length;
  const minutes7 = minutesByDay.reduce((a, d) => a + d.minutes, 0);

  // Usual practice time (median start hour over last 30 sessions).
  const recent = sessions.slice(-30);
  let usualTime: string | null = null;
  let usualLabel: string | null = null;
  if (recent.length) {
    const mins = recent.map((s) => {
      const d = new Date(s.startedAt);
      return d.getHours() * 60 + d.getMinutes();
    });
    mins.sort((a, b) => a - b);
    const med = mins[Math.floor(mins.length / 2)];
    const h = Math.floor(med / 60);
    const m = med % 60;
    const d = new Date();
    d.setHours(h, m);
    usualTime = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    usualLabel = timeOfDayLabel(h);
  }

  const totalMinutes = sessions.reduce((a, s) => a + s.durationSec / 60, 0);
  const avgSession = sessions.length ? totalMinutes / sessions.length : 0;

  return {
    streak,
    last7,
    last7Sessions,
    minutesByDay,
    daysPracticed7,
    minutes7,
    usualTime,
    usualLabel,
    totalMinutes,
    totalSessions: sessions.length,
    avgSession,
    practiceDays: days,
  };
}
