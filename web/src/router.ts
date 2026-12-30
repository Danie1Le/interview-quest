import { useEffect, useState } from "react";
import { BOARD_STEP_IDS } from "./content/videos";
import { FREE_BOARD } from "./logic/whiteboard";

// Hash routes only, so the app works from file:// (spec section 3).
export type Route =
  | { name: "today" }
  /** `recall`: open the Lesson at its Recall check. */
  | { name: "lesson"; id: string; recall?: boolean }
  | { name: "warmup" }
  | { name: "roadmap" }
  /** `import`: open Import solved problems, ready to paste into. */
  | { name: "neetcode"; import?: boolean }
  | { name: "backup" }
  | { name: "whiteboard"; id: string };

/** Map a location hash to a Route. Unknown routes show Today. */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, "");
  const lesson = /^\/lesson\/([^/]+)(\/recall)?$/.exec(path);
  if (lesson) {
    try {
      return { name: "lesson", id: decodeURIComponent(lesson[1]), ...(lesson[2] && { recall: true }) };
    } catch {
      return { name: "today" }; // malformed escape, e.g. "%"
    }
  }
  // `#/whiteboard` is the free board; `#/whiteboard/<id>` only a Step that has a Board.
  const board = /^\/whiteboard(?:\/([^/]+))?$/.exec(path);
  if (board) {
    const id = board[1] ?? FREE_BOARD;
    return id === FREE_BOARD || BOARD_STEP_IDS.has(id) ? { name: "whiteboard", id } : { name: "today" };
  }
  switch (path) {
    case "/warmup":
      return { name: "warmup" };
    case "/roadmap":
      return { name: "roadmap" };
    case "/neetcode":
      return { name: "neetcode" };
    case "/neetcode/import":
      return { name: "neetcode", import: true };
    case "/backup":
      return { name: "backup" };
    default:
      return { name: "today" };
  }
}

/** The hash link for a Route, the inverse of parseRoute. */
export function href(route: Route): string {
  if (route.name === "lesson") return `#/lesson/${encodeURIComponent(route.id)}${route.recall ? "/recall" : ""}`;
  if (route.name === "whiteboard") return route.id === FREE_BOARD ? "#/whiteboard" : `#/whiteboard/${route.id}`;
  if (route.name === "neetcode") return route.import ? "#/neetcode/import" : "#/neetcode";
  return route.name === "today" ? "#/" : `#/${route.name}`;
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
