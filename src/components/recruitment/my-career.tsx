"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadCareerActivity, type CareerActivity } from "@/lib/recruitment/activity";
import { parseJobMatches } from "@/lib/requests/job-matches";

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
        <Link href="/recruitment" className="text-sm font-semibold text-primary">Request for Agency</Link>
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
        {activity.searches.length === 0 ? <p className="text-sm text-muted">Requests you send while signed in are kept here. Our team gets back within 7 days, and it may be sooner.</p> : (
          <ul className="grid gap-3">
            {activity.searches.map((search) => {
              const matches = parseJobMatches(activity.matches?.[search.id]);
              return (
              <li key={search.id} className="rounded-[1.35rem] border border-border bg-surface p-4 text-sm leading-6">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold">{search.area}, {search.city}{search.postcode ? ` · ${search.postcode}` : ""}</p>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${matches.length ? "bg-[#e8f8f1] text-[#14815c]" : "bg-lavender text-primary"}`}>{matches.length ? "Details sent" : "Job request sent"}</span>
                </div>
                <p className="text-muted">{search.jobTypes.join(", ")}</p>
                <p className="text-muted">{search.employmentTypes.join(", ")} · {search.experience} · Right to work: {search.rightToWork}</p>
                {matches.length ? (
                  <ul className="mt-3 grid gap-2">
                    {matches.map((item) => (
                      <li key={item.id} className="rounded-xl bg-card px-3 py-3">
                        <p className="font-semibold">{item.name}</p>
                        <p className="text-muted">{item.kind === "company" ? "Company" : "Agency"}</p>
                        {item.phone ? <p>Phone: {item.phone}</p> : null}
                        {item.website ? <p className="break-all">Website: {item.website}</p> : null}
                        {item.address || item.place ? <p>Address: {item.address || item.place}</p> : null}
                        {item.note ? <p>{item.note}</p> : null}
                        {item.website ? <a className="mt-2 inline-flex font-semibold text-primary" href={/^https?:\/\//i.test(item.website) ? item.website : `https://${item.website}`} target="_blank" rel="noreferrer">Apply here</a> : null}
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-2 text-muted">Our team will get back to you within 7 days, and it may be sooner. The places where you can apply will appear here.</p>}
              </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
