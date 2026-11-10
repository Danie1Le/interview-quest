import { useEffect, useState } from "react";
import { dayOf, type Day } from "../logic/dates";

/** Local date, re-checked once a minute (spec section 4). */
export function useToday(): Day {
  const [today, setToday] = useState(() => dayOf(new Date()));
  useEffect(() => {
    const t = setInterval(() => setToday(dayOf(new Date())), 60_000);
    return () => clearInterval(t);
  }, []);
  return today;
}
