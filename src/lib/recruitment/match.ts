import { agencies, type Agency, type AgencyOffice } from "./agencies";
import type { RecruitmentSearchInput } from "./schema";

export type AgencyMatch = {
  agency: Agency;
  office: AgencyOffice | null;
  distanceKm: number | null;
};

function km(aLat: number, aLon: number, bLat: number, bLon: number) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function matchAgencies(input: RecruitmentSearchInput, origin: { latitude: number; longitude: number } | null): AgencyMatch[] {
  if (input.rightToWork !== "Yes") return [];
  const wanted = new Set(input.jobTypes);
  const matches: AgencyMatch[] = [];
  for (const agency of agencies) {
    if (!agency.roles.some((role) => wanted.has(role))) continue;
    const sameCity = agency.offices.filter((office) => office.city.toLowerCase() === input.city.trim().toLowerCase());
    const pool = sameCity.length ? sameCity : agency.offices;
    let office: AgencyOffice | null = null;
    let distanceKm: number | null = null;
    if (pool.length && origin) {
      const ranked = pool
        .map((item) => ({ item, distance: km(origin.latitude, origin.longitude, item.latitude, item.longitude) }))
        .sort((a, b) => a.distance - b.distance);
      const nearest = ranked[0];
      if (nearest && (sameCity.length || nearest.distance <= 90)) {
        office = nearest.item;
        distanceKm = Math.round(nearest.distance);
      }
    } else if (sameCity[0]) {
      office = sameCity[0];
    }
    if (!office && agency.offices.length && !sameCity.length) continue;
    matches.push({ agency, office, distanceKm });
  }
  return matches
    .sort((a, b) => {
      if (a.distanceKm === null) return 1;
      if (b.distanceKm === null) return -1;
      return a.distanceKm - b.distanceKm;
    })
    .slice(0, 6);
}
