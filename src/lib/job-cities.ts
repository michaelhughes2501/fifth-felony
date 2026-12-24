export interface JobCity {
  name: string;
  state: string;
  lat: number;
  lon: number;
}

export const JOB_CITIES: JobCity[] = [
  { name: "Denver", state: "CO", lat: 39.7392, lon: -104.9903 },
  { name: "Aurora", state: "CO", lat: 39.7294, lon: -104.8319 },
  { name: "Colorado Springs", state: "CO", lat: 38.8339, lon: -104.8214 },
  { name: "Fort Collins", state: "CO", lat: 40.5853, lon: -105.0844 },
  { name: "Boulder", state: "CO", lat: 40.015, lon: -105.2705 },
  { name: "Pueblo", state: "CO", lat: 38.2719, lon: -104.6056 },
  { name: "Dallas", state: "TX", lat: 32.7767, lon: -96.797 },
  { name: "Phoenix", state: "AZ", lat: 33.4484, lon: -112.074 },
  { name: "Kansas City", state: "MO", lat: 39.0997, lon: -94.5786 },
  { name: "Chicago", state: "IL", lat: 41.8781, lon: -87.6298 },
];

export const DEFAULT_JOB_CITY = JOB_CITIES[0];

export function findJobCity(name: string | null | undefined): JobCity {
  if (!name) return DEFAULT_JOB_CITY;
  const wanted = name.trim().toLowerCase();
  return (
    JOB_CITIES.find(
      (city) =>
        city.name.toLowerCase() === wanted ||
        `${city.name}, ${city.state}`.toLowerCase() === wanted,
    ) ?? DEFAULT_JOB_CITY
  );
}

export function nearestJobCity(lat: number, lon: number): JobCity {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return DEFAULT_JOB_CITY;
  let best = DEFAULT_JOB_CITY;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const city of JOB_CITIES) {
    const distance = (city.lat - lat) ** 2 + (city.lon - lon) ** 2;
    if (distance < bestDistance) {
      best = city;
      bestDistance = distance;
    }
  }
  return best;
}

export function jobCityMapEmbedUrl(city: JobCity): string {
  const delta = 0.18;
  const bbox = [city.lon - delta, city.lat - delta, city.lon + delta, city.lat + delta]
    .map((value) => value.toFixed(4))
    .join(",");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${city.lat}%2C${city.lon}`;
}

export function jobCityMapViewUrl(city: JobCity): string {
  return `https://www.openstreetmap.org/?mlat=${city.lat}&mlon=${city.lon}#map=11/${city.lat}/${city.lon}`;
}
