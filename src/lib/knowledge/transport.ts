import type { Guide } from "./types";

export const publicTransportGuide: Guide = {
  slug: "buses-and-trains",
  title: "Public Transport Guide: Getting Around the UK with Confidence",
  excerpt: "How buses, trains, and London travel work, how to pay, and where a Railcard can cut the fare if you are eligible.",
  category: "transport",
  audiences: ["everyone", "student", "worker", "family", "tourist"],
  minutes: 8,
  updated: "2026-12-03",
  author: "SettlingIN Team",
  featured: false,
  popular: true,
  published: true,
  keywords: ["bus", "train", "tram", "underground", "oyster", "contactless", "railcard", "google maps", "citymapper", "tfl"],
  imageUrl: "/marketing/guide-bus.jpg",
  sections: [
    {
      id: "why",
      title: "Why use public transport",
      paragraphs: [
        "Buses, trains, trams, and the Underground cover most towns and cities. For work, university, a shop, or a day in another city, they are often easier than owning a car.",
        "How good the service is depends on where you live. A city centre usually has more choice than a small village. Check the operator for your area before you rely on a last bus.",
      ],
      checklist: ["You do not need to own a car for many daily trips.", "Useful for a commute to work or university.", "You can pay by card, phone, or an app.", "A journey planner shows the route before you leave."],
    },
    {
      id: "bus",
      title: "Travelling by bus",
      paragraphs: [
        "Buses are the most common public transport outside the big stations. Local routes join homes with shops, schools, hospitals, stations, and workplaces.",
        "How you pay depends on the operator. Many take a contactless debit or credit card, Apple Pay, and Google Pay. Some still take cash, and a few want the exact fare. Others are cashless. Plenty of companies also sell a ticket in their own app before you board.",
      ],
      checklist: ["Contactless debit or credit card", "Apple Pay or Google Pay", "Cash, only where that operator still takes it", "A ticket bought in the operator’s app"],
    },
    {
      id: "bus-companies",
      title: "Major bus companies",
      paragraphs: ["The company on your route depends on the town. These are some of the larger names. Yours may be a local operator that is not on this list."],
      checklist: ["Arriva", "Stagecoach", "First Bus", "National Express West Midlands", "Go North East", "Go Ahead Group", "Metrobus", "Reading Buses", "Brighton & Hove Buses", "Lothian Buses, in Edinburgh", "Transdev", "Oxford Bus Company"],
      tip: "Download the app for the company that actually runs your route. A national name does not cover every street.",
    },
    {
      id: "bus-tips",
      title: "Tips for the bus",
      paragraphs: ["The first week is easier if the stop, the number, and the way you pay are decided before you leave the house."],
      checklist: ["Reach the stop a few minutes early.", "Raise your hand so the driver knows you want that bus.", "Press the stop button before your stop.", "Keep the ticket until you get off.", "Sit downstairs while you are still learning the route.", "Use the operator’s app for the ticket and for live updates, where they offer them."],
    },
    {
      id: "maps",
      title: "Planning the journey",
      paragraphs: [
        "Google Maps is a simple way to plan. Enter where you are going, choose public transport, and it can show the bus number, nearby stops, a scheduled or live arrival where that data exists, how long it may take, the walk, and another route if there is one.",
        "In some cities Citymapper adds more detail. Live times can still be wrong. If the bus matters, check the operator as well.",
      ],
    },
    {
      id: "train",
      title: "Travelling by train",
      paragraphs: ["Trains are often the fastest way between towns and cities. People use them for a commute, a campus, a work trip, a weekend away, and some airport journeys."],
      checklist: ["Avanti West Coast", "LNER", "Great Western Railway", "East Midlands Railway", "Northern", "CrossCountry", "Thameslink", "Southern", "South Western Railway", "Greater Anglia", "Chiltern Railways", "Transport for Wales", "ScotRail"],
      tip: "The operator depends on the route. National Rail shows which company runs the train you want.",
      links: [{ label: "National Rail", href: "https://www.nationalrail.co.uk" }],
    },
    {
      id: "tickets",
      title: "How to buy a train ticket",
      paragraphs: ["Buy before you travel when you can. A ticket on the day, or in the rush, is often the expensive one. On many London and South East routes you can also tap a contactless card where pay-as-you-go is offered."],
      checklist: ["Online or in a train company app", "Trainline or the National Rail site", "A ticket machine", "A ticket office, where the station still has one", "Contactless, where that route allows it"],
      warning: "SettlingIN will not invent today’s fare. The price you should trust is the one on the ticket screen before you pay.",
    },
    {
      id: "railcard",
      title: "Save money with a Railcard",
      paragraphs: [
        "A Railcard can cut the cost of train travel if you are eligible. Many Railcards take about one third off eligible fares. The 16–17 Saver is larger, about half price on eligible journeys. The discount does not apply to every ticket, and peak rules still exist.",
        "If you travel often, the card can pay for itself. Check the age, the proof, and the minimum fare before you buy.",
      ],
      checklist: ["16–17 Saver", "16–25 Railcard", "26–30 Railcard", "Senior Railcard", "Family & Friends Railcard", "Two Together Railcard", "Disabled Persons Railcard", "Veterans Railcard"],
      links: [{ label: "Check Railcards", href: "https://www.railcard.co.uk" }],
    },
    {
      id: "london",
      title: "London transport",
      paragraphs: [
        "In London the usual network is the Underground, buses, the Elizabeth line, the Overground, the DLR, and trams in parts of south London.",
        "You can tap a contactless bank card, Apple Pay, Google Pay, or an Oyster card. Daily and weekly caps can limit what you pay if you keep using the same card or the same Oyster. Mixing cards can split the cap.",
      ],
      tip: "You do not have to buy an Oyster card. A contactless card or a phone is enough for most people. Use one of them for the week.",
      links: [{ label: "Transport for London", href: "https://tfl.gov.uk" }],
    },
    {
      id: "tips",
      title: "Tips for newcomers",
      paragraphs: ["A few habits keep the first month cheaper and less stressful."],
      checklist: ["Travel outside the peak if your day can flex. Some train fares are higher then.", "Download the local bus company’s app.", "Charge your phone if the ticket lives on it.", "Check for engineering works before a long train trip.", "Compare prices when you are going between cities."],
    },
    {
      id: "apps",
      title: "Apps that help",
      paragraphs: ["These are the usual tools. They plan a journey, sell a ticket, or show a disruption. They are not a promise that the bus will arrive."],
      checklist: ["Google Maps, for the everyday route", "Trainline, for train tickets", "National Rail, for times and engineering works", "Citymapper, in the cities it covers", "The local bus app, such as Arriva, Stagecoach, or First, if that is your operator"],
    },
  ],
  faqs: [
    { question: "Can I use my bank card to pay on buses?", answer: "Many operators take a contactless bank card, Apple Pay, and Google Pay. Some still take cash. A few do not. Check the operator where you live." },
    { question: "Do I need an Oyster card?", answer: "Only if you want one for London. Most residents and visitors tap a contactless card or a phone instead. Stay on the same card if you want the cap to work." },
    { question: "Is train travel expensive?", answer: "It can be, especially on the day and at peak times. Buying earlier, or using a Railcard you are eligible for, often costs less. Compare the fare before you buy." },
    { question: "Which travel app should I use?", answer: "Google Maps is enough for many daily trips. Trainline and National Rail are the useful ones for trains. For a live bus, also open the company that runs it." },
  ],
  services: [
    { href: "/dashboard/assistant", title: "Ask SettlingAI", body: "How to pay, and which Railcard rules to read. Live buses stay in the operator’s app." },
    { href: "/contact", title: "Contact Support", body: "If you want the choices for your area explained." },
    { href: "/knowledge/driving-in-the-uk", title: "Driving", body: "When a car, rather than a bus, is the question." },
  ],
  closing: {
    title: "Need more help?",
    body: "If you are unsure which bus, train, or ticket fits your area, support can walk through the choices. SettlingAI can explain payment, caps, and Railcards. For the bus to your workplace, or the cheapest fare this afternoon, use Google Maps or the operator, because those change.",
    actions: [
      { href: "/dashboard/assistant", label: "Ask SettlingAI" },
      { href: "/contact", label: "Contact Support" },
    ],
  },
};
