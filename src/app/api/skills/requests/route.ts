import { countries } from "@/content/onboarding";
import { durationOptions, experienceOptions, goalOptions, methodOptions, qualificationOptions, scheduleOptions } from "@/lib/skills/catalog";
import { createSkillsRequest, listOwnSkillsRequests } from "@/lib/skills/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function signedInUser() {
  const supabase = await createSupabaseServer();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user?.email || !user.email_confirmed_at) return null;
  const profile = await supabase.from("profiles").select("first_name, last_name").eq("id", user.id).maybeSingle();
  const name = [profile.data?.first_name, profile.data?.last_name].filter(Boolean).join(" ") || user.email;
  return { id: user.id, email: user.email, name };
}

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function oneOf(value: unknown, options: readonly string[]) {
  const next = text(value, 80);
  return options.includes(next) ? next : "";
}

export async function GET() {
  const user = await signedInUser();
  if (!user) return Response.json({ message: "Sign in to see your Skills Development requests." }, { status: 401 });
  const requests = await listOwnSkillsRequests(user.id);
  return Response.json({ requests });
}

export async function POST(request: Request) {
  const user = await signedInUser();
  if (!user) return Response.json({ message: "Create an account and confirm your email before sending this request." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const profession = text(body?.profession, 120);
  const experienceCountry = text(body?.experienceCountry, 80);
  const experienceYears = oneOf(body?.experienceYears, experienceOptions);
  const goal = oneOf(body?.goal, goalOptions);
  const skill = text(body?.skill, 120);
  const method = oneOf(body?.method, methodOptions);
  const schedule = oneOf(body?.schedule, scheduleOptions);
  const duration = oneOf(body?.duration, durationOptions);
  const qualification = oneOf(body?.qualification, qualificationOptions);
  if (profession.length < 2) return Response.json({ message: "Enter your current profession." }, { status: 400 });
  if (!countries.some((country) => country.name === experienceCountry)) return Response.json({ message: "Choose the country where you gained your experience." }, { status: 400 });
  if (!experienceYears) return Response.json({ message: "Choose how many years of experience you have." }, { status: 400 });
  if (!goal) return Response.json({ message: "Choose what you are looking to do." }, { status: 400 });
  if (skill.length < 2) return Response.json({ message: "Enter the skill you would like to learn." }, { status: 400 });
  if (!method || !schedule || !duration || !qualification) return Response.json({ message: "Choose your learning preferences." }, { status: 400 });
  const saved = await createSkillsRequest(user, { profession, experienceCountry, experienceYears, goal, skill, method, schedule, duration, qualification });
  if (!saved.ok) return Response.json({ message: saved.message }, { status: 500 });
  return Response.json({
    reference: saved.reference,
    message: "Thank you! Your Skills Development Request has been submitted successfully. Our team will carefully review your information and prepare a personalised learning plan. You will receive a notification once your report is ready.",
  });
}
