"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { FieldLabel, textFieldClass } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import { currentAccount } from "@/lib/auth/client";

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const times = ["Morning", "Afternoon", "Evening", "Flexible"];
const apps = [
  {
    title: "Official DVSA Theory Test Kit",
    href: "https://apps.apple.com/gb/app/official-dvsa-theory-test-kit/id463295925",
  },
  {
    title: "Driving Theory Test 4 in 1 Kit",
    href: "https://apps.apple.com/gb/app/driving-theory-test-4-in-1-kit/id829581836",
  },
];

type Step = "start" | "theory" | "practical";

export function DrivingLessonAssistant() {
  const [step, setStep] = useState<Step>("start");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [postcode, setPostcode] = useState("");
  const [lessonDays, setLessonDays] = useState<string[]>([]);
  const [lessonTimes, setLessonTimes] = useState<string[]>([]);
  const [transmission, setTransmission] = useState("Manual");
  const [lessonCount, setLessonCount] = useState("");
  const [notes, setNotes] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("step");
    if (requested === "theory" || requested === "practical") setStep(requested);
    void currentAccount().then((account) => {
      if (!account) return;
      setName([account.firstName, account.otherName, account.lastName].filter(Boolean).join(" "));
      setEmail(account.email);
    });
  }, []);

  function toggle(list: string[], value: string, setList: (next: string[]) => void) {
    setList(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/driving-lessons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city, postcode, days: lessonDays, times: lessonTimes, transmission, lessonCount, notes }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string; id?: string } | null;
    setPending(false);
    if (!response.ok) {
      setError(body?.message ?? "We could not save that request.");
      return;
    }
    setCity("");
    setPostcode("");
    setLessonDays([]);
    setLessonTimes([]);
    setLessonCount("");
    setNotes("");
    setMessage(body?.id ? "Request received. The SettlingIN team will match you with instructors near that postcode." : "Request received.");
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-6 px-5 py-12 md:px-8">
      {step === "start" ? (
        <section className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-6 sm:p-8">
          <div>
            <p className="text-xs font-bold tracking-wide text-primary">DRIVING LESSON ASSISTANT</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em]">Choose your next step</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Start with the theory test, or ask SettlingIN to find an affordable driving instructor for practical lessons.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => setStep("theory")} className="rounded-2xl border border-border bg-card p-5 text-left">
              <span className="block text-base font-semibold">Theory Test</span>
              <span className="mt-2 block text-sm leading-6 text-muted">Study, apply for a provisional licence, then book the official DVSA test.</span>
            </button>
            <button type="button" onClick={() => setStep("practical")} className="rounded-2xl border border-border bg-card p-5 text-left">
              <span className="block text-base font-semibold">Practical Driving Training</span>
              <span className="mt-2 block text-sm leading-6 text-muted">Tell us where and when you want lessons. We match you with nearby instructors.</span>
            </button>
          </div>
        </section>
      ) : null}

      {step === "theory" ? (
        <section className="grid gap-6 rounded-[1.75rem] border border-border bg-surface p-6 sm:p-8">
          <div>
            <button type="button" onClick={() => setStep("start")} className="text-xs font-semibold text-primary">← Driving Lesson Assistant</button>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em]">Theory Test</h2>
          </div>
          <div>
            <h3 className="text-lg font-semibold">Learn for Your Theory Test</h3>
            <p className="mt-2 text-sm leading-6 text-muted">Before booking your UK Theory Test, prepare with one of these trusted resources.</p>
            <ul className="mt-4 grid gap-3">
              {apps.map((app) => (
                <li key={app.href}>
                  <a href={app.href} target="_blank" rel="noreferrer" className="block rounded-2xl border border-border bg-card px-4 py-3 text-sm font-semibold text-primary">{app.title}</a>
                </li>
              ))}
            </ul>
            <ul className="mt-4 grid gap-1 text-sm leading-6 text-muted">
              <li>Official DVSA theory questions</li>
              <li>Hazard perception practice</li>
              <li>Mock exams</li>
              <li>Highway Code learning materials</li>
              <li>Progress tracking</li>
              <li>Revision tools to improve confidence before the exam</li>
            </ul>
          </div>
          <div className="rounded-2xl bg-primary/10 px-4 py-4">
            <p className="text-sm font-semibold">Important: You must apply for your UK Provisional Driving Licence before you can book your Theory Test.</p>
            <a href="https://www.gov.uk/apply-first-provisional-driving-licence" target="_blank" rel="noreferrer" className="mt-3 inline-flex text-sm font-semibold text-primary">Apply for a provisional licence</a>
          </div>
          <div>
            <h3 className="text-lg font-semibold">Book Your Theory Test</h3>
            <p className="mt-2 text-sm leading-6 text-muted">Once you have prepared and feel confident, book the official DVSA Theory Test.</p>
            <a href="https://www.gov.uk/book-theory-test" target="_blank" rel="noreferrer" className="mt-3 inline-flex h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Book the theory test</a>
          </div>
          <button type="button" onClick={() => setStep("practical")} className="justify-self-start text-sm font-semibold text-primary">I have passed, or I am ready for practical lessons →</button>
        </section>
      ) : null}

      {step === "practical" ? (
        <form onSubmit={onSubmit} className="grid gap-5 rounded-[1.75rem] border border-border bg-surface p-6 sm:p-8">
          <div>
            <button type="button" onClick={() => setStep("start")} className="text-xs font-semibold text-primary">← Driving Lesson Assistant</button>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em]">Find a Driving Instructor</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Send a practical lesson request. SettlingIN looks for qualified DVSA-approved instructors near you, with competitive hourly rates and times that fit your week.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="lesson-name">Name</FieldLabel>
              <input id="lesson-name" value={name} readOnly className={textFieldClass("idle")} />
            </div>
            <div>
              <FieldLabel htmlFor="lesson-email">Email</FieldLabel>
              <input id="lesson-email" value={email} readOnly className={textFieldClass("idle")} />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="lesson-city">City</FieldLabel>
            <input id="lesson-city" value={city} onChange={(event) => setCity(event.target.value)} className={textFieldClass("idle")} required minLength={2} placeholder="Where you want the instructor" />
          </div>
          <div>
            <FieldLabel htmlFor="lesson-postcode">Preferred postcode</FieldLabel>
            <input id="lesson-postcode" value={postcode} onChange={(event) => setPostcode(event.target.value.toUpperCase())} className={textFieldClass("idle")} required placeholder="SW1A 1AA" />
          </div>
          <fieldset>
            <legend className="text-sm font-semibold">Preferred lesson days</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {days.map((day) => (
                <button key={day} type="button" aria-pressed={lessonDays.includes(day)} onClick={() => toggle(lessonDays, day, setLessonDays)} className={`h-9 rounded-full px-3 text-xs font-semibold ${lessonDays.includes(day) ? "bg-primary text-primary-foreground" : "border border-border"}`}>{day}</button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold">Preferred lesson times</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {times.map((time) => (
                <button key={time} type="button" aria-pressed={lessonTimes.includes(time)} onClick={() => toggle(lessonTimes, time, setLessonTimes)} className={`h-9 rounded-full px-3 text-xs font-semibold ${lessonTimes.includes(time) ? "bg-primary text-primary-foreground" : "border border-border"}`}>{time}</button>
              ))}
            </div>
          </fieldset>
          <div>
            <FieldLabel htmlFor="lesson-transmission">Transmission</FieldLabel>
            <select id="lesson-transmission" value={transmission} onChange={(event) => setTransmission(event.target.value)} className={textFieldClass("idle")}>
              <option>Manual</option>
              <option>Automatic</option>
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="lesson-count">Number of lessons (optional)</FieldLabel>
            <input id="lesson-count" inputMode="numeric" value={lessonCount} onChange={(event) => setLessonCount(event.target.value.replace(/[^\d]/g, "").slice(0, 3))} className={textFieldClass("idle")} />
          </div>
          <div>
            <FieldLabel htmlFor="lesson-notes">Additional notes (optional)</FieldLabel>
            <textarea id="lesson-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} className={`${textFieldClass("idle")} py-3`} />
          </div>
          {error ? <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p> : null}
          {message ? (
            <p className="rounded-2xl bg-primary/10 px-4 py-3 text-sm text-primary">
              {message} <Link href="/dashboard/bookings?category=driving" className="font-semibold underline">Open My Requests</Link>
            </p>
          ) : null}
          {!name || !email ? <p className="text-sm text-muted"><Link href="/login?next=%2Fdriving-lessons%3Fstep%3Dpractical" className="font-semibold text-primary">Sign in</Link> so your name and email can be added to this request.</p> : null}
          <Button type="submit" disabled={pending || !name || !email || city.trim().length < 2 || postcode.trim().length < 5 || lessonDays.length === 0 || lessonTimes.length === 0}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Submit request
          </Button>
        </form>
      ) : null}
    </div>
  );
}
