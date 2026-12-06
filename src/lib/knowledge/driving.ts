import type { Guide } from "./types";

export const drivingGuide: Guide = {
  slug: "driving-in-the-uk",
  title: "Driving in the UK: A Complete Guide for Newcomers",
  excerpt: "You may be able to drive on your current full licence for a while. The country that issued it decides, so read that official page before you book a lesson.",
  category: "driving",
  audiences: ["everyone", "worker", "family", "student"],
  minutes: 8,
  updated: "2026-12-03",
  author: "SettlingIN Team",
  featured: false,
  popular: true,
  published: true,
  keywords: ["driving", "licence", "provisional", "theory test", "practical test", "dvsa", "instructor", "highway code"],
  imageUrl: "/marketing/guide-drive.jpg",
  sections: [
    {
      id: "foreign-licence",
      title: "Can I drive on a foreign licence?",
      paragraphs: [
        "Often, yes, for a time. If you hold a full, valid licence from another country, you may be able to drive in Great Britain, which means England, Scotland, and Wales, after you become resident. How long, and whether you can exchange the licence without a test, depends on the country that issued it.",
        "Many newcomers can drive for up to 12 months after becoming resident. Licences from some countries can be exchanged for a UK licence. Others cannot, and you then need a UK provisional licence and both driving tests. Northern Ireland has its own rules.",
      ],
      warning: "Do not drive on a friend’s experience of their licence. Read the GOV.UK page for the country that issued yours before you get behind the wheel. You also need insurance.",
      links: [{ label: "Check your licence country", href: "https://www.gov.uk/driving-nongb-licence" }],
    },
    {
      id: "why-uk",
      title: "Why a UK licence helps",
      paragraphs: ["A full UK licence can make everyday life simpler once you are allowed to hold one. It is not required for every job, and it does not replace the right to work."],
      checklist: ["More roles that involve driving", "An easier commute where buses are thin", "Independence for shops, family, and shift work", "A widely accepted photo identity", "Hiring a car is often simpler", "Insurance can cost less over time, once you have a UK record. It is not guaranteed"],
    },
    {
      id: "provisional",
      title: "Step 1: Apply for a provisional licence",
      paragraphs: ["If you cannot exchange your licence, the first UK step is a provisional driving licence. You apply on GOV.UK. It is what lets you learn, take lessons, and book the tests."],
      checklist: ["Learn to drive on UK roads", "Take lessons with an instructor", "Book the theory test", "Book the practical test after the theory is passed"],
      tip: "While you are learning you must follow the provisional rules, including L plates and being with the right person. Those rules are on GOV.UK.",
      links: [{ label: "Apply for a provisional licence", href: "https://www.gov.uk/apply-first-provisional-driving-licence" }],
    },
    {
      id: "theory",
      title: "Step 2: Pass the theory test",
      paragraphs: [
        "You need a theory pass before the practical test. The car theory test has two parts, and you must pass both. The pass certificate currently lasts two years. If you have not passed the practical test in that time, you take the theory again.",
        "These marks are the ones published for the car test. Check GOV.UK before you book, in case they have changed.",
      ],
      checklist: ["Multiple choice: 50 questions on signs, rules, and safety. The pass mark is 43 out of 50.", "Hazard perception: video clips of developing hazards. The pass mark is 44 out of 75.", "Both parts must be passed.", "The pass certificate is valid for 2 years."],
      links: [{ label: "Book the theory test", href: "https://www.gov.uk/book-theory-test" }],
    },
    {
      id: "practice",
      title: "Revise before the theory test",
      paragraphs: ["Revise. The official DVSA Theory Test Kit is the practice tool the Driver and Vehicle Standards Agency points people to. It has practice questions, hazard clips, mock tests, and Highway Code material."],
      checklist: ["Use the official DVSA Theory Test Kit", "Read the Highway Code", "Do mock tests before the real one", "Learn the signs, not just the answers you remember"],
      links: [
        { label: "Official practice guidance", href: "https://www.gov.uk/theory-test/revision-and-practice" },
        { label: "The Highway Code", href: "https://www.gov.uk/guidance/the-highway-code" },
      ],
    },
    {
      id: "practical",
      title: "Step 3: Book the practical test",
      paragraphs: ["After the theory pass, you can book the practical test. An examiner watches you drive. They look at whether you can drive safely and independently, follow signs, park, reverse, and deal with an emergency stop if they ask for one. Part of the drive may follow a sat nav or road signs."],
      links: [{ label: "Book the practical test", href: "https://www.gov.uk/book-driving-test" }],
    },
    {
      id: "full",
      title: "After you pass",
      paragraphs: ["A pass gives you a full UK car licence for the category you were tested in. Learner restrictions for that category end. You still need insurance, and the car must be taxed and, where the law requires it, have a valid MOT."],
    },
    {
      id: "lessons",
      title: "Need driving lessons?",
      paragraphs: [
        "UK roads, roundabouts, and driving on the left take practice, even if you have driven for years. Contact SettlingIN support and say your city. The team can help you look for an instructor near you.",
        "Ask for the lesson type you need: a beginner course, a refresher, automatic or manual, or a shorter intensive block. A proper instructor is DVSA-approved and shows the price before you pay.",
      ],
      warning: "Do not pay a social-media instructor who will not show an ADI registration. SettlingIN does not sit the test for you.",
      links: [{ label: "Request driving lessons", href: "/driving-lessons" }],
    },
    {
      id: "tips",
      title: "Tips for newcomers",
      paragraphs: ["A few rules catch people who learned somewhere else."],
      checklist: ["Drive on the left.", "Wear a seatbelt.", "Follow the speed limit and the signs.", "Do not hold a phone while driving. A hands-free device is the only usual exception, and it is still a distraction.", "Insure the vehicle, tax it, and keep a valid MOT where one is required.", "Give yourself time for roundabouts and UK road markings."],
    },
  ],
  faqs: [
    { question: "Can I drive immediately after arriving?", answer: "Often yes, if the licence is full and valid and the GOV.UK rules for that country allow it. How long you can continue depends on where it was issued and whether it can be exchanged. Check that page before you drive." },
    { question: "Do I have to take a driving test?", answer: "Not everyone. Some licences can be exchanged. Others require the UK theory test and the practical test. The country list on GOV.UK is the answer, not a forum." },
    { question: "How can I improve my chances of passing?", answer: "Revise often, practise with a qualified instructor, use the official DVSA Theory Test Kit, learn the Highway Code, and sit mock tests before the exam." },
    { question: "Can SettlingIN say if my licence is valid?", answer: "No. That answer is on GOV.UK for the country that issued it. We can point you to the page and explain the usual order of steps." },
  ],
  services: [
    { href: "/driving-lessons", title: "Request lessons", body: "Tell SettlingIN your city and the kind of lesson you need." },
    { href: "/dashboard/assistant", title: "Ask SettlingAI", body: "The order of the tests. It will not judge your licence." },
    { href: "/knowledge/buses-and-trains", title: "Public transport", body: "For the months before you can drive." },
  ],
  closing: {
    title: "Need help?",
    body: "Support can explain the general licence process, the next step, and how to look for an instructor. SettlingAI can point you at the official pages. It cannot tell you that your country’s licence is valid, and it cannot name an instructor near you.",
    actions: [
      { href: "/dashboard/assistant", label: "Ask SettlingAI" },
      { href: "/contact", label: "Contact Support" },
    ],
  },
};
