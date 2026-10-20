"use client";

import { useEffect, useState } from "react";

function greetingForHour(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatParts(now: Date) {
  const time = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  // Drop AM/PM into a quieter suffix for the big display
  const match = time.match(/^(.+?)\s*(AM|PM)$/i);
  const clock = match ? match[1] : time;
  const meridiem = match ? match[2] : "";
  const date = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  return { clock, meridiem, date, greeting: greetingForHour(now.getHours()) };
}

export function DashboardClock() {
  const [parts, setParts] = useState(() => formatParts(new Date()));

  useEffect(() => {
    const tick = () => setParts(formatParts(new Date()));
    tick();
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="min-w-0">
      <div className="flex items-baseline gap-2">
        <p className="clock-display text-5xl font-semibold tracking-tight text-foreground sm:text-6xl">
          {parts.clock}
        </p>
        {parts.meridiem ? (
          <span className="text-sm font-medium text-muted-foreground sm:text-base">{parts.meridiem}</span>
        ) : null}
      </div>
      <p className="mt-2 text-sm text-muted-foreground sm:text-base">{parts.date}</p>
      <p className="font-display mt-0.5 text-base font-medium text-foreground sm:text-lg">
        {parts.greeting}
      </p>
    </div>
  );
}
