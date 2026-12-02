import type { JobType } from "./options";

export type AgencyOffice = {
  id: string;
  city: string;
  address: string;
  phone: string;
  latitude: number;
  longitude: number;
};

export type Agency = {
  id: string;
  name: string;
  website: string;
  finderUrl: string;
  email: string;
  hours: string;
  summary: string;
  roles: readonly JobType[];
  offices: readonly AgencyOffice[];
};

const officeRoles = [
  "Administrator",
  "Office Assistant",
  "Customer Service",
  "IT",
  "Engineering",
  "Finance",
  "Construction Labourer",
  "Teaching",
  "Skilled Trades",
  "Graduate Jobs",
  "Healthcare Assistant",
  "NHS Roles",
] as const satisfies readonly JobType[];

const broadRoles = [
  "Warehouse Operative",
  "Warehouse Picker/Packer",
  "Cleaner",
  "Factory Operative",
  "Delivery Driver",
  "Driver",
  "Retail Assistant",
  "Hospitality",
  "Kitchen Assistant",
  "Hotel Staff",
  "Administrator",
  "Office Assistant",
  "Customer Service",
  "Security Officer (SIA)",
  "Construction Labourer",
  "Other",
  "Apprenticeships",
] as const satisfies readonly JobType[];

const careRoles = ["Care Assistant", "Support Worker", "Healthcare Assistant", "NHS Roles"] as const satisfies readonly JobType[];

/** Published Hays offices from https://www.hays.co.uk/contact/offices-near-me. Hours follow Hays customer services, Monday to Friday. */
const haysOffices: AgencyOffice[] = [
  { id: "hays-london", city: "London", address: "4th Floor, 107 Cheapside, London EC2V 6DN", phone: "020 3465 0000", latitude: 51.514, longitude: -0.093 },
  { id: "hays-heathrow", city: "London", address: "1st Floor, 1035-1037 D'Albiac House, Cromer Road, Heathrow TW6 1SD", phone: "020 8897 8851", latitude: 51.47, longitude: -0.454 },
  { id: "hays-manchester", city: "Manchester", address: "5th Floor, City Tower, Piccadilly Plaza, Manchester M1 4BT", phone: "0161 236 4949", latitude: 53.481, longitude: -2.237 },
  { id: "hays-birmingham", city: "Birmingham", address: "3rd Floor, One Colmore Square, Birmingham B4 6HQ", phone: "0121 230 1456", latitude: 52.481, longitude: -1.899 },
  { id: "hays-bristol", city: "Bristol", address: "2nd Floor, 3 Temple Quay, Temple Back East, Bristol BS1 6DZ", phone: "0117 929 8911", latitude: 51.449, longitude: -2.584 },
  { id: "hays-leeds", city: "Leeds", address: "Part 6th Floor, Broad Gate, The Headrow, Leeds LS1 8EQ", phone: "0113 200 3735", latitude: 53.8, longitude: -1.549 },
  { id: "hays-edinburgh", city: "Edinburgh", address: "4th Floor, 2 Lochrin Square, 96 Fountainbridge, Edinburgh EH3 9QA", phone: "0131 226 2280", latitude: 55.943, longitude: -3.209 },
  { id: "hays-glasgow", city: "Glasgow", address: "3rd Floor, The Beacon, 176 St Vincent Street, Glasgow G2 5SG", phone: "0141 331 6122", latitude: 55.862, longitude: -4.257 },
  { id: "hays-liverpool", city: "Liverpool", address: "Part 2nd Floor, 5 St Paul's Square, Liverpool L3 9SJ", phone: "0151 242 0740", latitude: 53.409, longitude: -2.992 },
  { id: "hays-cardiff", city: "Cardiff", address: "1st Floor, 5 Callaghan Square, Cardiff CF10 5BT", phone: "029 2022 2500", latitude: 51.476, longitude: -3.175 },
  { id: "hays-sheffield", city: "Sheffield", address: "Floor 2, Fountain Precinct, Balm Green, Sheffield S1 2JA", phone: "0114 273 8775", latitude: 53.381, longitude: -1.47 },
  { id: "hays-leicester", city: "Leicester", address: "1st and 2nd Floor, 2 Colton Square, Leicester LE1 1QH", phone: "0116 251 2288", latitude: 52.634, longitude: -1.132 },
  { id: "hays-cambridge", city: "Cambridge", address: "Office 203, Mantle, 9 Hills Road, Cambridge CB2 1GE", phone: "01223 361 507", latitude: 52.195, longitude: 0.131 },
  { id: "hays-oxford", city: "Oxford", address: "Part 1st floor (north), East Wing, Seacourt Tower, Oxford OX2 0JJ", phone: "01865 727 071", latitude: 51.752, longitude: -1.267 },
  { id: "hays-reading", city: "Reading", address: "Level 5, Block B, Suite 2 Apex, Forbury Road, Reading RG1 1AX", phone: "0118 907 0323", latitude: 51.455, longitude: -0.971 },
  { id: "hays-southampton", city: "Southampton", address: "Ground Floor, Clockwise, Mountbatten House, Grosvenor Square, Southampton SO15 2JU", phone: "023 8202 0110", latitude: 50.91, longitude: -1.404 },
  { id: "hays-sunderland", city: "Sunderland", address: "Suite 208, The Doxford Works, Admiral Way, Sunderland SR3 3XW", phone: "0191 261 3996", latitude: 54.919, longitude: -1.383 },
  { id: "hays-belfast", city: "Belfast", address: "5th Floor, Donegall House, Donegall Square North, Belfast BT1 5GB", phone: "028 9044 6911", latitude: 54.597, longitude: -5.93 },
];

const haysHours = "Monday to Friday, 9:00–17:00. Confirm the local office before you travel.";

export const agencies: readonly Agency[] = [
  {
    id: "hays",
    name: "Hays",
    website: "https://www.hays.co.uk",
    finderUrl: "https://www.hays.co.uk/contact/offices-near-me",
    email: "customerservice@hays.com",
    hours: haysHours,
    summary: "A specialist recruiter for office, finance, technology, engineering, construction, education, and healthcare support roles.",
    roles: officeRoles,
    offices: haysOffices,
  },
  {
    id: "reed",
    name: "Reed",
    website: "https://www.reed.com",
    finderUrl: "https://www.reed.com/offices",
    email: "",
    hours: "Local offices commonly open on weekdays until 17:30. Check the office page on the day you visit.",
    summary: "A national recruitment agency with local offices. Use the office finder for the branch phone number and address.",
    roles: [...broadRoles, ...careRoles, "IT", "Engineering", "Finance", "Teaching", "Graduate Jobs"],
    offices: [],
  },
  {
    id: "adecco",
    name: "Adecco",
    website: "https://www.adecco.com/en-gb",
    finderUrl: "https://www.adecco.com/en-gb",
    email: "",
    hours: "Branch hours are on the local office page.",
    summary: "A national agency for temporary and permanent work, including industrial, office, and specialist roles.",
    roles: broadRoles,
    offices: [],
  },
  {
    id: "pertemps",
    name: "Pertemps",
    website: "https://www.pertemps.co.uk",
    finderUrl: "https://www.pertemps.co.uk",
    email: "",
    hours: "Branch hours are published on the local office page.",
    summary: "A UK agency network used for temporary, contract, and permanent hiring across industrial and office work.",
    roles: broadRoles,
    offices: [],
  },
  {
    id: "blue-arrow",
    name: "Blue Arrow",
    website: "https://www.bluearrow.co.uk",
    finderUrl: "https://www.bluearrow.co.uk",
    email: "",
    hours: "Branch hours are on the Blue Arrow branch page.",
    summary: "An industrial and driving agency. A useful starting point for warehouse, factory, and driving work.",
    roles: ["Warehouse Operative", "Warehouse Picker/Packer", "Factory Operative", "Delivery Driver", "Driver", "Cleaner", "Other"],
    offices: [],
  },
  {
    id: "manpower",
    name: "Manpower",
    website: "https://www.manpowergroup.co.uk",
    finderUrl: "https://www.manpowergroup.co.uk",
    email: "",
    hours: "Use the website to find the local branch before you visit.",
    summary: "A workforce agency covering industrial, contact-centre, and office assignments.",
    roles: ["Warehouse Operative", "Factory Operative", "Customer Service", "Administrator", "Office Assistant", "Other"],
    offices: [],
  },
  {
    id: "randstad",
    name: "Randstad",
    website: "https://www.randstad.co.uk",
    finderUrl: "https://www.randstad.co.uk",
    email: "",
    hours: "Consultant hours are on the contact page.",
    summary: "A specialist recruiter for professional, operational, and healthcare roles.",
    roles: ["IT", "Engineering", "Finance", "Healthcare Assistant", "NHS Roles", "Graduate Jobs", "Administrator"],
    offices: [],
  },
  {
    id: "michael-page",
    name: "Michael Page",
    website: "https://www.michaelpage.co.uk",
    finderUrl: "https://www.michaelpage.co.uk/contact-us",
    email: "",
    hours: "Weekday consultant hours. Book a conversation rather than turning up unannounced.",
    summary: "A professional recruitment firm for qualified and graduate roles in finance, technology, and engineering.",
    roles: ["Finance", "IT", "Engineering", "Graduate Jobs", "Administrator"],
    offices: [],
  },
  {
    id: "newcross",
    name: "Newcross Healthcare",
    website: "https://www.newcrosshealthcare.com",
    finderUrl: "https://www.newcrosshealthcare.com",
    email: "",
    hours: "Recruitment teams publish local hours on the branch page.",
    summary: "A healthcare recruiter for care, support, and healthcare assistant work. They do not replace registration with a UK professional regulator.",
    roles: careRoles,
    offices: [],
  },
];

export function agenciesFor(roles: readonly string[]) {
  const wanted = new Set(roles);
  return agencies.filter((agency) => agency.roles.some((role) => wanted.has(role)));
}
