// Where the page runs (spec #65, 4.8): hosted copy vs local copy, and whether Sync can show.

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * True when the page is the hosted copy: served over http(s) from a host other than
 * localhost, 127.0.0.1 or [::1]. The built file opened from disk (file://) and the dev
 * server are the local copy. Takes the location parts so it runs without a DOM;
 * `window.location` and `URL` both fit.
 */
export function isHostedCopy(loc: { protocol: string; hostname: string }): boolean {
  return isHttp(loc) && !LOCAL_HOSTS.has(loc.hostname);
}

const isHttp = (loc: { protocol: string }) => loc.protocol === "http:" || loc.protocol === "https:";

/** True when Sync shows (spec 4.8): an http(s) page, hosted or dev server, with both Supabase keys set. */
export function syncAvailable(loc: { protocol: string }, url: string, key: string): boolean {
  return isHttp(loc) && url !== "" && key !== "";
}

/** What a return from Google sign-in adds to the address: the one-time code, its flow id, or the error. */
const SIGN_IN_PARAMS = ["code", "sb_flow_id", "error", "error_code", "error_description"];

/** `href` without the sign-in return params, so a code or an error never stays in the address bar or history. */
export function withoutSignInParams(href: string): string {
  const url = new URL(href);
  SIGN_IN_PARAMS.forEach((k) => url.searchParams.delete(k));
  return url.href;
}
