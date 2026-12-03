import type { Guide } from "./types";

const team = "SettlingIN Team";
const referral = "This is a referral link. SettlingIN may receive a reward if you join. The account or transfer stays with the provider, and approval depends on their checks.";

export const bankAccountGuide: Guide = {
  slug: "opening-a-bank-account",
  title: "Fast Bank Accounts to Open & Get Your UK Account Details in Minutes",
  excerpt: "Need a UK bank account quickly? Some banks let eligible people receive account details in the app after approval, so salary, rent, and everyday payments can start sooner.",
  category: "banking",
  audiences: ["everyone", "student", "worker"],
  minutes: 8,
  updated: "2026-12-03",
  author: team,
  featured: true,
  popular: true,
  published: true,
  keywords: ["bank", "revolut", "monzo", "lloyds", "barclays", "hsbc", "account", "salary", "direct debit"],
  imageUrl: "/marketing/guide-bank.jpg",
  sections: [
    {
      id: "welcome",
      title: "Welcome to banking in the UK",
      paragraphs: [
        "Opening a UK bank account is one of the first things you will need after arriving. It makes it easier to receive a salary, pay rent, pay bills, shop online, and manage your money.",
        "Many newer banks let eligible customers apply in a mobile app, without a branch visit. Every application still goes through identity and security checks. SettlingIN does not open the account and does not hold your money.",
      ],
      tip: "Start with the documents you already have: a passport, your visa or share code, and any proof of address. A UK phone number helps the bank reach you.",
    },
    {
      id: "quick-setup",
      title: "A quicker digital setup",
      paragraphs: [
        "If you want to try for UK account details without queueing in a branch, these two app-based accounts are a practical place to start. Neither is the best bank for everyone. Approval, features, and how fast the details appear depend on the provider.",
      ],
      offers: [
        {
          name: "Revolut",
          summary: "Revolut is a popular digital account for people who want a quick setup. Eligible customers can often finish the application in the app in minutes. Once approved, UK account details can appear without a branch visit.",
          points: ["A digital application in the app", "UK account details for eligible customers", "A debit card", "Spending insights", "International transfers and currency exchange", "Mobile banking"],
          href: "https://revolut.com/referral/?referral-code=moruf01!NOV2-26-AR-H1&geo-redirect",
          label: "Open Revolut Account",
          note: "Account approval and the features you see are subject to Revolut’s verification and eligibility checks. " + referral,
        },
        {
          name: "Monzo",
          summary: "Monzo is another digital-first bank with a simple app application. People often use it for spending notifications, budgeting, and a clear view of the account.",
          points: ["Mobile banking", "Spending notifications", "Budgeting tools", "Savings features", "A debit card"],
          href: "https://join.monzo.com/c/pdmqylls",
          label: "Open Monzo Account",
          note: "Approval depends on Monzo’s verification checks and eligibility. " + referral,
        },
      ],
    },
    {
      id: "other-banks",
      title: "Other UK banks",
      paragraphs: [
        "A high-street bank can suit you if you want a branch, a student account, or a name you already know. Each one sets its own fees, account types, and checks. Use the official site, and do not pay a stranger to apply for you.",
      ],
      cards: [
        { name: "Lloyds Bank", overview: "A high-street bank with branches across the UK and its own app. Often looked at for everyday current accounts and student accounts.", points: ["App and online banking", "Branches", "Student accounts for eligible courses", "UK payments in the app"], href: "https://www.lloydsbank.com" },
        { name: "Barclays", overview: "A large high-street bank. People choose it when they want branches as well as an app.", points: ["App and online banking", "Branches", "Student accounts", "Everyday UK payments"], href: "https://www.barclays.co.uk" },
        { name: "HSBC UK", overview: "Part of a global banking group. Useful to compare if you already bank with HSBC in another country. You still apply to HSBC UK under its own checks.", points: ["App and online banking", "Branches", "Student accounts", "International banking links, where your status allows"], href: "https://www.hsbc.co.uk" },
        { name: "NatWest", overview: "A high-street bank with a wide branch network and an app. Student accounts are part of the range.", points: ["App and online banking", "Branches", "Student accounts", "UK payments"], href: "https://www.natwest.com" },
        { name: "Santander UK", overview: "A high-street bank people compare for current accounts, student accounts, and branch access.", points: ["App and online banking", "Branches", "Student accounts", "UK payments"], href: "https://www.santander.co.uk" },
        { name: "Halifax", overview: "Part of the same group as Lloyds. Known for current accounts and savings, with branches and an app.", points: ["App and online banking", "Branches", "Student accounts", "Savings accounts"], href: "https://www.halifax.co.uk" },
        { name: "Starling Bank", overview: "An app-only bank. There is no branch to visit. People use it when they want the whole account on the phone, after approval.", points: ["App banking", "No branch network", "UK account details in the app if approved", "Spending controls"], href: "https://www.starlingbank.com" },
        { name: "Nationwide Building Society", overview: "A building society rather than a bank, with branches and an app. Known for current accounts and savings for its members.", points: ["App and online banking", "Branches", "Current accounts and savings", "Ask about student options"], href: "https://www.nationwide.co.uk" },
        { name: "TSB", overview: "A smaller high-street bank with branches and an app, aimed at everyday banking.", points: ["App and online banking", "Branches", "Current accounts", "UK payments"], href: "https://www.tsb.co.uk" },
        { name: "Metro Bank", overview: "Known for store branches, some with longer opening hours, plus an app.", points: ["App and online banking", "Store branches", "Current accounts", "In-person help at a store"], href: "https://www.metrobankonline.co.uk" },
        { name: "Virgin Money", overview: "Current accounts and savings, with an app and some branches. Student options are part of the range.", points: ["App and online banking", "Some branches", "Student accounts", "Savings"], href: "https://uk.virginmoney.com" },
        { name: "The Co-operative Bank", overview: "A high-street bank that talks about ethical banking. It has branches and an app.", points: ["App and online banking", "Branches", "Current accounts", "Everyday UK payments"], href: "https://www.co-operativebank.co.uk" },
      ],
    },
    {
      id: "why",
      title: "Why a UK account helps",
      paragraphs: ["You can live without one for a few days. It gets harder as soon as an employer, a landlord, or a bill wants a UK account in your name."],
      checklist: ["Receiving a salary", "Paying rent", "Paying bills", "Shopping online and in stores", "Building a financial history in your name", "Setting up Direct Debits", "Making faster UK payments"],
      warning: "No message from a bank should ask you to move your savings to a person to activate an account. Open the account yourself on the official app or site.",
    },
  ],
  faqs: [
    { question: "Can I open a bank account before arriving in the UK?", answer: "Some providers let you start an application from abroad. Many still want you in the UK, with a UK address, before the account opens. Check that bank’s own page. SettlingIN cannot tell you that you will be approved." },
    { question: "What documents might I need?", answer: "Often a passport, evidence of your visa or immigration status, and something that shows where you live. A university letter, tenancy, or employer letter is commonly used. The exact list is the bank’s." },
    { question: "Can international students open a UK bank account?", answer: "Many can, often with an enrolment letter and a term-time address. A student account is not automatic. The bank decides." },
    { question: "How long does approval usually take?", answer: "An app application can be approved in minutes, or it can take longer if the checks need more documents. A branch application can take days. Treat any time you see in an advert as a hope, not a promise." },
    { question: "Can I have more than one bank account?", answer: "Yes. People often keep more than one. Each application is checked on its own, and you should know the fees for each." },
  ],
  services: [
    { href: "/knowledge/sending-money", title: "Sending money", body: "Compare apps for transfers between home and the UK." },
    { href: "/dashboard/assistant", title: "Ask SettlingAI", body: "A plain explanation. It will not pick a bank for you." },
    { href: "/contact", title: "Contact Support", body: "A person, if you want the steps walked through." },
  ],
  closing: {
    title: "Need help deciding which bank is right for you?",
    body: "SettlingIN will not name a best bank. We can help you compare the checks, the documents, and whether you want an app or a branch.",
    actions: [
      { href: "/dashboard/assistant", label: "Ask SettlingAI" },
      { href: "/contact", label: "Contact Support" },
    ],
  },
};

export const moneyTransferGuide: Guide = {
  slug: "sending-money",
  title: "Best Apps for Sending Money Between Your Home Country and the UK",
  excerpt: "Newcomers often need to move money to the UK, or send money home. Compare trusted apps on the fee and the rate you see today, before you send.",
  category: "banking",
  audiences: ["everyone", "student", "worker", "family"],
  minutes: 7,
  updated: "2026-12-03",
  author: team,
  featured: true,
  popular: true,
  published: true,
  keywords: ["transfer", "lemfi", "africhange", "wise", "remitly", "worldremit", "western union", "moneygram", "exchange rate"],
  imageUrl: "",
  sections: [
    {
      id: "why-transfer",
      title: "Moving money across borders",
      paragraphs: [
        "You may need to bring money from home into the UK, or send money back to family. A reputable transfer app can be simpler than a cash bureau. It is not always cheaper.",
        "Fees and exchange rates change. Compare the amount the other person will receive before you confirm. SettlingIN does not hold the money and does not set the rate.",
      ],
      warning: "A rate in a guide is already out of date. Use the number in the app at the moment you send.",
    },
    {
      id: "featured-apps",
      title: "Two apps people use",
      paragraphs: ["These are starting points, not a ranking. Check that your country is supported, then compare the fee and the rate with another service."],
      offers: [
        {
          name: "LemFi",
          summary: "LemFi is a digital service many people use to send money internationally. Where your countries are supported, it can offer a mobile app, competitive rates, and transfers you track on the phone.",
          points: ["International transfers on supported routes", "Multi-currency support where it is available", "Rates shown in the app", "A mobile app", "Security checks before the money moves"],
          href: "https://referral.lemfi.com/SrPEPnDp74b",
          label: "Download LemFi",
          note: "Routes, limits, and rates depend on LemFi and the countries involved. " + referral,
        },
        {
          name: "Africhange",
          summary: "Africhange is a transfer platform for sending money across borders. It is built around a mobile app, with the rate and the route shown before you pay.",
          points: ["International transfers on supported routes", "Rates shown before you send", "A mobile app", "Checks on the sender and the recipient"],
          href: "https://africhange.onelink.me/0aHe/7ac2zes6",
          label: "Download Africhange",
          note: "Approval, corridors, and fees depend on Africhange. " + referral,
        },
      ],
    },
    {
      id: "other-services",
      title: "Other trusted services",
      paragraphs: ["These names have been used for international transfers for years. They still differ by country, speed, and price. Open the official app and compare the payout before you choose."],
      cards: [
        { name: "Wise", overview: "Known for showing the exchange rate and the fee before you send, often as a bank transfer rather than cash pickup.", points: ["App and website", "Rate and fee shown first", "Bank-to-bank on many routes"], href: "https://wise.com" },
        { name: "Remitly", overview: "Often used when you want a choice of speed, including cash pickup in some countries.", points: ["App", "Bank deposit or cash pickup, where offered", "The rate depends on the speed you choose"], href: "https://www.remitly.com" },
        { name: "WorldRemit", overview: "A mobile-first service for bank deposits, mobile money, and cash pickup on supported routes.", points: ["App", "Several payout methods", "Country list changes"], href: "https://www.worldremit.com" },
        { name: "Western Union", overview: "A long-running network with cash pickup in many places, as well as transfers in the app.", points: ["App, website, and agent locations", "Cash pickup widely offered", "Compare the fee. Cash can cost more"], href: "https://www.westernunion.com" },
        { name: "MoneyGram", overview: "Another large network for cash pickup and account transfers. Useful when the person at home wants cash.", points: ["App and agent locations", "Cash pickup", "Check the rate against an app-only service"], href: "https://www.moneygram.com" },
      ],
    },
    {
      id: "safety",
      title: "Tips for safe money transfers",
      paragraphs: ["The expensive mistake is sending to the wrong person, or to someone who created a false emergency."],
      checklist: ["Never send money to a stranger.", "Check the recipient’s name and account before you pay.", "Compare the exchange rate and the fee.", "Turn on two-factor authentication.", "Use an app you opened yourself, not a link from a message."],
      warning: "A transfer is difficult to reverse. If someone is rushing you, stop and call the person on a number you already know.",
    },
  ],
  faqs: [
    { question: "Which app offers the best exchange rate?", answer: "It changes by the hour and by the country. Open two or three apps and compare the amount the other person receives after fees. A guide cannot name a winner." },
    { question: "How long do transfers take?", answer: "Some arrive in minutes. Others take a few days, especially the first transfer, while the service checks who you are. The app should tell you the estimate before you pay." },
    { question: "Are there transfer limits?", answer: "Yes. Each service sets limits, and a new account is often lower than a long-standing one. The limit you see in the app is the one that applies." },
    { question: "Is my money protected?", answer: "Protection is not the same for every service, and it is not the same as money sitting in a UK bank account. Read that provider’s explanation of how funds are held before you send a large amount." },
    { question: "Which service should I choose?", answer: "The one that supports your two countries, shows the fee and the rate before you confirm, and pays out in the way the other person can actually receive." },
  ],
  services: [
    { href: "/knowledge/opening-a-bank-account", title: "Open a UK account", body: "Salary and rent are easier once the account is in your name." },
    { href: "/dashboard/assistant", title: "Ask SettlingAI", body: "Ask how to compare a rate. It will not invent today’s price." },
    { href: "/contact", title: "Contact Support", body: "If you want a person to look at the steps with you." },
  ],
  closing: {
    title: "Still have questions?",
    body: "If you need help understanding a transfer, the SettlingIN team can point you at the checks. We cannot see the live rate, and we do not move the money.",
    actions: [
      { href: "/dashboard/assistant", label: "Ask SettlingAI" },
      { href: "/contact", label: "Contact Support" },
    ],
  },
};
