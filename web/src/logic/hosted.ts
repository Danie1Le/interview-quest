// Hosted copy vs local copy (spec #65): the hosted copy hides the Pace line and shows the privacy line.

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * True when the page is the hosted copy: served over http(s) from a host other than
 * localhost, 127.0.0.1 or [::1]. The built file opened from disk (file://) and the dev
 * server are the local copy. Takes the location parts so it runs without a DOM;
 * `window.location` and `URL` both fit.
 */
export function isHostedCopy(loc: { protocol: string; hostname: string }): boolean {
  return (loc.protocol === "http:" || loc.protocol === "https:") && !LOCAL_HOSTS.has(loc.hostname);
}
