import type { Metadata } from "next";
import { DocumentRequestForm } from "@/components/documents/request-form";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Document Translation & Document Explanation",
  description: "Upload a document for professional translation or a clear explanation. £9.99 per request.",
  path: "/document-translation",
});

export default function DocumentTranslationPage() {
  return (
    <>
      <header className="border-b border-border bg-background px-5 pt-16 pb-14 text-center md:px-8 md:pt-24">
        <div className="mx-auto max-w-3xl">
          <p className="text-sm font-semibold text-primary">Document Translation & Explanation</p>
          <h1 className="mt-4 text-4xl font-extrabold tracking-[-0.045em] text-balance md:text-5xl">Professional Document Translation & Explanation</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-muted">Need help understanding an important document or translating it into another language?</p>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-muted">Upload your document and our team will carefully review it, provide an accurate translation where requested, or explain its contents in simple, easy-to-understand language.</p>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-muted">Your documents are handled securely and treated as confidential. The service fee is £9.99 per request.</p>
        </div>
      </header>
      <DocumentRequestForm />
    </>
  );
}
