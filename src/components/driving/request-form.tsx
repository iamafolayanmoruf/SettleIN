"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { FieldLabel, textFieldClass } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";

const lessons = ["Beginner course", "Refresher", "Automatic", "Manual", "Intensive block"];

export function DrivingLessonForm() {
  const [city, setCity] = useState("");
  const [lesson, setLesson] = useState(lessons[0]);
  const [date, setDate] = useState("");
  const [license, setLicense] = useState("Provisional");
  const [country, setCountry] = useState("");
  const [experience, setExperience] = useState("");
  const [documents, setDocuments] = useState("");
  const [notes, setNotes] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/driving-lessons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city, lesson, date, notes, license, country, experience, documents }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    if (!response.ok) {
      setError(body?.message ?? "We could not save that request.");
      return;
    }
    setCity("");
    setDate("");
    setNotes("");
    setMessage("Request received. It is with the driving lessons desk, and you can read the chat in My bookings.");
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto grid max-w-3xl gap-5 px-5 py-12 md:px-8">
      <div className="grid gap-5 rounded-[1.75rem] border border-border bg-surface p-6 sm:p-8">
        <div>
          <FieldLabel htmlFor="lesson-city">City</FieldLabel>
          <input id="lesson-city" value={city} onChange={(event) => setCity(event.target.value)} className={textFieldClass("idle")} required minLength={2} />
        </div>
        <div>
          <FieldLabel htmlFor="lesson-type">Lesson</FieldLabel>
          <select id="lesson-type" value={lesson} onChange={(event) => setLesson(event.target.value)} className={textFieldClass("idle")}>
            {lessons.map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
        <div>
          <FieldLabel htmlFor="lesson-date">Preferred date</FieldLabel>
          <input id="lesson-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} className={textFieldClass("idle")} />
        </div>
        <div>
          <FieldLabel htmlFor="lesson-license">Licence type</FieldLabel>
          <select id="lesson-license" value={license} onChange={(event) => setLicense(event.target.value)} className={textFieldClass("idle")}>
            {["Provisional", "Full", "International", "None yet"].map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
        <div>
          <FieldLabel htmlFor="lesson-country">Country of your current licence</FieldLabel>
          <input id="lesson-country" value={country} onChange={(event) => setCountry(event.target.value)} className={textFieldClass("idle")} />
        </div>
        <div>
          <FieldLabel htmlFor="lesson-experience">Driving experience</FieldLabel>
          <input id="lesson-experience" value={experience} onChange={(event) => setExperience(event.target.value)} className={textFieldClass("idle")} />
        </div>
        <div>
          <FieldLabel htmlFor="lesson-documents">Documents you can share</FieldLabel>
          <input id="lesson-documents" value={documents} onChange={(event) => setDocuments(event.target.value)} className={textFieldClass("idle")} />
        </div>
        <div>
          <FieldLabel htmlFor="lesson-notes">Anything else</FieldLabel>
          <textarea id="lesson-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} className={`${textFieldClass("idle")} py-3`} />
        </div>
        {error ? <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p> : null}
        {message ? <p className="rounded-2xl bg-primary/10 px-4 py-3 text-sm text-primary">{message}</p> : null}
        <Button type="submit" disabled={pending || city.trim().length < 2}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          Request lessons
        </Button>
      </div>
    </form>
  );
}
