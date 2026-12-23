// AdMob scaffolding — DISABLED by default, fail-closed.
//
// Open Road currently shows no ads (see OBSERVABILITY.md: AdMob is not
// recommended for this audience, and the privacy policy says so). This module
// is the single gate any future ad surface must go through so that enabling
// ads is a deliberate, reviewed change — never an accident of a stray env var.
//
// Rules enforced here:
// - Empty or malformed env = disabled. No ad unit IDs are hard-coded anywhere;
//   the owner creates them in AdMob and sets them in the host env.
// - Ads require BOTH the explicit opt-in flag AND a valid unit ID for the
//   requested format. One without the other stays disabled.
// - Ads require UMP consent (canRequestAds) gathered by the native shell
//   before any ad request. This module never assumes consent.
// - Ads are allow-listed by route. Crisis/support/safety/account surfaces
//   (mental health, assistant, legal, child safety, deletion, login, …) can
//   never show ads, and neither can any route not listed below — new pages
//   are ad-free until someone deliberately adds them.
// - Rewarded ads additionally require an explicit user opt-in action.
// - The native AdMob SDK is NOT bundled (see android-app/MOBILE.md). Setting
//   these env vars alone shows nothing; the SDK + UMP flow + privacy/Data
//   safety update must land together in a PC-verified build first.

export type AdFormat = "banner" | "interstitial" | "rewarded" | "native";

export type AdsConfig = {
  enabled: boolean;
  unitIds: Partial<Record<AdFormat, string>>;
};

type EnvLike = Record<string, string | undefined>;

// AdMob ad unit IDs look like ca-app-pub-<16 digits>/<10 digits>.
// (The app ID uses a "~" instead of "/" and belongs in the Android build,
// never in web env — see android-app/MOBILE.md.)
const AD_UNIT_ID = /^ca-app-pub-\d{16}\/\d{10}$/;

const UNIT_ID_ENV: Record<AdFormat, string> = {
  banner: "NEXT_PUBLIC_ADMOB_BANNER_UNIT_ID",
  interstitial: "NEXT_PUBLIC_ADMOB_INTERSTITIAL_UNIT_ID",
  rewarded: "NEXT_PUBLIC_ADMOB_REWARDED_UNIT_ID",
  native: "NEXT_PUBLIC_ADMOB_NATIVE_UNIT_ID",
};

// Static references: Next.js only inlines NEXT_PUBLIC_* vars accessed by
// literal name, so the default must spell each one out (dynamic
// process.env[key] lookups would silently read undefined in the browser).
const DEFAULT_ENV: EnvLike = {
  NEXT_PUBLIC_ADS_ENABLED: process.env.NEXT_PUBLIC_ADS_ENABLED,
  NEXT_PUBLIC_ADMOB_BANNER_UNIT_ID: process.env.NEXT_PUBLIC_ADMOB_BANNER_UNIT_ID,
  NEXT_PUBLIC_ADMOB_INTERSTITIAL_UNIT_ID: process.env.NEXT_PUBLIC_ADMOB_INTERSTITIAL_UNIT_ID,
  NEXT_PUBLIC_ADMOB_REWARDED_UNIT_ID: process.env.NEXT_PUBLIC_ADMOB_REWARDED_UNIT_ID,
  NEXT_PUBLIC_ADMOB_NATIVE_UNIT_ID: process.env.NEXT_PUBLIC_ADMOB_NATIVE_UNIT_ID,
};

export function readAdsConfig(env: EnvLike = DEFAULT_ENV): AdsConfig {
  const unitIds: Partial<Record<AdFormat, string>> = {};
  for (const format of Object.keys(UNIT_ID_ENV) as AdFormat[]) {
    const value = env[UNIT_ID_ENV[format]]?.trim();
    if (value && AD_UNIT_ID.test(value)) unitIds[format] = value;
  }
  return {
    // Explicit opt-in only; anything other than the literal "true" is off.
    enabled: env.NEXT_PUBLIC_ADS_ENABLED?.trim() === "true",
    unitIds,
  };
}

// The only routes where an ad may ever appear. Everything else — including
// /mental-health, /assistant, /legal, /child-safety, /community (UGC +
// report/block flows), /login, /account, /settings, /delete-account,
// /privacy and /terms — is ad-free.
export const AD_ALLOWED_ROUTES = ["/", "/dashboard", "/jobs", "/housing", "/tools", "/search"] as const;

export function isAdAllowedRoute(pathname: string): boolean {
  const path = pathname.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  return (AD_ALLOWED_ROUTES as readonly string[]).includes(path);
}

export type AdRequest = {
  format: AdFormat;
  pathname: string;
  /** UMP ConsentInformation.canRequestAds() from the native shell. */
  consentGranted: boolean;
  /** Rewarded only: the user explicitly tapped to watch an ad for a reward. */
  userOptedIn?: boolean;
};

export function canShowAd(config: AdsConfig, request: AdRequest): boolean {
  if (!config.enabled) return false;
  if (!config.unitIds[request.format]) return false;
  if (!request.consentGranted) return false;
  if (!isAdAllowedRoute(request.pathname)) return false;
  if (request.format === "rewarded" && !request.userOptedIn) return false;
  return true;
}
