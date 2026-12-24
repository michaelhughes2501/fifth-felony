import { describe, expect, it } from "vitest";
import {
  DEFAULT_JOB_CITY,
  JOB_CITIES,
  findJobCity,
  jobCityMapEmbedUrl,
  nearestJobCity,
} from "./job-cities";

describe("job cities", () => {
  it("defaults to Denver with ten cities", () => {
    expect(JOB_CITIES).toHaveLength(10);
    expect(DEFAULT_JOB_CITY.name).toBe("Denver");
  });

  it("finds a city by name and falls back to Denver", () => {
    expect(findJobCity("dallas").name).toBe("Dallas");
    expect(findJobCity("Nowhere").name).toBe("Denver");
    expect(findJobCity(null).name).toBe("Denver");
  });

  it("finds the nearest city and falls back on bad coordinates", () => {
    expect(nearestJobCity(39.75, -104.99).name).toBe("Denver");
    expect(nearestJobCity(Number.NaN, 0).name).toBe("Denver");
  });

  it("builds a keyless OpenStreetMap embed URL", () => {
    const url = jobCityMapEmbedUrl(DEFAULT_JOB_CITY);
    expect(url).toContain("https://www.openstreetmap.org/export/embed.html");
    expect(url).toContain("marker=39.7392%2C-104.9903");
  });
});
