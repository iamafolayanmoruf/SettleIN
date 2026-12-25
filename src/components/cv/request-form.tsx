"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cvIndustries, emptyJob, emptyQualification, type CvJob, type CvQualification } from "@/lib/cv/catalog";

const field = "min-h-12 w-full min-w-0 rounded-2xl border border-border bg-background px-4 font-normal";
const area = "w-full min-w-0 rounded-2xl border border-border bg-background px-4 py-3 font-normal";

export function CvRequestForm() {
  const router = useRouter();
  const [option, setOption] = useState<"existing_cv" | "new_cv" | "">("");
  const [jobTitle, setJobTitle] = useState("");
  const [industry, setIndustry] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [additionalInformation, setAdditionalInformation] = useState("");
  const [roleDescription, setRoleDescription] = useState("");
  const [personalProfile, setPersonalProfile] = useState("");
  const [jobs, setJobs] = useState<CvJob[]>([emptyJob()]);
  const [education, setEducation] = useState<CvQualification[]>([emptyQualification()]);
  const [skills, setSkills] = useState("");
  const [certifications, setCertifications] = useState("");
  const [languages, setLanguages] = useState("");
  const [memberships, setMemberships] = useState("");
  const [references, setReferences] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function updateJob(index: number, key: keyof CvJob, value: string) {
    setJobs((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item));
  }

  function updateEducation(index: number, key: keyof CvQualification, value: string) {
    setEducation((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData();
    form.set("option", option);
    form.set("jobTitle", jobTitle);
    form.set("industry", industry);
    form.set("jobDescription", jobDescription);
    form.set("additionalInformation", additionalInformation);
    form.set("questionnaire", JSON.stringify({ roleDescription, personalProfile, jobs, education, skills, certifications, languages, memberships, references }));
    if (file) form.set("cv", file);
    const response = await fetch("/api/cv/requests", { method: "POST", body: form });
    const body = (await response.json().catch(() => null)) as { message?: string; payHref?: string } | null;
    setPending(false);
    if (!response.ok || !body?.payHref) {
      setError(body?.message || "The request could not be saved.");
      return;
    }
    router.push(body.payHref);
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="mx-auto grid w-full max-w-3xl min-w-0 gap-6 overflow-x-hidden px-5 py-12 md:px-8">
      <section className="grid gap-3">
        <h2 className="text-xl font-semibold">Choose an Option</h2>
        <label className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 text-sm font-semibold">
          <input type="radio" name="option" checked={option === "existing_cv"} onChange={() => setOption("existing_cv")} />
          I already have a CV
        </label>
        <label className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 text-sm font-semibold">
          <input type="radio" name="option" checked={option === "new_cv"} onChange={() => setOption("new_cv")} />
          I don&apos;t have a CV
        </label>
      </section>

      {option === "existing_cv" ? (
        <section className="grid min-w-0 gap-4 rounded-[1.75rem] border border-border bg-surface p-5 sm:p-6">
          <h2 className="text-xl font-semibold">Upload Your CV</h2>
          <p className="text-sm leading-6 text-muted">Supported formats: PDF, Microsoft Word (.doc/.docx), RTF, TXT. Maximum upload size: 10MB.</p>
          <input type="file" accept=".pdf,.doc,.docx,.rtf,.txt" onChange={(event) => setFile(event.target.files?.[0] ?? null)} required className="w-full max-w-full min-w-0 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-primary file:px-3 file:py-2 file:text-sm file:font-semibold file:text-primary-foreground" />
          <label className="grid gap-1 text-sm font-semibold">Job Title
            <input value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} className={field} placeholder="Care Assistant, Software Developer, Project Manager" required minLength={2} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Industry
            <select value={industry} onChange={(event) => setIndustry(event.target.value)} className={field} required>
              <option value="">Choose an industry</option>
              {cvIndustries.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Job Description (Optional)
            <textarea value={jobDescription} onChange={(event) => setJobDescription(event.target.value)} rows={5} className={area} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Additional Information
            <textarea value={additionalInformation} onChange={(event) => setAdditionalInformation(event.target.value)} rows={4} className={area} placeholder="Tell us anything else you would like us to know." />
          </label>
        </section>
      ) : null}

      {option === "new_cv" ? (
        <section className="grid min-w-0 gap-5 rounded-[1.75rem] border border-border bg-surface p-5 sm:p-6">
          <h2 className="text-xl font-semibold">Career Information</h2>
          <label className="grid gap-1 text-sm font-semibold">What job are you applying for?
            <input value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} className={field} required minLength={2} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Describe the type of role you want.
            <textarea value={roleDescription} onChange={(event) => setRoleDescription(event.target.value)} rows={5} className={area} required minLength={10} placeholder="Duties you expect, industry, experience required, and why you want the role." />
          </label>
          <h2 className="text-xl font-semibold">Personal Profile</h2>
          <label className="grid gap-1 text-sm font-semibold">Tell us about yourself.
            <textarea value={personalProfile} onChange={(event) => setPersonalProfile(event.target.value)} rows={5} className={area} required minLength={10} />
          </label>
          <h2 className="text-xl font-semibold">Employment History</h2>
          {jobs.map((job, index) => (
            <div key={index} className="grid gap-3 rounded-2xl border border-border p-4">
              <input value={job.jobTitle} onChange={(event) => updateJob(index, "jobTitle", event.target.value)} className={field} placeholder="Job Title" required />
              <input value={job.companyName} onChange={(event) => updateJob(index, "companyName", event.target.value)} className={field} placeholder="Company Name" required />
              <input value={job.country} onChange={(event) => updateJob(index, "country", event.target.value)} className={field} placeholder="Country" />
              <div className="grid gap-3 md:grid-cols-2">
                <input type="date" value={job.startDate} onChange={(event) => updateJob(index, "startDate", event.target.value)} className={field} />
                <input type="date" value={job.endDate} onChange={(event) => updateJob(index, "endDate", event.target.value)} className={field} />
              </div>
              <textarea value={job.responsibilities} onChange={(event) => updateJob(index, "responsibilities", event.target.value)} rows={3} className={area} placeholder="Main Responsibilities" />
              <textarea value={job.achievements} onChange={(event) => updateJob(index, "achievements", event.target.value)} rows={3} className={area} placeholder="Key Achievements" />
            </div>
          ))}
          <button type="button" className="text-left text-sm font-semibold text-primary" onClick={() => setJobs((current) => [...current, emptyJob()])}>Add another job</button>
          <h2 className="text-xl font-semibold">Education</h2>
          {education.map((item, index) => (
            <div key={index} className="grid gap-3 rounded-2xl border border-border p-4">
              <input value={item.qualification} onChange={(event) => updateEducation(index, "qualification", event.target.value)} className={field} placeholder="Qualification" required />
              <input value={item.institution} onChange={(event) => updateEducation(index, "institution", event.target.value)} className={field} placeholder="Institution" required />
              <input value={item.country} onChange={(event) => updateEducation(index, "country", event.target.value)} className={field} placeholder="Country" />
              <input value={item.graduationYear} onChange={(event) => updateEducation(index, "graduationYear", event.target.value)} className={field} placeholder="Graduation Year" />
            </div>
          ))}
          <button type="button" className="text-left text-sm font-semibold text-primary" onClick={() => setEducation((current) => [...current, emptyQualification()])}>Add another qualification</button>
          <label className="grid gap-1 text-sm font-semibold">Skills
            <textarea value={skills} onChange={(event) => setSkills(event.target.value)} rows={4} className={area} required placeholder="Customer Service, Microsoft Office, Leadership, Teamwork" />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Certifications (Optional)
            <textarea value={certifications} onChange={(event) => setCertifications(event.target.value)} rows={3} className={area} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Languages (Optional)
            <textarea value={languages} onChange={(event) => setLanguages(event.target.value)} rows={2} className={area} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Professional Memberships (Optional)
            <textarea value={memberships} onChange={(event) => setMemberships(event.target.value)} rows={2} className={area} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">References (Optional)
            <textarea value={references} onChange={(event) => setReferences(event.target.value)} rows={3} className={area} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Additional Information
            <textarea value={additionalInformation} onChange={(event) => setAdditionalInformation(event.target.value)} rows={4} className={area} />
          </label>
        </section>
      ) : null}

      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {option ? <Button type="submit" disabled={pending}>Submit Request</Button> : null}
    </form>
  );
}
