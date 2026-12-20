import { useEffect, useMemo, useState } from "react";
import { COURSE_WEEKS, FREE_MAX_BUDGET_MIN, FREE_PROGRAM_WEEKS } from "./catalog";
import { fetchWeekPlan, getCachedWeekPlan, weekCacheKey } from "./content-api";
import { addDays, daysBetween, timeOfDayLabel, ymd } from "./dates";
import { isPro, useStore } from "./store";
import type { Routine, SessionLog } from "./types";

export function useProgram() {
  const profile = useStore((s) => s.profile);
  const sessions = useStore((s) => s.sessions);
  const entitlement = useStore((s) => s.entitlement);
  const quietMode = useStore((s) => !!s.prefs.quietMode);
  const pro = isPro(entitlement);

  const effectiveProfile = useMemo(() => {
    if (!profile) return null;
    return pro ? profile : { ...profile, minutesPerDay: Math.min(profile.minutesPerDay, FREE_MAX_BUDGET_MIN) };
  }, [profile, pro]);

  const programSessions = useMemo(() => sessions.filter((s) => s.kind === "program" && s.completed), [sessions]);
  const locked = !!effectiveProfile && !pro && effectiveProfile.programWeek > FREE_PROGRAM_WEEKS;

  const startSessionIndex = useMemo(() => {
    if (!effectiveProfile) return 0;
    const slots = Math.min(7, Math.max(1, effectiveProfile.daysPerWeek));
    return effectiveProfile.programWeek > COURSE_WEEKS
      ? programSessions.length
      : (effectiveProfile.programWeek - 1) * slots;
  }, [effectiveProfile, programSessions.length]);

  const cacheKey = effectiveProfile ? weekCacheKey(effectiveProfile, startSessionIndex, quietMode, pro) : "";
  const [plan, setPlan] = useState<Routine[]>(() =>
    effectiveProfile && !locked ? getCachedWeekPlan(effectiveProfile, startSessionIndex, quietMode, pro) ?? [] : [],
  );
  const [loading, setLoading] = useState<boolean>(() =>
    Boolean(effectiveProfile && !locked && !getCachedWeekPlan(effectiveProfile, startSessionIndex, quietMode, pro)),
  );

  useEffect(() => {
    if (!effectiveProfile || locked) {
      setPlan([]);
      setLoading(false);
      return;
    }
    const cached = getCachedWeekPlan(effectiveProfile, startSessionIndex, quietMode, pro);
    if (cached) {
      setPlan(cached);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchWeekPlan(effectiveProfile, startSessionIndex, quietMode, pro)
      .then((routines) => {
        if (!cancelled) {
          setPlan(routines);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey, locked]);

  return useMemo(() => {
    if (!effectiveProfile) return null;
    const weekEnd = addDays(effectiveProfile.weekStartDate, 7);
    const doneThisWeek = programSessions.filter((s) => {
      const d = ymd(s.startedAt);
      return d >= effectiveProfile.weekStartDate && d < weekEnd;
    });
    const doneRefs = new Set(doneThisWeek.map((s) => s.refId));
    const nextIndex = plan.findIndex((r) => !doneRefs.has(r.refId));
    const today = ymd();
    const todayDone = doneThisWeek.some((s) => ymd(s.startedAt) === today);
    const dayOfWeek = Math.min(7, Math.max(1, daysBetween(effectiveProfile.weekStartDate, today) + 1));
    return {
      profile: effectiveProfile,
      plan,
      loading,
      doneRefs,
      doneThisWeek,
      nextIndex: nextIndex === -1 ? null : nextIndex,
      todayDone,
      weekEnd,
      dayOfWeek,
      inMaintenance: effectiveProfile.programWeek > COURSE_WEEKS,
      totalProgramSessions: programSessions.length,
    };
  }, [effectiveProfile, plan, loading, programSessions]);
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
