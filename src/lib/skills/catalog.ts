export const skillSuggestions = [
  "Cybersecurity",
  "Software Development",
  "Plumbing",
  "Electrician",
  "Care Assistant",
  "Nursing",
  "Data Analysis",
  "Graphic Design",
  "Project Management",
  "Hairdressing",
  "Digital Marketing",
  "Carpentry",
  "Business Management",
  "Beauty Therapy",
  "Photography",
  "Hospitality",
  "English (ESOL)",
] as const;

export const experienceOptions = ["No Experience", "Less than 1 Year", "1–3 Years", "3–5 Years", "5–10 Years", "More than 10 Years"] as const;
export const goalOptions = ["Learn a completely new skill", "Improve my current skills", "Change careers", "Gain a UK-recognised qualification", "Start a business", "Become self-employed", "Not sure yet"] as const;
export const methodOptions = ["Online", "In-person", "Hybrid", "No Preference"] as const;
export const scheduleOptions = ["Full-time", "Part-time", "Evening Classes", "Weekend Classes", "Flexible Learning"] as const;
export const durationOptions = ["Less than 1 Month", "1–3 Months", "3–6 Months", "6–12 Months", "More than 1 Year"] as const;
export const qualificationOptions = ["Certificate", "Diploma", "Degree", "Professional Certification", "Apprenticeship", "No Preference"] as const;

export const skillsStatuses = [
  { value: "submitted", label: "Pending" },
  { value: "in_review", label: "In Review" },
  { value: "recommendation_ready", label: "Recommendation Ready" },
  { value: "completed", label: "Completed" },
] as const;

export type SkillsStatus = (typeof skillsStatuses)[number]["value"];

export type SkillsProvider = {
  name: string;
  course: string;
  duration: string;
  method: string;
  qualification: string;
};

export type SkillsReport = {
  careerAssessment: string;
  skillOverview: string;
  roadmap: string;
  providers: SkillsProvider[];
  courseFee: string;
  examinationFee: string;
  certificationFee: string;
  registrationFee: string;
  studyMaterials: string;
  equipment: string;
  totalCost: string;
  funding: string;
  opportunities: string;
  salaryEntry: string;
  salaryMid: string;
  salarySenior: string;
  outlook: string;
  advice: string;
  recommendations: string;
};

export type SkillsResource = { label: string; url: string };

export const emptyReport: SkillsReport = {
  careerAssessment: "",
  skillOverview: "",
  roadmap: "",
  providers: [{ name: "", course: "", duration: "", method: "", qualification: "" }],
  courseFee: "",
  examinationFee: "",
  certificationFee: "",
  registrationFee: "",
  studyMaterials: "",
  equipment: "",
  totalCost: "",
  funding: "",
  opportunities: "",
  salaryEntry: "",
  salaryMid: "",
  salarySenior: "",
  outlook: "",
  advice: "",
  recommendations: "UK CV Assistant, Job Support, and Help Centre.",
};

export function skillsStatusLabel(status: string) {
  return skillsStatuses.find((item) => item.value === status)?.label ?? (status === "completed" || status === "closed" ? "Completed" : "Pending");
}

export function parseReport(value: string | undefined): SkillsReport | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<SkillsReport>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      ...emptyReport,
      ...parsed,
      providers: Array.isArray(parsed.providers) && parsed.providers.length ? parsed.providers : emptyReport.providers,
    };
  } catch {
    return null;
  }
}

export function parseResources(value: string | undefined): SkillsResource[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as SkillsResource[];
    return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.label === "string" && typeof item.url === "string") : [];
  } catch {
    return [];
  }
}

export function reportReady(report: SkillsReport) {
  return [report.careerAssessment, report.skillOverview, report.roadmap, report.opportunities, report.outlook, report.advice].every((item) => item.trim().length > 1);
}
