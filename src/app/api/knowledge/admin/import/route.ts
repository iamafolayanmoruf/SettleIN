import { requirePermission } from "@/lib/admin/permissions";
import { PDFParse } from "pdf-parse";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const gate = await requirePermission("articles");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ message: "Choose a PDF, text, or Markdown file." }, { status: 400 });
  if (file.size > 4_000_000) return Response.json({ message: "Use a file under 4 MB." }, { status: 400 });

  const name = file.name.toLowerCase();
  let text = "";
  if (name.endsWith(".txt") || name.endsWith(".md")) {
    text = await file.text();
  } else if (name.endsWith(".pdf")) {
    const parser = new PDFParse({ data: new Uint8Array(await file.arrayBuffer()) });
    try {
      const result = await parser.getText();
      text = result.text;
    } finally {
      await parser.destroy();
    }
  } else {
    return Response.json({ message: "Upload a PDF, text, or Markdown file." }, { status: 400 });
  }

  const cleaned = text.replace(/\s+\n/g, "\n").trim();
  if (cleaned.length < 20) return Response.json({ message: "That file did not contain enough readable text." }, { status: 400 });
  return Response.json({ text: cleaned.slice(0, 6000), title: file.name.replace(/\.(pdf|txt|md)$/i, "") });
}
