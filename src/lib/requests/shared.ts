export type ServiceKind = "accommodation" | "pickup" | "job" | "assistance";

export type ServiceRequest = {
  id: string;
  userId: string;
  email: string;
  kind: ServiceKind;
  title: string;
  summary: string;
  status: string;
  adminReply: string;
  repliedAt: string;
  createdAt: string;
};

export function continueHref(kind: ServiceKind) {
  if (kind === "accommodation") return "/accommodation";
  if (kind === "pickup") return "/airport-pickup";
  if (kind === "job") return "/recruitment";
  return "/assistance";
}
