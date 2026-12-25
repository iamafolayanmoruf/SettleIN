"use client";

import { parseReport, parseResources, type SkillsReport } from "@/lib/skills/catalog";

function Block({ title, body }: { title: string; body: string }) {
  if (!body.trim()) return null;
  return (
    <section className="grid gap-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="whitespace-pre-wrap text-sm leading-6">{body}</p>
    </section>
  );
}

export function SkillsReportView({ reference, skill, reportValue, resourcesValue }: { reference: string; skill: string; reportValue: string; resourcesValue: string }) {
  const report = parseReport(reportValue);
  const resources = parseResources(resourcesValue);
  if (!report) return <p className="text-sm text-muted">Your personalised report is not ready yet.</p>;

  function download() {
    const blob = new Blob([document.getElementById("skills-report")?.innerText ?? ""], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${reference || "skills-report"}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap gap-3 print:hidden">
        <button type="button" className="h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={download}>Download report</button>
        <button type="button" className="h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => window.print()}>Print report</button>
      </div>
      <article id="skills-report" className="grid gap-6 rounded-[1.5rem] border border-border bg-surface p-6">
        <header>
          <p className="text-xs font-semibold text-muted">Skills Development Report</p>
          <h1 className="mt-1 text-2xl font-semibold">{skill || "Personalised learning plan"}</h1>
          {reference ? <p className="mt-1 text-sm text-muted">Reference {reference}</p> : null}
        </header>
        <ReportBody report={report} />
        {resources.length ? (
          <section className="grid gap-2">
            <h2 className="text-lg font-semibold">Supporting links</h2>
            <ul className="grid gap-1 text-sm">
              {resources.map((item) => <li key={item.url}><a href={item.url} className="font-semibold text-primary" target="_blank" rel="noreferrer">{item.label}</a></li>)}
            </ul>
          </section>
        ) : null}
      </article>
    </div>
  );
}

function ReportBody({ report }: { report: SkillsReport }) {
  return (
    <>
      <Block title="Career Assessment" body={report.careerAssessment} />
      <Block title="Skill Overview" body={report.skillOverview} />
      <Block title="Step-by-Step Learning Roadmap" body={report.roadmap} />
      <section className="grid gap-2">
        <h2 className="text-lg font-semibold">Recommended Training Providers</h2>
        {report.providers.filter((item) => item.name || item.course).map((item) => (
          <p key={`${item.name}-${item.course}`} className="text-sm leading-6">{[item.name, item.course, item.duration, item.method, item.qualification].filter(Boolean).join(" · ")}</p>
        ))}
      </section>
      <section className="grid gap-2">
        <h2 className="text-lg font-semibold">Estimated Costs</h2>
        <ul className="grid gap-1 text-sm">
          <li>Course Fee: {report.courseFee || "Not given"}</li>
          <li>Examination Fee: {report.examinationFee || "Not given"}</li>
          <li>Certification Fee: {report.certificationFee || "Not given"}</li>
          <li>Registration Fee: {report.registrationFee || "Not given"}</li>
          <li>Study Materials: {report.studyMaterials || "Not given"}</li>
          <li>Equipment or Tools: {report.equipment || "Not given"}</li>
          <li>Total Estimated Cost: {report.totalCost || "Not given"}</li>
        </ul>
        {report.funding ? <p className="text-sm leading-6">{report.funding}</p> : null}
      </section>
      <Block title="Career Opportunities" body={report.opportunities} />
      <section className="grid gap-2">
        <h2 className="text-lg font-semibold">Average UK Salary</h2>
        <p className="text-sm">Entry Level: {report.salaryEntry || "Not given"}</p>
        <p className="text-sm">Mid-Level: {report.salaryMid || "Not given"}</p>
        <p className="text-sm">Senior Level: {report.salarySenior || "Not given"}</p>
      </section>
      <Block title="Employment Outlook" body={report.outlook} />
      <Block title="Professional Advice" body={report.advice} />
      <Block title="SettlingIn Recommendations" body={report.recommendations} />
    </>
  );
}
