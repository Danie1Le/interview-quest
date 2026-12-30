import { useEffect, useState } from "react";
import { dayOf, type Day } from "../logic/dates";

/**
 * Local date, read on every render; an idle screen re-renders within a minute of midnight (spec section 4).
 * For display only: a write reads the clock itself, because the last render can be from before midnight.
 */
export function useToday(): Day {
  const [, setDay] = useState(() => dayOf(new Date()));
  useEffect(() => {
    const t = setInterval(() => setDay(dayOf(new Date())), 60_000);
    return () => clearInterval(t);
  }, []);
  return dayOf(new Date());
}
