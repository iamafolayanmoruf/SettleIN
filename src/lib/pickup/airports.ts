export type Airport = {
  id: string;
  name: string;
  code: string;
  lat: number;
  lng: number;
};

export const pickupAirports: Airport[] = [
  { id: "LHR", name: "Heathrow", code: "LHR", lat: 51.47, lng: -0.4543 },
  { id: "LGW", name: "Gatwick", code: "LGW", lat: 51.1537, lng: -0.1821 },
  { id: "STN", name: "Stansted", code: "STN", lat: 51.886, lng: 0.2389 },
  { id: "LTN", name: "Luton", code: "LTN", lat: 51.8747, lng: -0.3683 },
  { id: "LCY", name: "London City", code: "LCY", lat: 51.5053, lng: 0.0553 },
  { id: "MAN", name: "Manchester", code: "MAN", lat: 53.3537, lng: -2.275 },
  { id: "BHX", name: "Birmingham", code: "BHX", lat: 52.4539, lng: -1.748 },
  { id: "EDI", name: "Edinburgh", code: "EDI", lat: 55.95, lng: -3.3725 },
  { id: "GLA", name: "Glasgow", code: "GLA", lat: 55.8642, lng: -4.4331 },
  { id: "BRS", name: "Bristol", code: "BRS", lat: 51.3827, lng: -2.7191 },
];

export function airportById(id: string) {
  return pickupAirports.find((airport) => airport.id === id) ?? null;
}
