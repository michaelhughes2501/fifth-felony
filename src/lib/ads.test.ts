import { describe, expect, it } from "vitest";
import { canShowAd, isAdAllowedRoute, readAdsConfig } from "@/lib/ads";

// Placeholder-shaped IDs for format tests only — not real AdMob units.
const BANNER = "ca-app-pub-0000000000000000/0000000000";

describe("ads config (empty = disabled)", () => {
  it("is disabled with no env at all", () => {
    const config = readAdsConfig({});
    expect(config.enabled).toBe(false);
    expect(config.unitIds).toEqual({});
    expect(canShowAd(config, { format: "banner", pathname: "/jobs", consentGranted: true })).toBe(false);
  });

  it("stays disabled with a unit ID but no explicit opt-in flag", () => {
    const config = readAdsConfig({ NEXT_PUBLIC_ADMOB_BANNER_UNIT_ID: BANNER });
    expect(config.enabled).toBe(false);
    expect(canShowAd(config, { format: "banner", pathname: "/jobs", consentGranted: true })).toBe(false);
  });

  it("stays disabled with the flag but empty/malformed unit IDs", () => {
    for (const value of ["", "  ", "ca-app-pub-123/456", "ca-app-pub-0000000000000000~0000000000", "banner-1"]) {
      const config = readAdsConfig({ NEXT_PUBLIC_ADS_ENABLED: "true", NEXT_PUBLIC_ADMOB_BANNER_UNIT_ID: value });
      expect(config.unitIds.banner).toBeUndefined();
      expect(canShowAd(config, { format: "banner", pathname: "/jobs", consentGranted: true })).toBe(false);
    }
  });

  it("only the literal 'true' opts in", () => {
    for (const value of ["1", "yes", "TRUE", "on"]) {
      expect(readAdsConfig({ NEXT_PUBLIC_ADS_ENABLED: value }).enabled).toBe(false);
    }
  });
});

describe("ad route policy (never on crisis/support/safety surfaces)", () => {
  const config = readAdsConfig({
    NEXT_PUBLIC_ADS_ENABLED: "true",
    NEXT_PUBLIC_ADMOB_BANNER_UNIT_ID: BANNER,
    NEXT_PUBLIC_ADMOB_INTERSTITIAL_UNIT_ID: BANNER,
    NEXT_PUBLIC_ADMOB_REWARDED_UNIT_ID: BANNER,
    NEXT_PUBLIC_ADMOB_NATIVE_UNIT_ID: BANNER,
  });

  it("allows ads only on allow-listed routes, with consent", () => {
    for (const pathname of ["/", "/dashboard", "/jobs", "/housing", "/tools", "/search"]) {
      expect(isAdAllowedRoute(pathname)).toBe(true);
      expect(canShowAd(config, { format: "banner", pathname, consentGranted: true })).toBe(true);
    }
  });

  it("never allows ads on crisis/support/safety/account/UGC routes", () => {
    for (const pathname of [
      "/mental-health", "/assistant", "/legal", "/child-safety", "/community",
      "/community/some-post-id", "/login", "/account", "/settings",
      "/delete-account", "/privacy", "/terms", "/admin", "/cases", "/unknown-page",
    ]) {
      expect(isAdAllowedRoute(pathname)).toBe(false);
      for (const format of ["banner", "interstitial", "rewarded", "native"] as const) {
        expect(canShowAd(config, { format, pathname, consentGranted: true, userOptedIn: true })).toBe(false);
      }
    }
  });

  it("requires UMP consent before any format", () => {
    for (const format of ["banner", "interstitial", "rewarded", "native"] as const) {
      expect(canShowAd(config, { format, pathname: "/jobs", consentGranted: false, userOptedIn: true })).toBe(false);
    }
  });

  it("rewarded additionally requires explicit user opt-in", () => {
    expect(canShowAd(config, { format: "rewarded", pathname: "/jobs", consentGranted: true })).toBe(false);
    expect(canShowAd(config, { format: "rewarded", pathname: "/jobs", consentGranted: true, userOptedIn: true })).toBe(true);
  });
});
