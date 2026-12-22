import { describe, expect, it } from "vitest";
import { PROFILE_FIELD_LIMITS, profileFormFromApi, profileUpdateFromForm } from "./profile-settings";

describe("profile settings helpers", () => {
  it("fills missing or null fields with empty strings", () => {
    expect(profileFormFromApi(null)).toEqual({ full_name: "", city: "", goals: "", bio: "" });
    expect(profileFormFromApi({ full_name: "Ana", city: null })).toEqual({ full_name: "Ana", city: "", goals: "", bio: "" });
  });

  it("sends only changed fields, trimmed", () => {
    const saved = profileFormFromApi({ full_name: "Ana", city: "Denver", goals: "", bio: "" });
    expect(profileUpdateFromForm(saved, saved)).toEqual({});
    expect(profileUpdateFromForm({ ...saved, city: "  Aurora ", full_name: "Ana " }, saved)).toEqual({ city: "Aurora" });
  });

  it("cuts fields to the API limits", () => {
    const saved = profileFormFromApi(null);
    const long = "x".repeat(PROFILE_FIELD_LIMITS.city + 50);
    expect(profileUpdateFromForm({ ...saved, city: long }, saved).city).toHaveLength(PROFILE_FIELD_LIMITS.city);
  });
});
