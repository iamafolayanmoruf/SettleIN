import { articles, faqs, services } from "@/content/site";
import type { Block } from "@/content/site";
import type { KnowledgeChunk } from "./types";

const disclaimer = "This is general guidance, not legal, immigration, tax, financial, or medical advice.";

function articleText(blocks: Block[]) {
  return blocks
    .map((block) => (block.type === "ul" ? block.items.join(" ") : block.text))
    .join(" ")
    .slice(0, 900);
}

const official: Record<string, { label: string; href: string }> = {
  Arrival: { label: "GOV.UK moving to the UK", href: "https://www.gov.uk/browse/visas-immigration" },
  Money: { label: "GOV.UK bank accounts", href: "https://www.gov.uk/bank-accounts" },
  Work: { label: "Apply for a National Insurance number", href: "https://www.gov.uk/apply-national-insurance-number" },
  Housing: { label: "GOV.UK private renting", href: "https://www.gov.uk/private-renting" },
  Healthcare: { label: "NHS: how to register with a GP", href: "https://www.nhs.uk/nhs-services/gps/how-to-register-with-a-gp-surgery/" },
  Students: { label: "Student visa", href: "https://www.gov.uk/student-visa" },
};

const extras: KnowledgeChunk[] = [
  {
    id: "arrival-order",
    title: "What to do after landing",
    topics: ["arrival", "relocating", "airport", "first week", "sim"],
    text: "After you land, keep the first days small. Confirm you reached the address you booked, get a UK SIM so banks and employers can reach you, and eat. A named airport pickup is booked in SettlingIN before you fly, with the terminal written down. Do not cancel a booking to pay a stranger in the arrivals hall. In the first fortnight, a bank application, GP registration, and a travel setup you understand come before trying to finish every form in one afternoon. National Insurance is free through the official route and is not permission to work.",
    source: { label: "GOV.UK moving to the UK", href: "https://www.gov.uk/browse/visas-immigration" },
    action: { label: "Airport pickup", href: "/airport-pickup" },
  },
  {
    id: "cost-of-living",
    title: "Cost of living",
    topics: ["cost", "budget", "living", "rent", "money"],
    text: "UK living costs vary sharply by city. London rent is usually the highest. Price three things before you commit to a budget: the rent you can actually view, a weekly shop, and the bus or train fare to work or campus. I will not invent a monthly total for you. Student halls sometimes include bills. A private tenancy often does not. Compare the offer in front of you with the tenancy, not with a forum average.",
    source: { label: "GOV.UK private renting", href: "https://www.gov.uk/private-renting" },
    action: { label: "Find accommodation", href: "/accommodation" },
  },
  {
    id: "family",
    title: "Moving with family",
    topics: ["family", "school", "children", "relocation"],
    text: "A family move adds school places, a GP for each person, and a home with enough space for the tenancy you can evidence. School admissions are run by the local council, and places are not guaranteed near the first address you like. Children can often register with a GP at the same time as you. Immigration questions about dependants are about your own visa, so use GOV.UK or a regulated adviser rather than a general chat.",
    source: { label: "Find your local council", href: "https://www.gov.uk/find-local-council" },
    action: { label: "Find accommodation", href: "/accommodation" },
  },
  {
    id: "jobs",
    title: "Finding work and recruitment agencies",
    topics: ["job", "jobs", "work", "career", "recruitment", "agency", "salary", "cv", "interview"],
    text: "SettlingIN does not employ you and does not offer jobs. A recruitment agency or an employer decides whether to hire you, and they must check your right to work. Tell us the city and the kind of work you want and we will take a request and reply within 7 days, and it may be sooner. Never pay an agency a fee to place you. A UK CV is usually one or two pages, reverse chronological, with no photograph, and with results rather than a list of duties. Interviews here are often practical: be on time, answer with an example, and ask who pays you if an agency is involved. Pay must meet the legal minimum. From April 2026 the National Living Wage is £12.71 an hour for workers aged 21 and over. Younger workers and apprentices have lower legal minimums. Check the current rate and the advert. I will not quote a typical salary I cannot source.",
    source: { label: "National Minimum Wage", href: "https://www.gov.uk/national-minimum-wage-rates" },
    action: { label: "Request for Agency", href: "/recruitment" },
  },
  {
    id: "workplace",
    title: "UK workplace habits",
    topics: ["workplace", "culture", "interview", "career", "notice"],
    text: "Workplaces differ, but a few habits travel. Arrive at the time you agreed. Email is often direct and short. A contract should say your pay, hours, and notice. Payslips show tax and National Insurance separately. If someone asks you to start before a right-to-work check, pause. SettlingIN cannot promise a job or a promotion.",
    source: { label: "Employment status and contracts", href: "https://www.gov.uk/employment-contracts-and-conditions" },
    action: { label: "Request for Agency", href: "/recruitment" },
  },
  {
    id: "renting",
    title: "Renting, deposits, and tenancy agreements",
    topics: ["rent", "flat", "accommodation", "deposit", "tenancy", "council", "bills", "area"],
    text: "Do not send a holding deposit for a home you have not seen, or that a person you trust has not seen. In England and Wales a tenancy deposit must be protected in a government-backed scheme. Scotland and Northern Ireland have their own rules. Read the tenancy before you sign: rent, deposit, bills, and how you leave. Council Tax is set by the local council. Full-time students are often exempt, but check the current rule and tell the council. Utility bills (energy, water, broadband) depend on whether the rent includes them. Choose an area by the commute you can afford and by seeing the street in daylight, not by a stranger's ranking.",
    source: { label: "Tenancy deposit protection", href: "https://www.gov.uk/tenancy-deposit-protection" },
    action: { label: "Request accommodation", href: "/accommodation" },
  },
  {
    id: "student-housing",
    title: "Student accommodation",
    topics: ["student", "halls", "accommodation", "university"],
    text: "University halls are often the simplest first address because the university already knows the building. A private student flat still needs a viewing and a deposit protected under the rules for that nation. Your university international office can explain what they arrange and what is still yours. A friend's student visa conditions are not yours.",
    source: { label: "Student visa", href: "https://www.gov.uk/student-visa" },
    action: { label: "Request accommodation", href: "/accommodation" },
  },
  {
    id: "banking",
    title: "Opening a UK bank account",
    topics: ["bank", "banking", "debit", "account", "money"],
    text: "There is no single best bank. Compare the documents you already have with what a starter, student, or basic account asks for. People are commonly asked for a passport, visa or share-code evidence, a UK phone number, and something that ties them to an address: a tenancy, a university letter, or an employer letter. Proof of address is often the slow part, not the passport. The account stays in your name. SettlingIN does not hold your money and does not open the account for you. A debit card and a mobile app usually follow once the account is open. Compare fees before you apply. Do not pay an unofficial agent to open an account.",
    source: { label: "GOV.UK bank accounts", href: "https://www.gov.uk/bank-accounts" },
    action: { label: "Banking guide", href: "/blog/open-a-uk-bank-account" },
  },
  {
    id: "healthcare",
    title: "GP, NHS, pharmacies, and urgent care",
    topics: ["gp", "nhs", "doctor", "healthcare", "pharmacy", "dental", "mental", "emergency", "111", "999"],
    text: "Register with a GP practice near where you live. Take your passport and any address details you have. NHS guidance says a practice should not refuse registration only because proof of address is not ready yet. Your GP is for ongoing care. A pharmacy can help with many minor illnesses. Call 999 if a life is at risk. Call NHS 111 for urgent help that is not an emergency. Dental care and mental health support are also reached through the NHS, and charges and waiting times differ. Who pays for hospital care can depend on your visa and the immigration health surcharge. Read the current NHS page for your status. This chat cannot diagnose you or tell you to skip a clinician.",
    source: { label: "NHS: how to register with a GP", href: "https://www.nhs.uk/nhs-services/gps/how-to-register-with-a-gp-surgery/" },
    action: { label: "Healthcare guide", href: "/blog/register-with-a-gp" },
  },
  {
    id: "transport",
    title: "Buses, trains, and paying for travel",
    topics: ["bus", "train", "underground", "tube", "oyster", "contactless", "railcard", "transport", "commute"],
    text: "In London, contactless bank cards and Oyster both cap daily and weekly travel if you keep using the same card. Mixing cards can split the cap. The Underground, buses, Elizabeth line, and many National Rail services in London use that tap-in system. Outside London, buses often want the local operator's app or exact change is not expected because many are contactless, and trains are often cheaper when you buy before you travel. A railcard can pay for itself on a few longer trips if you are eligible. Check the age or student rules before you buy. Citymapper, Google Maps, and the operator's own app are the usual way to plan a route. I cannot see live disruption from here.",
    source: { label: "TfL contactless and Oyster", href: "https://tfl.gov.uk/fares/how-to-pay-and-where-to-buy-tickets-and-oyster/pay-as-you-go/contactless-and-oyster-account" },
    action: { label: "Transport guide", href: "/services#transport" },
  },
  {
    id: "driving-licence",
    title: "UK provisional licence, theory test, and driving lessons",
    topics: ["driving", "licence", "theory", "provisional", "instructor", "dvsa", "lessons"],
    text: "Before you can book your UK Theory Test, you must first apply for a UK Provisional Driving Licence. Once your application is approved, you can prepare and book the official DVSA Theory Test on GOV.UK. Study with the Official DVSA Theory Test Kit or the Driving Theory Test 4 in 1 Kit, which cover official theory questions, hazard perception, mock exams, and the Highway Code. Book only on GOV.UK. I will not quote a Theory Test fee, because the current price is on the official booking page. If you do not pass, check GOV.UK for when you can book again. After the theory test, or when you are ready for practical lessons, SettlingIN can take a lesson request and match you with nearby instructors. Read the GOV.UK page before you book lessons, especially if you already hold a foreign licence.",
    source: { label: "Book your theory test", href: "https://www.gov.uk/book-theory-test" },
    action: { label: "Driving Lesson Assistant", href: "/driving-lessons" },
  },
  {
    id: "everyday",
    title: "SIM cards, groceries, internet, and driving",
    topics: ["sim", "internet", "broadband", "driving", "licence", "utilities"],
    text: "A UK SIM from a major network or a smaller provider gets you a local number. Compare coverage at the address you will actually use, and do not treat a shop's poster as the only price. Broadband and energy should be compared on the provider's own price, and some rents already include them. Driving rules, and whether you can exchange a foreign licence, depend on the country that issued it. Read the GOV.UK page before you book lessons.",
    source: { label: "Driving in Great Britain on a foreign licence", href: "https://www.gov.uk/driving-nongb-licence" },
    action: { label: "Services", href: "/services" },
  },
  {
    id: "groceries",
    title: "Affordable groceries",
    topics: ["grocery", "groceries", "supermarket", "food", "shop"],
    text: "For an affordable shop, start with a large supermarket you can reach on foot or one bus. Tesco, Sainsbury's, Asda, Morrisons, Aldi, and Lidl are national chains, so the useful choice is the one you can actually get to, not a named best. A market or an international aisle is often better for food from home. I cannot confirm today's prices or that a particular branch is open.",
    source: { label: "Find your local council", href: "https://www.gov.uk/find-local-council" },
    action: { label: "Grocery guide", href: "/services#groceries" },
  },
  {
    id: "local-places",
    title: "Libraries, parks, shopping, and community spaces",
    topics: ["library", "park", "restaurant", "shopping", "worship", "community", "mosque", "church", "local"],
    text: "Your local council lists libraries, parks, and community centres, and it is the reliable place to start. I will not invent a restaurant, a branch address, or a place of worship and present it as checked today. National chains and city-centre shopping streets are easy to find on a map. Places of worship are best found through your own community or the council directory, not through a ranking. Libraries are free to join with proof of address when you have it, and many let you use a computer before then.",
    source: { label: "Find your local council", href: "https://www.gov.uk/find-local-council" },
    action: { label: "Explore services", href: "/services#explore" },
  },
  {
    id: "systems",
    title: "National Insurance, tax codes, eVisas, and share codes",
    topics: ["national insurance", "ni", "tax", "paye", "hmrc", "share", "evisa", "visa", "electoral", "vote"],
    text: "A National Insurance number is a reference for tax and some benefits. It is free on GOV.UK, it is not a visa, and it is not permission to work. Ignore anyone who offers a faster number for a fee. If you are an employee, tax and National Insurance are usually taken through PAYE. The tax code tells the employer how much tax-free allowance to apply. 1257L is common because it tracks the standard allowance, but yours can differ. An emergency code often means HMRC does not have your details yet. Check your Personal Tax Account. A share code is a time-limited code you generate yourself for a right-to-work check. An eVisa is the online record of your immigration status. Read your own decision. SettlingIN cannot tell you whether a visa will be granted. Electoral registration depends on your nationality and status. Check GOV.UK before you assume you can vote. Personal tax or immigration questions belong with HMRC, GOV.UK, or a regulated adviser.",
    source: { label: "HMRC Personal Tax Account", href: "https://www.gov.uk/personal-tax-account" },
    action: { label: "Tax guide", href: "/blog/first-tax-code" },
  },
  {
    id: "students-work",
    title: "Student life and term-time work",
    topics: ["student", "study", "university", "visa", "work"],
    text: "Many Student visas allow limited work in term and more in official vacations. Many is not all. The hours and the kind of work are on your own conditions and on the current Student visa page. A classmate's answer is not evidence. Your university international office can help you read them. An employer must still check your right to work. A Graduate visa is a different status and is not automatic at the end of a course.",
    source: { label: "Student visa", href: "https://www.gov.uk/student-visa" },
    action: { label: "Student work guide", href: "/blog/work-while-studying" },
  },
  {
    id: "scams",
    title: "Scams aimed at newcomers",
    topics: ["scam", "fraud", "fake", "fee"],
    text: "Common scripts ask you to pay before a viewing, pay for a National Insurance number, cancel an airport booking and pay cash, or email passport photos to someone who will not say why. Contact your bank if money has moved, keep the messages, and report it to Action Fraud. Tell SettlingIN if the person used the platform. We cannot reverse a bank transfer.",
    source: { label: "Report a scam", href: "https://www.gov.uk/report-suspicious-emails-websites-phishing" },
    action: { label: "Help centre", href: "/help" },
  },
  {
    id: "boundaries",
    title: "What SettlingAI will not decide",
    topics: ["legal", "advice", "visa", "immigration", "solicitor"],
    text: `${disclaimer} SettlingIN is not a law firm, a bank, an employer, or a government body. I explain how the systems usually work and I link the official page. I stop when the question is about your own visa decision, a diagnosis, a tax figure on your record, or which product is best for you without your documents in front of us.`,
    source: { label: "SettlingIN terms", href: "/terms" },
    action: { label: "Contact SettlingIN", href: "/contact" },
  },
];

const publicPlaces: Record<string, string> = {
  london: "In London, Hyde Park and the British Library are established public places to start with, and TfL runs the buses and Underground.",
  manchester: "In Manchester, Heaton Park and Manchester Central Library are established public places to start with.",
  birmingham: "In Birmingham, Cannon Hill Park and the Library of Birmingham are established public places to start with.",
  leeds: "In Leeds, Roundhay Park is a large public park people use as a starting point.",
  edinburgh: "In Edinburgh, Princes Street Gardens is a central public green space.",
  glasgow: "In Glasgow, Glasgow Green is a long-standing public park near the city centre.",
  cardiff: "In Cardiff, Bute Park is a large public park beside the city centre.",
  belfast: "In Belfast, Botanic Gardens is a public park beside Queen's University.",
};

export function localPlaceNote(city: string) {
  const note = publicPlaces[city.trim().toLowerCase()];
  if (!note) return "";
  return `${note} For a library card, a community centre, or a place of worship, use the council directory rather than a guessed address.`;
}

export function knowledgeBase(): KnowledgeChunk[] {
  const fromArticles: KnowledgeChunk[] = articles.map((article) => ({
    id: `article-${article.slug}`,
    title: article.title,
    topics: [article.category.toLowerCase(), ...article.title.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3)],
    text: articleText(article.blocks),
    source: official[article.category] ?? { label: "SettlingIN guide", href: `/blog/${article.slug}` },
    action: { label: article.title, href: `/blog/${article.slug}` },
  }));
  const fromFaqs: KnowledgeChunk[] = faqs.map((faq, index) => ({
    id: `faq-${index}`,
    title: faq.question,
    topics: [faq.category.toLowerCase(), ...faq.question.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3)],
    text: faq.answer,
    source: { label: "SettlingIN help", href: "/help" },
    action: { label: "Help centre", href: "/help" },
  }));
  const fromServices: KnowledgeChunk[] = services.map((service) => ({
    id: `service-${service.slug}`,
    title: service.title,
    topics: [service.group, service.slug, ...service.title.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3)],
    text: `${service.description} ${service.detail}`,
    source: { label: "SettlingIN services", href: `/services#${service.slug}` },
    action: { label: service.title, href: service.slug === "jobs" ? "/recruitment" : service.slug === "accommodation" ? "/accommodation" : service.slug === "airport-pickup" ? "/airport-pickup" : `/services#${service.slug}` },
  }));
  return [...extras, ...fromArticles, ...fromFaqs, ...fromServices];
}
