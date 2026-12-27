export type Airport = {
  id: string;
  name: string;
  code: string;
  lat: number;
  lng: number;
};

export const pickupAirports: Airport[] = [
  { id: "LHR", name: "Heathrow Airport", code: "LHR", lat: 51.47, lng: -0.4543 },
  { id: "LGW", name: "Gatwick Airport", code: "LGW", lat: 51.1537, lng: -0.1821 },
  { id: "STN", name: "Stansted Airport", code: "STN", lat: 51.886, lng: 0.2389 },
  { id: "LTN", name: "Luton Airport", code: "LTN", lat: 51.8747, lng: -0.3683 },
  { id: "LCY", name: "London City Airport", code: "LCY", lat: 51.5053, lng: 0.0553 },
  { id: "SEN", name: "London Southend Airport", code: "SEN", lat: 51.5714, lng: 0.6956 },
  { id: "MAN", name: "Manchester Airport", code: "MAN", lat: 53.3537, lng: -2.275 },
  { id: "BHX", name: "Birmingham Airport", code: "BHX", lat: 52.4539, lng: -1.748 },
  { id: "BRS", name: "Bristol Airport", code: "BRS", lat: 51.3827, lng: -2.7191 },
  { id: "LPL", name: "Liverpool John Lennon Airport", code: "LPL", lat: 53.3336, lng: -2.8497 },
  { id: "LBA", name: "Leeds Bradford Airport", code: "LBA", lat: 53.8659, lng: -1.6606 },
  { id: "EMA", name: "East Midlands Airport", code: "EMA", lat: 52.8311, lng: -1.3281 },
  { id: "NCL", name: "Newcastle Airport", code: "NCL", lat: 55.0375, lng: -1.6917 },
  { id: "EDI", name: "Edinburgh Airport", code: "EDI", lat: 55.95, lng: -3.3725 },
  { id: "GLA", name: "Glasgow Airport", code: "GLA", lat: 55.8642, lng: -4.4331 },
  { id: "PIK", name: "Glasgow Prestwick Airport", code: "PIK", lat: 55.5094, lng: -4.5867 },
  { id: "ABZ", name: "Aberdeen Airport", code: "ABZ", lat: 57.2019, lng: -2.1978 },
  { id: "BFS", name: "Belfast International Airport", code: "BFS", lat: 54.6575, lng: -6.2158 },
  { id: "BHD", name: "George Best Belfast City Airport", code: "BHD", lat: 54.6181, lng: -5.8725 },
  { id: "SOU", name: "Southampton Airport", code: "SOU", lat: 50.9503, lng: -1.3568 },
  { id: "CWL", name: "Cardiff Airport", code: "CWL", lat: 51.3967, lng: -3.3433 },
  { id: "EXT", name: "Exeter Airport", code: "EXT", lat: 50.7344, lng: -3.4139 },
  { id: "BOH", name: "Bournemouth Airport", code: "BOH", lat: 50.78, lng: -1.8425 },
  { id: "NWI", name: "Norwich Airport", code: "NWI", lat: 52.6758, lng: 1.2828 },
  { id: "INV", name: "Inverness Airport", code: "INV", lat: 57.5425, lng: -4.0475 },
];

export function airportById(id: string) {
  return pickupAirports.find((airport) => airport.id === id) ?? null;
}
