// Helpers for the Settings page (src/app/settings/page.tsx): turn the profile
// from GET /api/profile into form values, and send back only the fields that
// changed, trimmed and within the limits PUT /api/profile accepts.

export type ProfileForm = { full_name: string; city: string; goals: string; bio: string };

/** Same limits as the PUT /api/profile schema. */
export const PROFILE_FIELD_LIMITS: Record<keyof ProfileForm, number> = {
  full_name: 200,
  city: 100,
  goals: 1000,
  bio: 1000,
};

const KEYS = Object.keys(PROFILE_FIELD_LIMITS) as (keyof ProfileForm)[];

export function profileFormFromApi(profile: Partial<Record<keyof ProfileForm, string | null>> | null | undefined): ProfileForm {
  const form = {} as ProfileForm;
  for (const k of KEYS) form[k] = typeof profile?.[k] === "string" ? (profile[k] as string) : "";
  return form;
}

/** The changed fields only, trimmed and cut to the limits. Empty object when nothing changed. */
export function profileUpdateFromForm(form: ProfileForm, saved: ProfileForm): Partial<ProfileForm> {
  const update: Partial<ProfileForm> = {};
  for (const k of KEYS) {
    const next = form[k].trim().slice(0, PROFILE_FIELD_LIMITS[k]);
    if (next !== saved[k].trim()) update[k] = next;
  }
  return update;
}
