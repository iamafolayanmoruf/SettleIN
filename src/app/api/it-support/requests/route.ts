import { signedInCvUser } from "@/lib/cv/auth";
import {
  itDeviceBrands,
  itDeviceTypes,
  itSupportGroups,
  itSupportMethods,
  itSupportMinDescription,
} from "@/lib/it-support/catalog";
import { createItSupportRequest, listOwnItSupportRequests } from "@/lib/it-support/store";

export const dynamic = "force-dynamic";

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function list(value: unknown, allowed: readonly string[]) {
  if (!Array.isArray(value)) return [] as string[];
  return value.map((item) => text(item, 80)).filter((item) => allowed.includes(item));
}

export async function GET() {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to see your Remote IT Support requests." }, { status: 401 });
  return Response.json({ requests: await listOwnItSupportRequests(user.id) });
}

export async function POST(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Create an account and confirm your email before sending this request." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const deviceType = text(body?.deviceType, 80);
  if (!itDeviceTypes.includes(deviceType as (typeof itDeviceTypes)[number])) return Response.json({ message: "Choose the device you need help with." }, { status: 400 });
  const deviceBrand = text(body?.deviceBrand, 80);
  if (!itDeviceBrands.includes(deviceBrand as (typeof itDeviceBrands)[number])) return Response.json({ message: "Choose the device brand." }, { status: 400 });
  const deviceModel = text(body?.deviceModel, 120);
  const operatingSystem = text(body?.operatingSystem, 80);
  const deviceAge = text(body?.deviceAge, 40);
  if (deviceModel.length < 1 || operatingSystem.length < 1 || deviceAge.length < 1) return Response.json({ message: "Enter the device model, operating system, and device age." }, { status: 400 });
  const performance = itSupportGroups.find((group) => group.id === "performance")?.options ?? [];
  const software = itSupportGroups.find((group) => group.id === "software")?.options ?? [];
  const setup = itSupportGroups.find((group) => group.id === "setup")?.options ?? [];
  const training = itSupportGroups.find((group) => group.id === "training")?.options ?? [];
  const supportTypes = [...list(body?.supportTypes, performance), ...list(body?.supportTypes, setup)];
  const softwareItems = list(body?.softwareItems, software);
  const trainingItems = list(body?.trainingItems, training);
  const softwareOther = text(body?.softwareOther, 200);
  const otherIssue = text(body?.otherIssue, 4000);
  if (supportTypes.length + softwareItems.length + trainingItems.length === 0 && otherIssue.length < 10) {
    return Response.json({ message: "Choose the support you need, or describe the issue." }, { status: 400 });
  }
  if (softwareItems.includes("Other Software (Please Specify)") && softwareOther.length < 2) return Response.json({ message: "Specify the other software." }, { status: 400 });
  const description = text(body?.description, 4000);
  if (description.length < itSupportMinDescription) return Response.json({ message: "Describe exactly how we can help you in at least 100 characters." }, { status: 400 });
  const supportMethod = text(body?.supportMethod, 80);
  if (!itSupportMethods.includes(supportMethod as (typeof itSupportMethods)[number])) return Response.json({ message: "Choose a preferred support method." }, { status: 400 });
  const saved = await createItSupportRequest(user, {
    deviceType,
    deviceBrand,
    deviceModel,
    operatingSystem,
    deviceAge,
    supportTypes,
    softwareItems,
    softwareOther,
    trainingItems,
    otherIssue,
    description,
    supportMethod,
  });
  if (!saved.ok) return Response.json({ message: saved.message }, { status: 500 });
  return Response.json({ id: saved.id, reference: saved.reference });
}
