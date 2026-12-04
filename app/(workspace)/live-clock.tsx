"use client";

import { useEffect, useState } from "react";
import { zone } from "../../lib/time";

const formatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: zone, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

export function LiveClock({ serverTime }: { serverTime: number }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const interval = window.setInterval(() => setElapsed(performance.now() - start), 250);
    return () => window.clearInterval(interval);
  }, []);

  const now = new Date(serverTime + elapsed);
  return <time dateTime={now.toISOString()} className="block font-display text-[clamp(2.6rem,10vw,5rem)] leading-none font-bold tracking-tight tabular-nums">
    {formatter.format(now)}
  </time>;
}
