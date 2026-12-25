import { cvIndustries, emptyJob, emptyQualification, type CvQuestionnaire } from "@/lib/cv/catalog";
import { signedInCvUser } from "@/lib/cv/auth";
import { createCvRequest, listOwnCvRequests, saveCvFile } from "@/lib/cv/store";

export const dynamic = "force-dynamic";

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function questionnaireOf(value: unknown): CvQuestionnaire {
  const input = value && typeof value === "object" ? value as Partial<CvQuestionnaire> : {};
  const jobs = Array.isArray(input.jobs) ? input.jobs.slice(0, 12).map((item) => ({
    jobTitle: text(item?.jobTitle, 120),
    companyName: text(item?.companyName, 120),
    country: text(item?.country, 80),
    startDate: text(item?.startDate, 20),
    endDate: text(item?.endDate, 20),
    responsibilities: text(item?.responsibilities, 2000),
    achievements: text(item?.achievements, 2000),
  })) : [emptyJob()];
  const education = Array.isArray(input.education) ? input.education.slice(0, 12).map((item) => ({
    qualification: text(item?.qualification, 160),
    institution: text(item?.institution, 160),
    country: text(item?.country, 80),
    graduationYear: text(item?.graduationYear, 8),
  })) : [emptyQualification()];
  return {
    roleDescription: text(input.roleDescription, 3000),
    personalProfile: text(input.personalProfile, 3000),
    jobs,
    education,
    skills: text(input.skills, 2000),
    certifications: text(input.certifications, 1500),
    languages: text(input.languages, 800),
    memberships: text(input.memberships, 800),
    references: text(input.references, 1500),
  };
}

export async function GET() {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to see your CV requests." }, { status: 401 });
  return Response.json({ requests: await listOwnCvRequests(user.id) });
}

export async function POST(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Create an account and confirm your email before sending this request." }, { status: 401 });
  const form = await request.formData();
  const option = form.get("option") === "new_cv" ? "new_cv" : form.get("option") === "existing_cv" ? "existing_cv" : "";
  if (!option) return Response.json({ message: "Choose whether you already have a CV." }, { status: 400 });
  const jobTitle = text(form.get("jobTitle"), 120);
  const industry = text(form.get("industry"), 80);
  const jobDescription = text(form.get("jobDescription"), 4000);
  const additionalInformation = text(form.get("additionalInformation"), 3000);
  let questionnaire: CvQuestionnaire = questionnaireOf(null);
  try {
    questionnaire = questionnaireOf(JSON.parse(String(form.get("questionnaire") || "{}")));
  } catch {
    return Response.json({ message: "The CV details could not be read." }, { status: 400 });
  }
  if (jobTitle.length < 2) return Response.json({ message: "Enter the job title." }, { status: 400 });
  if (option === "existing_cv" && !cvIndustries.includes(industry as (typeof cvIndustries)[number])) return Response.json({ message: "Choose an industry." }, { status: 400 });
  if (option === "new_cv") {
    if (questionnaire.roleDescription.length < 10) return Response.json({ message: "Describe the type of role you want." }, { status: 400 });
    if (questionnaire.personalProfile.length < 10) return Response.json({ message: "Tell us about yourself." }, { status: 400 });
    if (!questionnaire.jobs.some((item) => item.jobTitle && item.companyName)) return Response.json({ message: "Add at least one job with a title and company." }, { status: 400 });
    if (!questionnaire.education.some((item) => item.qualification && item.institution)) return Response.json({ message: "Add at least one qualification." }, { status: 400 });
    if (questionnaire.skills.length < 2) return Response.json({ message: "Enter your skills." }, { status: 400 });
  }
  const file = form.get("cv");
  if (option === "existing_cv" && !(file instanceof File && file.size > 0)) return Response.json({ message: "Upload your CV." }, { status: 400 });
  const saved = await createCvRequest(user, { option, jobTitle, industry, jobDescription, additionalInformation, questionnaire });
  if (!saved.ok) return Response.json({ message: saved.message }, { status: 500 });
  if (option === "existing_cv" && file instanceof File) {
    const uploaded = await saveCvFile({ requestId: saved.id, userId: user.id, kind: "source", file, uploadedBy: user.email });
    if (!uploaded.ok) return Response.json({ message: uploaded.message }, { status: 400 });
  }
  return Response.json({ id: saved.id, reference: saved.reference, payHref: `/uk-cv-assistant/pay/${saved.id}` });
}
