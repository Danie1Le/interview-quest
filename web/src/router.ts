import { useEffect, useState } from "react";

// Hash routes only, so the app works from file:// (spec section 3).
export type Route =
  | { name: "today" }
  | { name: "lesson"; id: string }
  | { name: "warmup" }
  | { name: "roadmap" }
  | { name: "neetcode" }
  | { name: "backup" };

/** Map a location hash to a Route. Unknown routes show Today. */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, "");
  const lesson = /^\/lesson\/([^/]+)$/.exec(path);
  if (lesson) {
    try {
      return { name: "lesson", id: decodeURIComponent(lesson[1]) };
    } catch {
      return { name: "today" }; // malformed escape, e.g. "%"
    }
  }
  switch (path) {
    case "/warmup":
      return { name: "warmup" };
    case "/roadmap":
      return { name: "roadmap" };
    case "/neetcode":
      return { name: "neetcode" };
    case "/backup":
      return { name: "backup" };
    default:
      return { name: "today" };
  }
}

/** The hash link for a Route, the inverse of parseRoute. */
export function href(route: Route): string {
  return route.name === "lesson" ? `#/lesson/${encodeURIComponent(route.id)}` : route.name === "today" ? "#/" : `#/${route.name}`;
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseRoute(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}
