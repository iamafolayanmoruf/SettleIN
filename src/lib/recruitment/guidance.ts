import type { ExperienceLevel, JobType } from "./options";

export type RoleGuide = {
  pay: string;
  experience: string;
  qualifications: string;
  process: string;
  timing: string;
  tips: string[];
};

const minimumWage = "From April 2026 the National Living Wage is £12.71 an hour for workers aged 21 and over. Younger workers and first-year apprentices have lower legal minimums. Check the current rates before you accept an offer.";

const guides: Record<JobType, RoleGuide> = {
  "Warehouse Operative": {
    pay: `Often close to the legal minimum, with higher rates for nights and weekends. ${minimumWage}`,
    experience: "Many sites take people with no warehouse experience if you can pass a short trial.",
    qualifications: "A reliable way to get there. Steel-toe boots are sometimes required. A forklift licence helps but is not always needed on day one.",
    process: "Apply online or through an agency, then a short interview or site induction. Some sites ask for a trial shift.",
    timing: "Temporary warehouse work can start within a few days. A permanent role often takes one to three weeks.",
    tips: ["Say which shifts you can work.", "Bring proof of address and your right-to-work documents to the first meeting.", "Ask who pays you: the agency or the site."],
  },
  "Warehouse Picker/Packer": {
    pay: `Usually hourly, near the legal minimum, sometimes with a productivity bonus. ${minimumWage}`,
    experience: "No experience is common. You need to be on your feet and able to follow a scanner or pick list.",
    qualifications: "None for most picker roles. A driving licence is separate and only needed if the job includes driving.",
    process: "Agency registration, a right-to-work check, then a start date or a trial.",
    timing: "Peak seasons fill quickly. Outside those weeks, allow a few days to two weeks.",
    tips: ["Ask about the target rate before you start.", "Confirm boots, breaks, and how overtime is paid."],
  },
  "Care Assistant": {
    pay: `Care homes and home-care agencies often pay a little above the minimum, with enhancements for nights and weekends. ${minimumWage}`,
    experience: "Entry-level roles exist. You will usually need a willingness to complete the Care Certificate after you start.",
    qualifications: "A DBS check is standard. Employers usually arrange it. A care certificate or previous caring experience helps.",
    process: "Application, interview, references, and a DBS check before you work unsupervised.",
    timing: "Allow two to six weeks, mostly for the DBS and references.",
    tips: ["Never pay an agency a fee to place you in a care job.", "Ask whether travel between visits is paid."],
  },
  "Support Worker": {
    pay: `Similar to care work, sometimes higher in supported living. ${minimumWage}`,
    experience: "Some roles want experience with learning disabilities, autism, or mental health. Others train you.",
    qualifications: "DBS check. A full UK driving licence is required only when the advert says so.",
    process: "Interview, references, DBS, and sometimes a shadow shift.",
    timing: "Two to six weeks is typical.",
    tips: ["Read who the service supports before the interview.", "Ask about lone working and night cover."],
  },
  "Healthcare Assistant": {
    pay: `NHS and private hospitals publish bands or hourly rates on the advert. Agency HCA work is often higher hourly, without the same benefits. ${minimumWage}`,
    experience: "Hospitals often want some care experience. Care homes may hire at entry level.",
    qualifications: "DBS check. Care Certificate or previous care work strengthens an application. Clinical tasks need employer training.",
    process: "Application, interview, employment checks, and sometimes a numeracy or literacy check.",
    timing: "NHS checks can take several weeks. A private employer may be faster.",
    tips: ["NHS jobs are advertised on the official jobs.nhs.uk site.", "Do not pay anyone who offers to 'get you an NHS job'."],
  },
  Cleaner: {
    pay: `Often the legal minimum, paid hourly. ${minimumWage}`,
    experience: "Usually no formal experience. Reliability matters more than a CV.",
    qualifications: "None for most domestic or office cleaning. Some sites ask for a DBS check.",
    process: "Short application and a start date, often through an agency.",
    timing: "A few days to two weeks.",
    tips: ["Confirm the hours are real, not 'up to' a number you will not get.", "Ask who supplies products and equipment."],
  },
  "Kitchen Assistant": {
    pay: `Hourly, often near the minimum, with tips uncommon in this role. ${minimumWage}`,
    experience: "No experience is common. Kitchens look for punctual people who can work a busy shift.",
    qualifications: "A food safety certificate helps and some employers provide it. No general licence is required.",
    process: "A short chat or trial shift in the kitchen.",
    timing: "Often within a week if you can start quickly.",
    tips: ["Say which days and late finishes you can do.", "Ask whether the trial shift is paid. A lawful trial that is real work should be paid at least the minimum wage."],
  },
  "Hotel Staff": {
    pay: `Housekeeping and reception vary. Housekeeping is often near the minimum. Reception can pay more. ${minimumWage}`,
    experience: "Housekeeping often needs no experience. Reception may want customer-service experience.",
    qualifications: "None specific. A food hygiene certificate helps for food and beverage roles.",
    process: "Application and a short interview. Hotels sometimes use a trial shift.",
    timing: "One to three weeks, faster for housekeeping.",
    tips: ["Ask whether service charge is included in the wage or extra.", "Night and weekend hotels should say the shift pattern in the advert."],
  },
  "Retail Assistant": {
    pay: `Usually hourly, at or a little above the legal minimum. ${minimumWage}`,
    experience: "Shops hire people with no retail experience, especially for evenings and weekends.",
    qualifications: "None. You must be old enough for the products if the shop sells alcohol.",
    process: "Online application, a short interview, and sometimes a group assessment for larger chains.",
    timing: "One to three weeks.",
    tips: ["Give examples of helping a customer, even from outside retail.", "Ask for the contract and the real weekly hours."],
  },
  "Factory Operative": {
    pay: `Hourly production rates, sometimes above the minimum on shifts. ${minimumWage}`,
    experience: "Production lines often train new starters.",
    qualifications: "Safety boots. Specific machine tickets only if the advert asks.",
    process: "Agency signup or a direct application, then an induction before the line.",
    timing: "A few days to three weeks.",
    tips: ["Ask whether the role is temporary or a path to a permanent contract.", "Check how overtime is agreed."],
  },
  "Delivery Driver": {
    pay: `Van roles often pay hourly or per drop, and should still meet the minimum wage for the hours worked. ${minimumWage}`,
    experience: "Some courier firms take new drivers. Multi-drop experience helps.",
    qualifications: "A valid driving licence for the vehicle. Van work usually needs a full UK car licence. You insure the vehicle under the employer's or your own hire-and-reward policy. Do not start until that is clear.",
    process: "Licence check, application, and sometimes a paid trial route.",
    timing: "One to three weeks, plus any insurance or licence check.",
    tips: ["Ask who pays for fuel, insurance, and the van.", "Walk away from anyone who asks you to pay a large fee before the first shift."],
  },
  "Security Officer (SIA)": {
    pay: `Licensed security usually pays above the minimum. Door supervision can pay more for nights. ${minimumWage}`,
    experience: "A licence comes before the job. Sites may still want previous security or customer-facing experience.",
    qualifications: "An SIA licence for the type of work. The licence is issued by the Security Industry Authority after an approved course and checks. Budget for the official fee.",
    process: "Licence check, interview, then site induction.",
    timing: "The licence itself can take a few weeks. A job after that may be quicker.",
    tips: ["Check the licence type matches the work: guarding is not the same as door supervision.", "Apply through the official SIA service, not a copycat site."],
  },
  "Construction Labourer": {
    pay: `Site labouring is often above the minimum. Agency day rates vary by site. ${minimumWage}`,
    experience: "General labouring can be entry level. Skilled tickets are separate.",
    qualifications: "A CSCS card is commonly required to go on site. Employers or colleges explain which card matches labouring.",
    process: "Card check, agency registration, then a site start.",
    timing: "Once you have the card, work can be offered within days. Getting the card takes longer.",
    tips: ["Ask which card the site accepts before you pay for a course.", "Confirm boots, hours, and whether the site is reached by public transport."],
  },
  Administrator: {
    pay: "Office administrator salaries often sit above the minimum and are advertised as a yearly figure. A first UK admin role may still be close to that floor outside London.",
    experience: "Entry-level roles exist. Employers look for clear written English and basic software.",
    qualifications: "No universal licence. Confidence with email, spreadsheets, and a UK-style CV matters more.",
    process: "CV, a short interview, and sometimes a writing or spreadsheet task.",
    timing: "Two to six weeks.",
    tips: ["Lead the CV with tasks and results, not a photograph.", "Name the software you have actually used."],
  },
  "Office Assistant": {
    pay: "Similar to administrator roles, often a starting salary.",
    experience: "Designed for people earlier in office work. Reception or admin experience helps.",
    qualifications: "None specific.",
    process: "CV and interview. A short admin test is common.",
    timing: "Two to six weeks.",
    tips: ["Show you can write a clear email.", "Ask whether the role is hybrid, and how often you must be in the office."],
  },
  "Customer Service": {
    pay: "Contact centres publish hourly or yearly pay. Unsocial hours sometimes add an enhancement.",
    experience: "Many hire at entry level if your spoken English is clear.",
    qualifications: "None. Some regulated teams train you on their systems.",
    process: "Application, a phone or video interview, and sometimes a role-play.",
    timing: "One to four weeks.",
    tips: ["Practise explaining a problem you solved.", "Ask whether targets affect pay."],
  },
  Driver: {
    pay: `Depends on the vehicle. Car and small-van work should still meet the minimum wage. HGV work pays more and needs the right licence. ${minimumWage}`,
    experience: "Licence category matters more than years, though insurers may want experience for larger vehicles.",
    qualifications: "The correct UK driving licence. HGV and passenger work have extra tests. An employer must not ask you to drive a vehicle your licence does not cover.",
    process: "Licence and insurance check, then interview or assessment.",
    timing: "One to four weeks after the checks.",
    tips: ["Say which licence categories you hold.", "Do not hand over passport scans to a recruiter you have not verified."],
  },
  IT: {
    pay: "Junior support roles start above typical hourly work. Specialist and contract rates are higher and are set by the employer, not by SettlingIN.",
    experience: "Help-desk roles can be entry level. Engineering and cyber roles usually want evidence of skills or a degree.",
    qualifications: "A relevant degree, a portfolio, or certificates such as CompTIA or vendor courses. None of these is a legal licence to work in IT.",
    process: "CV, technical conversation, and sometimes a practical task.",
    timing: "Three to eight weeks for a permanent role.",
    tips: ["List tools you have used, with a short example.", "Recruiters in this field should not charge you a fee."],
  },
  Engineering: {
    pay: "Graduate and junior salaries are advertised as yearly figures. Chartered and contract engineers earn more.",
    experience: "Graduate schemes take new graduates. Other roles want project or site experience.",
    qualifications: "A relevant degree or apprenticeship. Some sites also want a CSCS card.",
    process: "CV, technical interview, and sometimes a task or assessment centre.",
    timing: "A month or more for permanent engineering roles.",
    tips: ["Translate overseas job titles into the UK equivalent.", "Bring examples of safety decisions, not only technical ones."],
  },
  Finance: {
    pay: "Accounts assistant roles have published salaries. Qualified accounting roles pay more.",
    experience: "Assistant roles can be part-qualified. Accountant titles usually need experience or a qualification in progress.",
    qualifications: "AAT, ACCA, CIMA, or ACA are the common UK paths. You do not need one of these for every finance-admin job.",
    process: "CV, interview, and sometimes a numerical test.",
    timing: "Three to eight weeks.",
    tips: ["State the qualification and whether you are part-qualified.", "Never pay a recruiter to submit your CV."],
  },
  Hospitality: {
    pay: `Hourly, often near the minimum, plus tips or service charge where the employer operates one. ${minimumWage}`,
    experience: "Many front-of-house and kitchen roles hire people new to the UK.",
    qualifications: "Food hygiene for kitchen work, often provided by the employer. Alcohol service has age rules.",
    process: "A conversation and often a trial shift.",
    timing: "Days to two weeks.",
    tips: ["Ask if the trial is paid.", "Confirm who receives the tips."],
  },
  "NHS Roles": {
    pay: "NHS pay uses national bands, published on the NHS employers pay pages and on each advert. Agency clinical work is priced separately.",
    experience: "Depends on the band. Healthcare support roles can be entry level. Registered roles need the professional registration.",
    qualifications: "Nurses, doctors, and other regulated professions must be registered with their UK regulator before they practise. Support roles usually need a DBS check rather than a professional register.",
    process: "Apply on the official NHS jobs site, then interview and employment checks.",
    timing: "Often several weeks because of checks.",
    tips: ["Use jobs.nhs.uk for NHS vacancies.", "A recruiter cannot sell you an NHS post. Registration is with the regulator, not with SettlingIN."],
  },
  Teaching: {
    pay: "State-school teacher pay uses published ranges. Teaching assistant pay is lower and is often hourly or a support salary.",
    experience: "Teaching assistants can start with classroom experience or transferable care experience. Qualified teacher roles need the relevant status.",
    qualifications: "A UK teaching qualification or recognised overseas status for qualified posts. Schools run a DBS check. Agency supply teaching still needs the right to work and the checks the school requires.",
    process: "Application, interview or lesson observation, and safeguarding checks.",
    timing: "A school term's hiring cycle, or faster for supply work once checks are done.",
    tips: ["Say which ages you have worked with.", "Safeguarding questions are part of a real school interview."],
  },
  "Skilled Trades": {
    pay: "Qualified electricians, plumbers, and similar trades usually earn well above the minimum. The rate depends on the ticket and the city.",
    experience: "Employers want evidence of the trade, not only a job title from another country.",
    qualifications: "UK-recognised qualifications or an assessment of an overseas qualification. Site work often needs a CSCS card. Electrical and gas work have specific competence rules.",
    process: "Proof of qualifications, interview, and sometimes a practical check.",
    timing: "Two to eight weeks, longer if a qualification must be mapped.",
    tips: ["Bring certificates to the first meeting.", "Ask which card or registration the employer needs before you book a course."],
  },
  "Graduate Jobs": {
    pay: "Graduate schemes publish a salary. It is usually above the minimum wage and is set by the employer.",
    experience: "A degree is the usual requirement. Work placements help. 'No experience' is rare for a formal scheme.",
    qualifications: "A bachelor degree, sometimes with a class or subject requirement.",
    process: "Online tests, a video interview, and an assessment centre.",
    timing: "Schemes recruit months ahead. A one-off graduate vacancy may take a month.",
    tips: ["Use the examples on the employer site, not a generic CV only.", "Note visa or right-to-work conditions on the scheme page."],
  },
  Apprenticeships: {
    pay: "Apprentices aged under 19, or 19 and over in the first year, must get at least the apprentice rate. From April 2026 that rate is £8 an hour. After that, the rate for their age applies.",
    experience: "Apprenticeships are designed for people learning the job. Entry requirements vary from GCSEs to a degree for higher apprenticeships.",
    qualifications: "The employer and the training provider set the entry rules. You should not pay the employer for a genuine apprenticeship.",
    process: "Find a vacancy on the official Find an apprenticeship service, then apply to the employer.",
    timing: "Depends on the start date of the programme.",
    tips: ["Start at the official GOV.UK apprenticeship search.", "A request to pay a large upfront fee is a warning sign."],
  },
  Other: {
    pay: minimumWage,
    experience: "Read the advert. 'No experience' should be stated there if it is true.",
    qualifications: "Only the advert and the regulator for that occupation can say what is required.",
    process: "A CV or application, a conversation, and a right-to-work check before you start.",
    timing: "From a few days for temporary work to a couple of months for a permanent role.",
    tips: ["Match the words in your CV to the advert.", "Keep copies of what you send, and do not pay a fee to be put forward."],
  },
};

export function guideFor(job: JobType, experience: ExperienceLevel): RoleGuide {
  const guide = guides[job];
  if (experience === "No Experience" || experience === "Entry Level") return guide;
  if (experience === "Professional") {
    return { ...guide, experience: `${guide.experience} For professional applications, agencies will ask for proof of the qualification and recent examples of the work.` };
  }
  return { ...guide, experience: `${guide.experience} Experienced applicants should put dates, duties, and results on a UK CV.` };
}

export const careerResources = [
  { title: "CV writing", body: "What UK employers expect in each section of a CV.", href: "https://nationalcareers.service.gov.uk/careers-advice/cv-sections" },
  { title: "Interview preparation", body: "How to prepare, and what a fair interview looks like.", href: "https://nationalcareers.service.gov.uk/careers-advice/interview-advice" },
  { title: "Workplace rights", body: "Contracts, pay, holidays, and where to get free help from Acas.", href: "https://www.acas.org.uk/advice" },
  { title: "Understanding payslips", body: "The lines a UK payslip must show.", href: "https://www.gov.uk/payslips" },
  { title: "National Insurance", body: "The number is free. Apply on GOV.UK.", href: "https://www.gov.uk/apply-national-insurance-number" },
  { title: "Tax codes", body: "What a tax code means, and how to query it with HMRC.", href: "https://www.gov.uk/tax-codes" },
  { title: "Avoiding recruitment scams", body: "How to report a fake job offer or a request for money.", href: "https://www.gov.uk/report-suspicious-emails-websites-phishing" },
  { title: "Right to work", body: "Who can work in the UK, and how employers check it.", href: "https://www.gov.uk/legal-right-work-uk" },
  { title: "Minimum wage", body: "The current legal hourly rates.", href: "https://www.gov.uk/national-minimum-wage-rates" },
  { title: "Apprenticeships", body: "The official search for apprenticeship vacancies.", href: "https://www.gov.uk/apply-apprenticeship" },
] as const;
