export const nav = [
  { href: "/services", label: "Services" },
  { href: "/#how", label: "How It Works" },
  { href: "/partner", label: "Partners" },
  { href: "/resources", label: "Resources" },
  { href: "/about", label: "About" },
  { href: "/blog", label: "Blog" },
  { href: "/contact", label: "Contact" },
] as const;

export type GroupId =
  | "moving"
  | "living"
  | "working"
  | "banking"
  | "healthcare"
  | "community"
  | "professional";

export const groups: { id: GroupId; title: string; lead: string }[] = [
  { id: "moving", title: "Moving", lead: "Land, reach your door, and sleep somewhere real on night one." },
  { id: "living", title: "Living", lead: "Food, transport and the routines that make a city feel like yours." },
  { id: "working", title: "Working", lead: "The paperwork between arrival and a first payslip." },
  { id: "banking", title: "Banking", lead: "Open an account and prove an address without guesswork." },
  { id: "healthcare", title: "Healthcare", lead: "Register locally before you need a doctor." },
  { id: "community", title: "Community", lead: "People who remember their own first month." },
  { id: "professional", title: "Professional services", lead: "A person, when a checklist is not enough." },
];

export type Service = {
  slug: string;
  title: string;
  description: string;
  detail: string;
  group: GroupId;
};

export const services: Service[] = [
  { slug: "airport-pickup", group: "moving", title: "Airport Pickup", description: "A named, verified driver at the terminal — not a stranger from a group chat.", detail: "Share your flight and terminal. Your driver tracks the landing, meets you by name, and takes you to an address you already checked. The price is shown before you confirm." },
  { slug: "accommodation", group: "moving", title: "Accommodation Assistance", description: "Rooms and flats matched to your visa length, budget and city.", detail: "Compare areas, spot listings that ask for money before a viewing, and prepare the documents landlords actually request. You still choose the home." },
  { slug: "movers", group: "moving", title: "Arrival movers", description: "Help with cases, a first shop, and the move into a lease.", detail: "Book a partner for a few hours when you land with more than a suitcase, or when a short stay becomes a tenancy." },
  { slug: "first-stay", group: "moving", title: "First-week stays", description: "A safe bed for the nights before your tenancy starts.", detail: "Options near a campus, hospital or office, with cancellation terms in plain language." },
  { slug: "transport", group: "living", title: "UK Transport Guide", description: "Contactless, railcards, buses and the first commute.", detail: "Learn when a railcard pays for itself, how caps work, and which apps locals use in your city." },
  { slug: "restaurants", group: "living", title: "Restaurant Finder", description: "Places that fit halal, vegetarian, a budget, or a late shift.", detail: "Filter by neighbourhood and diet, then save spots near your new address." },
  { slug: "groceries", group: "living", title: "Grocery Finder", description: "Familiar food, and what a UK supermarket run actually costs.", detail: "Markets, international aisles and a first-shop list if you arrive on a Sunday evening." },
  { slug: "explore", group: "living", title: "Explore the UK", description: "Weekend plans that do not need a car or a local friend.", detail: "Parks, free museums, faith spaces and day trips, grouped by city and budget." },
  { slug: "driving", group: "living", title: "Driving Lessons", description: "Instructors who already know you are new to UK roads.", detail: "Book lessons after you understand the licence rules for your country. The price is shown before you confirm." },
  { slug: "utilities", group: "living", title: "Utilities Setup", description: "Council tax, energy, water and broadband, in the order they appear.", detail: "See which bills follow a tenancy, which student halls already include, and which letters can wait until Monday." },
  { slug: "jobs", group: "working", title: "Job Support", description: "Roles that match your visa, plus a UK-style CV.", detail: "See searches worth your time, the documents recruiters ask for, and partners who hire newcomers." },
  { slug: "cv", group: "working", title: "CV Assistance", description: "A UK CV that leads with results, not a photograph.", detail: "Rewrite your experience in the format recruiters here expect, then keep the right-to-work step next to the applications." },
  { slug: "career", group: "working", title: "Career Growth", description: "Interviews, workplace habits, and the first promotion.", detail: "Coaching for people who already have the right to work and want the next role to feel less opaque." },
  { slug: "ni-number", group: "working", title: "National Insurance Guide", description: "How an NI number works, and how to ignore paid shortcuts.", detail: "The number is free. We walk the official route and the messages that are never from HMRC." },
  { slug: "tax", group: "working", title: "Tax Guide", description: "PAYE, your first tax code, and the payslip lines that confuse everyone once.", detail: "Income tax and National Insurance, explained. Personal cases point to HMRC or an accountant." },
  { slug: "student-hub", group: "working", title: "Student Hub", description: "Term-time work, halls, and campus arrival.", detail: "What your university already handles, and what still sits with you before freshers." },
  { slug: "banking", group: "banking", title: "Banking Guide", description: "Documents UK banks ask for when your address is new.", detail: "Compare starter, student and basic accounts. A partner can sit with you. The account stays in your name." },
  { slug: "proof-of-address", group: "banking", title: "Proof of address", description: "Which letters count, and how to bridge the weeks before you have one.", detail: "Tenancy, university letter, GP letter, bank letter — in the order people usually get them." },
  { slug: "money-home", group: "banking", title: "Sending money home", description: "See the fee and the rate before you use a kiosk.", detail: "SettlingIN does not hold your money. We help you compare the cost of a first transfer." },
  { slug: "healthcare", group: "healthcare", title: "Healthcare Guide", description: "GP registration, NHS charging, and your first appointment.", detail: "What to carry, when to call 111, and where the immigration health surcharge rules actually live." },
  { slug: "gp", group: "healthcare", title: "GP registration", description: "Join a practice near your new postcode.", detail: "Forms, ID, and what to say if a surgery asks for proof you do not have yet." },
  { slug: "urgent", group: "healthcare", title: "111, 999 and pharmacies", description: "Who to call at 2am, and what is not an emergency.", detail: "A short card for your city: emergency, urgent advice, and the nearest late pharmacy." },
  { slug: "community", group: "community", title: "Community", description: "Introductions to people who arrived recently, and people who stayed.", detail: "Circles for students, healthcare workers, families and founders, with a way to report a bad actor." },
  { slug: "groups", group: "community", title: "Local groups", description: "Faith, sport, parents and professional networks.", detail: "Each listing says who runs it, which language they use, and whether they charge." },
  { slug: "language", group: "community", title: "Language exchange", description: "Practise English, or keep your own language in a new city.", detail: "Tutors are separate, verified, and priced up front if you want lessons." },
  { slug: "assistants", group: "professional", title: "Personal Assistants", description: "A trusted person for viewings, schools, or a dense first week.", detail: "Book hours, not a vague package. Assistants are identity-checked and reviewed after every job." },
  { slug: "ai-assistant", group: "professional", title: "AI Relocation Assistant", description: "Answers grounded in your plan, with the official source underneath.", detail: "Ask about an NI number, a tax code, or student work. It explains, links the source, and stops when a human should take over." },
  { slug: "regulated", group: "professional", title: "Solicitors and accountants", description: "Introductions when the question is about your case.", detail: "SettlingIN is not a law firm. Regulated partners advise you, and you agree the fee with them." },
];

export const trust = [
  { title: "Verified drivers", body: "Airport partners are identity-checked, insured, and reviewed after every pickup." },
  { title: "Verified partners", body: "Tutors, lawyers, agents and recruiters show credentials before they appear." },
  { title: "Trusted guidance", body: "Plans follow official sources. When a rule can change, the screen says so." },
  { title: "Growing community", body: "Students, nurses, families and founders comparing notes in one calm place." },
  { title: "Secure platform", body: "Bookings and documents stay in your account, not in a random chat." },
];

export const withoutUs = [
  "Searching hundreds of websites",
  "Confusing UK systems",
  "Scams",
  "Wrong information",
  "Stress",
];

export const withUs = [
  "Everything in one place",
  "Trusted guidance",
  "Verified partners",
  "Easy booking",
  "Personalised journey",
  "Peace of mind",
];

export const steps = [
  { title: "Create your account.", body: "A few quiet minutes. Your email, the city you are heading to, and who is travelling with you." },
  { title: "Tell us about your move.", body: "Study, skilled work, healthcare, a family visa, a graduate route, a short visit, or a company you are starting." },
  { title: "Receive your personalised settlement plan.", body: "A sequence for before you fly, arrival day, the first week, the first month, and the life after that." },
];

export const journey = [
  { title: "Before You Fly", body: "Visa letters, a first-night address, airport pickup, and the documents that stay in your cabin bag." },
  { title: "Arrival Day", body: "A SIM, the ride you booked, a meal near your stay, and a short list of what can wait until tomorrow." },
  { title: "First Week", body: "Bank, GP, travel card, and the viewing or campus registration that unlocks the rest." },
  { title: "First Month", body: "National Insurance, tax code, council tax, and a work or course routine that fits your status." },
  { title: "Fully Settled", body: "Community, career, family admin, and the confidence to help the next person who lands." },
];

export const spotlight = [
  "airport-pickup",
  "accommodation",
  "jobs",
  "cv",
  "banking",
  "ni-number",
  "tax",
  "healthcare",
  "transport",
  "restaurants",
  "groceries",
  "driving",
  "community",
  "ai-assistant",
  "assistants",
  "utilities",
  "career",
] as const;

export const bookings = [
  { name: "Harbour Meet", role: "Airport Driver", area: "London airports", rating: "4.9", price: "£42", mark: "HM" },
  { name: "First Week Co.", role: "Personal Assistant", area: "Manchester", rating: "4.8", price: "£22/hr", mark: "FW" },
  { name: "Two Voices", role: "Translator", area: "London", rating: "5.0", price: "£35", mark: "TV" },
  { name: "Northbridge", role: "Tutor", area: "Birmingham", rating: "4.9", price: "£28/hr", mark: "NB" },
  { name: "Lumen Recruit", role: "Recruiter", area: "Leeds", rating: "4.7", price: "Intro", mark: "LR" },
  { name: "Kindred Legal", role: "Lawyer", area: "London", rating: "4.9", price: "£90", mark: "KL" },
  { name: "Clearroom", role: "Cleaner", area: "Glasgow", rating: "4.8", price: "£18/hr", mark: "CR" },
  { name: "Case & Key", role: "Mover", area: "Cardiff", rating: "4.8", price: "£55", mark: "CK" },
  { name: "Lane & Signal", role: "Driving Instructor", area: "Bristol", rating: "4.9", price: "£38/hr", mark: "LS" },
  { name: "Streetline Lets", role: "Estate Agent", area: "Bristol", rating: "4.6", price: "Viewing", mark: "SL" },
];

export const providers = [
  { name: "Harbour Meet & Greet", role: "Airport drivers", city: "London", note: "Heathrow, Gatwick, Stansted" },
  { name: "First Week Co.", role: "Personal assistants", city: "Manchester", note: "Viewings and setup days" },
  { name: "Northbridge Tutors", role: "Tutors", city: "Birmingham", note: "IELTS and professional English" },
  { name: "Kindred Legal", role: "Lawyers", city: "London", note: "Regulated introductions" },
  { name: "Lumen Recruit", role: "Recruiters", city: "Leeds", note: "Healthcare and tech" },
  { name: "Streetline Lets", role: "Estate agents", city: "Bristol", note: "Rooms and first tenancies" },
  { name: "Ledger & Co.", role: "Accountants", city: "London", note: "First-year tax" },
  { name: "Clearroom", role: "Cleaners", city: "Glasgow", note: "Move-in cleans" },
  { name: "Case & Key", role: "Movers", city: "Cardiff", note: "Luggage and local moves" },
  { name: "Path & Practice", role: "Career coaches", city: "Edinburgh", note: "UK CVs and interviews" },
  { name: "Two Voices", role: "Translation services", city: "London", note: "Certified documents" },
];

export const prompts = [
  "How do I get my NI number?",
  "Can I work while studying?",
  "How do I open a bank account?",
  "What tax code should I have?",
];

export const stories = [
  { name: "Amara O.", role: "International student", city: "Manchester", quote: "I stopped keeping seventeen tabs for the bank, the GP and a room. The plan told me what mattered this week, and the driver was where the app said." },
  { name: "Daniel K.", role: "Skilled worker", city: "Reading", quote: "HR asked for a share code on day two. SettlingIN had already put that step before my start date, with the official link underneath." },
  { name: "The Rahman family", role: "Family", city: "Birmingham", quote: "We needed a school visit, a GP and a flat that was not a scam. One place for the bookings and the warnings made the first fortnight feel possible." },
  { name: "Priya S.", role: "Healthcare professional", city: "Leeds", quote: "I arrived for a hospital post and did not know a tax code from an NI number. The guides were plain, and the recruiter I met was actually verified." },
];

export const stats = [
  { value: 10000, suffix: "+", label: "Immigrants assisted" },
  { value: 500, suffix: "+", label: "Verified partners" },
  { value: 100, suffix: "+", label: "Cities covered" },
  { value: 98, suffix: "%", label: "Customer satisfaction" },
];

export const screens = [
  { id: "dashboard", title: "Dashboard", lines: ["First month", "6 of 14 steps done", "Next: register with a GP"] },
  { id: "airport", title: "Airport booking", lines: ["Heathrow Terminal 5", "Thursday · 18:40", "Driver confirmed"] },
  { id: "stay", title: "Accommodation", lines: ["Zone 2 shortlist", "Viewing Thursday", "Deposit warning saved"] },
  { id: "checklist", title: "Checklist", lines: ["Passport scan saved", "Share code ready", "Tenancy draft to review"] },
  { id: "community", title: "Community", lines: ["Leeds newcomers", "12 people nearby", "Thursday coffee"] },
  { id: "notes", title: "Notifications", lines: ["Pickup confirmed", "GP form ready", "NI guide updated"] },
  { id: "chat", title: "AI assistant", lines: ["How do I register with a GP?", "Find a practice near you.", "NHS source attached"] },
];

export const aiQuestions = [
  "How do I apply for my National Insurance Number?",
  "Which bank should I open?",
  "Can I work while studying?",
  "How do I register with a GP?",
  "Where can I find accommodation?",
];

export const partnerRoles = [
  { title: "Drivers", earn: "£30–£55 per airport pickup", body: "Meet people who already shared a flight number and a destination." },
  { title: "Tutors", earn: "£22–£45 per hour", body: "English, exams and school subjects. Learners see the rate first." },
  { title: "Personal assistants", earn: "£18–£30 per hour", body: "Viewings, registrations and the errands of a first week, booked by the hour." },
  { title: "Lawyers", earn: "Your published consult fee", body: "Regulated firms only. The advice and the contract stay with you." },
  { title: "Recruiters", earn: "Agreed placement fees", body: "Reach people whose visa conditions you can actually hire for." },
  { title: "Estate agents", earn: "Your listing terms", body: "Rooms and first tenancies, shown to people who already know their budget." },
  { title: "Accountants", earn: "Your published consult fee", body: "First-year PAYE, self-employment and landlord questions." },
  { title: "Cleaners", earn: "£15–£22 per hour", body: "Move-in and end-of-tenancy work from people already on the platform." },
  { title: "Movers", earn: "£40–£120 per local job", body: "Short moves and luggage runs, quoted before anyone confirms." },
  { title: "Career coaches", earn: "£40–£80 per session", body: "UK CVs and interviews for people who are allowed to work." },
];

export const rolesOpen = [
  { title: "Settlement design", body: "The plans, the tone, and the first-month journey." },
  { title: "Partnerships", body: "Who may offer a service, and how they are reviewed." },
  { title: "Trust and safety", body: "Scams, reports, and the line between guidance and advice." },
  { title: "Product engineering", body: "The app, the marketplace, and the assistant." },
];

export const values = [
  { title: "Welcome", body: "People arrive tired. The product should feel like a capable friend, not another form." },
  { title: "Proof", body: "If a rule matters, we show the official source. If we are unsure, we say so." },
  { title: "Care", body: "Scams target newcomers because they are new. Warnings are part of the design." },
  { title: "Clarity", body: "One next step beats a library of links. Plans are short enough to finish on a bus." },
  { title: "Respect", body: "Students, nurses, families and founders are not one persona. The path changes with the reason you came." },
];

export const team = [
  { role: "Settlement experience", focus: "Plans, tone, and the first-month journey." },
  { role: "Partnerships", focus: "Who may offer a service, and how they are reviewed." },
  { role: "Trust and safety", focus: "Scams, reports, and the line between guidance and advice." },
  { role: "Product engineering", focus: "The app, the marketplace, and the assistant." },
];

export const features = [
  { title: "A plan that knows why you came", body: "Students, skilled workers, healthcare staff, families, graduate visa holders, tourists and founders do not share one checklist.", points: ["Ordered steps, not a link dump", "Before you fly through month one", "A different path if your status changes"] },
  { title: "Verified bookings", body: "Airport rides, assistants, tutors and cleaners are booked in the product. You see the price, the person and the reviews first.", points: ["Identity-checked partners", "Pay inside the booking", "Report a problem in the same thread"] },
  { title: "An assistant with a source attached", body: "Ask how NI numbers, bank accounts, tax codes and student work rules work. Answers stay general and cite the official page.", points: ["Plain English", "GOV.UK and NHS links", "A stop when advice would be personal"] },
  { title: "A visible official trail", body: "Guidance is written to be useful and to show where it came from. If a rule can change, the screen says so.", points: ["Sources beside the step", "No paid NI shortcuts", "Updated when the official page moves"] },
  { title: "Scam checks", body: "Paste a listing, a message or a too-good job and see the patterns before you pay.", points: ["Rent, job and payment patterns", "A clear warning", "What to do if money already moved"] },
  { title: "UK CV and right to work", body: "Build the CV employers expect, and keep the share-code step next to the application.", points: ["Formats for common fields", "A reminder before HR asks", "Optional coach review"] },
];

export type Block =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "ul"; items: string[] };

export type Article = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  date: string;
  read: string;
  featured?: boolean;
  blocks: Block[];
};

export const categories = ["All", "Arrival", "Money", "Work", "Housing", "Healthcare", "Students"] as const;

export const articles: Article[] = [
  {
    slug: "first-14-days",
    title: "Your first 14 days in the UK, in an order that holds",
    excerpt: "What to do early after you land, and what can wait without causing trouble.",
    category: "Arrival",
    date: "18 November 2026",
    read: "6 min",
    featured: true,
    blocks: [
      { type: "p", text: "The first fortnight fails in a predictable way. People try to open a bank, rent a flat, register with a GP and start work in the same afternoon, then find each one waiting on a document from the others. A better fortnight is a queue, not a pile." },
      { type: "h2", text: "Before jet lag makes the decisions" },
      { type: "ul", items: ["Keep your passport, visa evidence and a printed address in your cabin bag.", "Book the airport ride before you fly, with the terminal written down.", "Have a bed for at least three nights that does not depend on a same-day viewing."] },
      { type: "h2", text: "The first three days" },
      { type: "p", text: "Get a SIM, eat, and tell someone you arrived. If an employer will pay you, ask which right-to-work check they use and by when. If you are a student, find the international office hours before you need them on a Friday." },
      { type: "h2", text: "Days four to fourteen" },
      { type: "p", text: "This is the window for a bank application, GP registration and a travel setup you understand. National Insurance can start if you are allowed to work, and it is free through the official route. Anyone asking you to pay for an NI number is not that route." },
      { type: "p", text: "SettlingIN turns this into a plan for your visa and city. These guides are general. Your conditions, and the pages on GOV.UK, stay the source of truth." },
    ],
  },
  {
    slug: "open-a-uk-bank-account",
    title: "Opening a UK bank account when your address is still new",
    excerpt: "What banks tend to ask for, and why proof of address is the slow part.",
    category: "Money",
    date: "4 November 2026",
    read: "5 min",
    blocks: [
      { type: "p", text: "Most newcomers can open an account. The delay is rarely the passport. It is proof that you live somewhere. Start from the documents you actually have this week, because a student letter is not the same as a tenancy." },
      { type: "ul", items: ["Passport, plus the visa or share-code evidence your status uses.", "Something that ties you to an address: a tenancy, university letter, employer letter, or recent official letter.", "A UK phone number, once the SIM is working."] },
      { type: "p", text: "Some banks offer accounts for people who just arrived. Compare fees and whether they need a UK address on day one. Do not pay an unofficial agent to open it for you. If a SettlingIN partner sits with you, the application is still in your name." },
    ],
  },
  {
    slug: "ni-number-without-rumours",
    title: "National Insurance numbers, without the rumours",
    excerpt: "What the number is for, when you apply, and the messages that are never official.",
    category: "Work",
    date: "22 October 2026",
    read: "4 min",
    blocks: [
      { type: "p", text: "A National Insurance number is a reference for tax and some benefits. It is not a visa, and it is not permission to work. If your visa does not allow work, the number does not change that." },
      { type: "p", text: "Apply on GOV.UK after you are in the UK, when you have the right to work or are required to apply. There is no fee. A message offering a faster number for a transfer is a script, not a service." },
      { type: "p", text: "You can often start a job while the application is in progress, if the employer can check your right to work. Confirm that with them. SettlingIN puts the step on your timeline so it is not forgotten in week six." },
    ],
  },
  {
    slug: "register-with-a-gp",
    title: "Registering with a GP after you arrive",
    excerpt: "How everyday healthcare works, and which number is not 999.",
    category: "Healthcare",
    date: "9 October 2026",
    read: "5 min",
    blocks: [
      { type: "p", text: "A GP practice is the front door of everyday care. You register near where you live. NHS 111 is for urgent help that is not life-threatening. 999 is for emergencies." },
      { type: "p", text: "Take your passport and any address details you have. Practices may ask for proof of address. NHS guidance says people should not be refused registration only because they cannot produce it immediately." },
      { type: "p", text: "Who pays for care depends on your status and the immigration health surcharge. Read the current NHS pages for your visa. Our guide is a map to those pages, and a reminder to register before you are ill." },
    ],
  },
  {
    slug: "rent-without-a-fake-listing",
    title: "Renting a room without paying a stranger first",
    excerpt: "Viewings, deposits, and the patterns in fake listings aimed at newcomers.",
    category: "Housing",
    date: "27 September 2026",
    read: "5 min",
    blocks: [
      { type: "p", text: "The expensive mistake is transferring a holding deposit for a flat you have not seen, to a person who will not show you the inside. Good landlords can feel slow. Slow is cheaper than a missing deposit." },
      { type: "ul", items: ["View the home, or send someone you trust, before money moves.", "Check that an agent belongs to a redress scheme.", "Ask which government-backed scheme will protect the tenancy deposit.", "Be wary of rents far below the area, same-day pressure, and a landlord who is always abroad."] },
      { type: "p", text: "SettlingIN can shortlist and check. It does not guarantee a tenancy. A verified assistant can attend viewings if you book the hours first." },
    ],
  },
  {
    slug: "work-while-studying",
    title: "Can you work while studying? Read your own conditions",
    excerpt: "A friend's student visa is not your answer. Check before the first shift.",
    category: "Students",
    date: "14 September 2026",
    read: "4 min",
    blocks: [
      { type: "p", text: "Many Student visas allow limited hours in term and more in official vacations. Many is not all. The hours and the kind of work are in your conditions. A classmate's answer is not evidence." },
      { type: "p", text: "Read your decision and the current Student visa guidance on GOV.UK before you accept a shift. Your university international team can help you interpret them. An employer must still check your right to work." },
      { type: "p", text: "A Graduate visa is a different status. It is not automatic at the end of a course. Put that question on your timeline early, and use a regulated adviser if the answer is about your case." },
    ],
  },
  {
    slug: "first-commute",
    title: "Contactless, railcards, and the first commute",
    excerpt: "Pay for trains and buses without learning the expensive way.",
    category: "Arrival",
    date: "30 August 2026",
    read: "4 min",
    blocks: [
      { type: "p", text: "In London, contactless cards and Oyster both cap daily and weekly travel if you stay on the same card. Mixing cards can split the cap. Outside London, some buses want a local app, and some trains are cheaper before you board." },
      { type: "p", text: "A railcard often pays for itself in a couple of longer trips if you are eligible. Check the age or student rules before you buy. For week one, pick one payment method and one backup." },
    ],
  },
  {
    slug: "first-tax-code",
    title: "The tax code on your first UK payslip",
    excerpt: "What 1257L usually means, and when to ask HMRC instead of a forum.",
    category: "Money",
    date: "11 August 2026",
    read: "5 min",
    blocks: [
      { type: "p", text: "If you are an employee, tax and National Insurance are usually deducted through PAYE. The tax code tells your employer how much tax-free allowance to apply. 1257L is common because it tracks the standard allowance. Yours can differ." },
      { type: "p", text: "An emergency code is not an accusation. It often means HMRC does not have your details yet. Check your Personal Tax Account rather than assuming payroll invented the number. Self-employment is a different system, and that is accountant territory." },
    ],
  },
];

export const helpCategories = [
  "Airport",
  "Accommodation",
  "Jobs",
  "Banking",
  "Healthcare",
  "Transport",
  "Visa Guidance",
  "Taxes",
  "Emergency",
] as const;

export const faqs: { category: string; question: string; answer: string }[] = [
  { category: "Airport", question: "When should I book a pickup?", answer: "Book once the flight number and first-night address are confirmed. Add the terminal, and keep the booking on your phone in case airport Wi-Fi fails." },
  { category: "Airport", question: "Can I pay the driver in cash?", answer: "Pay in the booking so the price you accepted is the price you are charged. Someone who asks you to cancel and pay them directly is not your SettlingIN driver." },
  { category: "Accommodation", question: "Will SettlingIN rent me a flat?", answer: "We help you shortlist and check listings. The tenancy is between you and the landlord or agent. We do not take a holding deposit for a home we do not control." },
  { category: "Accommodation", question: "How do I spot a fake listing?", answer: "Do not pay before a viewing. Check agent redress schemes, and ask which scheme will protect the deposit. Rents far below the neighbourhood are a reason to slow down." },
  { category: "Jobs", question: "Do you guarantee a job?", answer: "No. We organise the search, the UK CV, and introductions to recruiters. Offers come from employers, who still check your right to work." },
  { category: "Jobs", question: "What is a share code?", answer: "A time-limited code from the official right-to-work service. Generate it yourself on GOV.UK. Do not email passport photos to someone who will not say why they need them." },
  { category: "Banking", question: "Which bank should I choose?", answer: "There is no single right bank. The guide compares the documents starter and student accounts usually need, so you apply where your paperwork already fits." },
  { category: "Banking", question: "Does SettlingIN hold my money?", answer: "No. We are not a bank. Transfers home are with the provider you choose. We show fees so a kiosk is not the only number you see." },
  { category: "Healthcare", question: "How do I register with a GP?", answer: "Find a practice near your address and complete their form. Take ID. You should not be turned away only because proof of address is still in the post." },
  { category: "Healthcare", question: "What number do I call if I am unwell?", answer: "999 if a life is at risk. NHS 111 for urgent advice that is not an emergency. Your GP is for ongoing care once you are registered." },
  { category: "Transport", question: "Oyster or contactless in London?", answer: "Either can cap your daily and weekly travel if you keep using the same card. Pick one. Other cities use their own apps, which the transport guide covers once you set a city." },
  { category: "Transport", question: "Is a railcard worth it immediately?", answer: "If you are eligible and you will take more than a couple of longer trips, usually yes. Check the rules before you buy." },
  { category: "Visa Guidance", question: "Can you tell me if my visa will be granted?", answer: "No. We are not a law firm and we do not assess applications. We help you settle on a lawful route, and we introduce regulated advisers when a question is about your case." },
  { category: "Visa Guidance", question: "I have a Graduate visa. Is the plan different?", answer: "Yes. Say so during setup. Work rules and the length of your stay change the order of housing, banking and job steps." },
  { category: "Taxes", question: "What tax code should I have?", answer: "Employees often see 1257L, but your code can differ. If it looks like an emergency code, check HMRC's Personal Tax Account. A forum cannot see your record." },
  { category: "Taxes", question: "Is National Insurance the same as income tax?", answer: "No. Both can leave a payslip, and they are different charges. The tax guide separates the lines so the first payslip is readable." },
  { category: "Emergency", question: "Who do I call in an emergency?", answer: "999 for police, fire or ambulance when life is at risk. 111 for urgent NHS help. 101 for non-emergency police. Leave a situation first if you feel unsafe, then report a partner in the app." },
  { category: "Emergency", question: "I think I have been scammed.", answer: "Contact your bank if money moved, keep the messages, and report it to Action Fraud. Tell SettlingIN if the person used the platform. We can suspend a profile. We cannot reverse a bank transfer." },
];

export function getArticle(slug: string) {
  return articles.find((article) => article.slug === slug);
}
