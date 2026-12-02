export const jobTypes = [
  "Warehouse Operative",
  "Warehouse Picker/Packer",
  "Care Assistant",
  "Support Worker",
  "Healthcare Assistant",
  "Cleaner",
  "Kitchen Assistant",
  "Hotel Staff",
  "Retail Assistant",
  "Factory Operative",
  "Delivery Driver",
  "Security Officer (SIA)",
  "Construction Labourer",
  "Administrator",
  "Office Assistant",
  "Customer Service",
  "Driver",
  "IT",
  "Engineering",
  "Finance",
  "Hospitality",
  "NHS Roles",
  "Teaching",
  "Skilled Trades",
  "Graduate Jobs",
  "Apprenticeships",
  "Other",
] as const;

export const employmentTypes = ["Full Time", "Part Time", "Temporary", "Permanent", "Weekend", "Night Shift", "Flexible"] as const;

export const experienceLevels = ["No Experience", "Entry Level", "Experienced", "Professional"] as const;

export const rightToWorkOptions = ["Yes", "No", "I'm Not Sure"] as const;

export type JobType = (typeof jobTypes)[number];
export type EmploymentType = (typeof employmentTypes)[number];
export type ExperienceLevel = (typeof experienceLevels)[number];
export type RightToWork = (typeof rightToWorkOptions)[number];
