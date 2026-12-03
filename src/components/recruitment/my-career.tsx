"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { careerResources } from "@/lib/recruitment/guidance";
import { loadCareerActivity, type CareerActivity } from "@/lib/recruitment/activity";

export function MyCareer({ email }: { email: string }) {
  const [activity, setActivity] = useState<CareerActivity>({ searches: [], saved: [] });

  useEffect(() => {
    void loadCareerActivity(email).then(setActivity);
  }, [email]);

  return (
    <div className="grid gap-8">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">My Career</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">SettlingIN does not employ you. This page keeps the agencies you saved and the kinds of work you asked about.</p>
      </header>
      <section className="grid gap-3">
        <h2 className="text-xl font-semibold">Preferred job types</h2>
        {activity.searches[0]?.jobTypes.length ? (
          <ul className="flex flex-wrap gap-2">
            {activity.searches[0].jobTypes.map((job) => <li key={job} className="rounded-full bg-lavender px-4 py-2 text-sm font-semibold text-primary">{job}</li>)}
          </ul>
        ) : <p className="text-sm text-muted">Your latest search will list the work you are looking for.</p>}
        <Link href="/recruitment" className="text-sm font-semibold text-primary">Find Recruitment Agency</Link>
      </section>
      <section className="grid gap-3">
        <h2 className="text-xl font-semibold">Saved recruitment agencies</h2>
        {activity.saved.length === 0 ? <p className="text-sm text-muted">Save an agency from the search results and it will appear here.</p> : (
          <ul className="grid gap-3">
            {activity.saved.map((agency) => (
              <li key={agency.id} className="rounded-[1.35rem] border border-border bg-surface p-4">
                <p className="font-semibold">{agency.name}</p>
                <p className="mt-1 text-sm text-muted">{agency.detail}</p>
                <a className="mt-2 inline-flex text-sm font-semibold text-primary" href={agency.website} target="_blank" rel="noreferrer">Visit website</a>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="grid gap-3">
        <h2 className="text-xl font-semibold">Submitted requests</h2>
        {activity.searches.length === 0 ? <p className="text-sm text-muted">Requests you send while signed in are kept here. We reply within 24 hours.</p> : (
          <ul className="grid gap-3">
            {activity.searches.map((search) => (
              <li key={search.id} className="rounded-[1.35rem] border border-border bg-surface p-4 text-sm leading-6">
                <p className="font-semibold">{search.area}, {search.city}{search.postcode ? ` · ${search.postcode}` : ""}</p>
                <p className="text-muted">{search.jobTypes.join(", ")}</p>
                <p className="text-muted">{search.employmentTypes.join(", ")} · {search.experience} · Right to work: {search.rightToWork}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="grid gap-3">
        <h2 className="text-xl font-semibold">Career resources</h2>
        <ul className="grid gap-2">
          {careerResources.map((item) => (
            <li key={item.href}><a className="text-sm font-semibold text-primary" href={item.href} target="_blank" rel="noreferrer">{item.title}</a></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
