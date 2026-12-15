// The game's version: ONE place. Semantic versioning, see RELEASING.md. A release bumps this AND adds the
// matching entry at the top of CHANGES.json; tools/check-release.py (CI + tests/release.cjs) fails if they disagree.
// VERSION is the INTERNAL number: the online server's minimum version (min_client), the CHANGES.json order, the git tags and the
// iPhone build's version (App Store Connect may refuse a lower one) all need it to keep climbing.
export const VERSION = '0.81.0';

// THE BETA NUMBER (Oliver, 2026-12-15: "restart the versioning ... it's beta, so it can't be v1"): what players SEE. Derived, never
// typed: internal 0.<BETA_FROM + n>.p is Beta 0.<n + 1>.p, so 0.81.0 is Beta 0.1.0, 0.81.1 is Beta 0.1.1, 0.82.0 is Beta 0.2.0.
// A version from before the beta (or a 1.x one) is shown as it is.
export const BETA_FROM = 81;
export const shownVersion = (v = VERSION) => {
  const m = /^0\.(\d+)\.(\d+)$/.exec(String(v));
  return m && +m[1] >= BETA_FROM ? `Beta 0.${+m[1] - BETA_FROM + 1}.${m[2]}` : `v${v}`;
};
export const SHOWN_VERSION = shownVersion();
