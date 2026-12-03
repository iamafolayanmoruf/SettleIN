import type { Guide } from "./types";

export const taxGuide: Guide = {
  slug: "tax-code",
  title: "UK Tax Guidance for Newcomers",
  excerpt: "Income Tax is usually taken before you are paid. 1257L is common, but your code can differ. Check it in the HMRC app.",
  category: "government",
  audiences: ["everyone", "worker", "student"],
  minutes: 8,
  updated: "2026-12-03",
  author: "SettlingIN Team",
  featured: false,
  popular: true,
  published: true,
  keywords: ["tax", "hmrc", "paye", "1257l", "tax code", "personal allowance", "payslip", "income tax"],
  imageUrl: "/marketing/guide-tax.jpg",
  sections: [
    {
      id: "hmrc",
      title: "What is HMRC?",
      paragraphs: [
        "HMRC is His Majesty’s Revenue and Customs, the UK department that collects tax. Almost everyone who works in the UK deals with it at some point.",
        "It collects Income Tax and National Insurance, sets tax codes, runs PAYE, processes many refunds, and issues National Insurance numbers. It also runs some benefits and other tax services.",
      ],
      links: [{ label: "HMRC on GOV.UK", href: "https://www.gov.uk/government/organisations/hm-revenue-customs" }],
    },
    {
      id: "income-tax",
      title: "What is Income Tax?",
      paragraphs: [
        "Income Tax helps fund public services, including the NHS, schools, roads, emergency services, and local councils.",
        "If you are employed, your employer usually takes Income Tax through PAYE, which means Pay As You Earn, before your salary is paid. You do not normally send a separate payment each month.",
      ],
    },
    {
      id: "allowance",
      title: "When you start paying Income Tax",
      paragraphs: [
        "You do not always pay Income Tax from the first pound. For the tax year 6 April 2026 to 5 April 2027, the standard Personal Allowance is £12,570. For most people, Income Tax is not charged on the first £12,570 of taxable income in that tax year. Income above that is taxed in bands.",
        "That figure is for the whole tax year, not for one week or one month. A busy month can still have tax taken if your expected yearly pay is above the allowance. If your income is above £100,000, the allowance is reduced, and it can fall to zero.",
      ],
      warning: "These are the published rates for this tax year. They can change, and your own record can differ. Check GOV.UK or your HMRC account before you rely on a number.",
      links: [{ label: "Current Income Tax rates", href: "https://www.gov.uk/income-tax-rates" }],
    },
    {
      id: "tax-year",
      title: "The UK tax year",
      paragraphs: ["The UK tax year runs from 6 April to 5 April the next year. Your tax is worked out on what you earn in that period, not on a calendar year."],
    },
    {
      id: "rates",
      title: "Income Tax rates in England, Wales, and Northern Ireland",
      paragraphs: [
        "These bands are for most employees in England, Wales, and Northern Ireland in the 2026 to 2027 tax year, if you have the standard Personal Allowance. Scotland uses different bands and rates.",
      ],
      checklist: [
        "Up to £12,570: 0%, the Personal Allowance",
        "£12,571 to £50,270: 20%, the basic rate",
        "£50,271 to £125,140: 40%, the higher rate",
        "Over £125,140: 45%, the additional rate",
        "If you live in Scotland, use the Scottish rates. They are not the same.",
      ],
      links: [
        { label: "Rates for England, Wales, and Northern Ireland", href: "https://www.gov.uk/income-tax-rates" },
        { label: "Scottish Income Tax", href: "https://www.gov.uk/scottish-income-tax" },
      ],
    },
    {
      id: "code",
      title: "What a tax code is",
      paragraphs: [
        "Your tax code tells your employer how much tax to take. HMRC issues it. You usually see it on your payslip, in your HMRC account, and on a P60 or P45.",
      ],
      links: [{ label: "Tax codes explained", href: "https://www.gov.uk/tax-codes" }],
    },
    {
      id: "common-codes",
      title: "Common tax codes",
      paragraphs: ["A code is a signal, not a verdict. These are the usual meanings. Yours can include extra letters."],
      checklist: [
        "1257L: the most common code. It usually means the standard Personal Allowance, often with one job or pension and no large adjustment.",
        "BR: all of the pay from that job is taxed at the basic rate. This often happens when the allowance is already used on another job or pension.",
        "D0: all of the pay from that job is taxed at the higher rate.",
        "D1: all of the pay from that job is taxed at the additional rate. This is used in more specialised, higher-income cases.",
        "0T: no Personal Allowance is applied to that job. This can happen when HMRC or the employer does not yet have enough information.",
        "NT: no Income Tax is taken from that income. HMRC uses this only in specific cases.",
        "A K code: items such as benefits or unpaid tax are larger than your allowances, so extra tax is collected through PAYE.",
      ],
    },
    {
      id: "emergency",
      title: "Emergency tax codes",
      paragraphs: [
        "Examples include 1257L W1, 1257L M1, and 1257L X. You can get one when you start a job and HMRC does not yet have your full details. The letters mean the employer is taxing that pay period on its own, rather than across the whole year.",
        "If the emergency code is still there after your details have been sent, check your HMRC account or contact HMRC. A forum cannot see the record.",
      ],
      tip: "An emergency code is not an accusation. It usually means the record is incomplete.",
    },
    {
      id: "wrong",
      title: "If the code looks wrong",
      paragraphs: ["Start with the record HMRC holds, not with a guess from someone else’s payslip."],
      checklist: [
        "Read the code on your payslip.",
        "Sign in to the HMRC app or your Personal Tax Account.",
        "Check that each job is listed correctly.",
        "Update details that are wrong.",
        "Contact HMRC if you still think the code needs a change.",
      ],
      tip: "If you have paid too much, HMRC may repay it once the record is corrected. A refund is not automatic, and SettlingIN cannot calculate it for you.",
      links: [
        { label: "Personal Tax Account", href: "https://www.gov.uk/personal-tax-account" },
        { label: "Contact HMRC", href: "https://www.gov.uk/contact-hmrc" },
      ],
    },
    {
      id: "app",
      title: "Download the HMRC app",
      paragraphs: [
        "The official HMRC app is the simplest place to see your own record after you start work. Download it from the link on GOV.UK, not from a message or a social-media advert.",
      ],
      checklist: [
        "View your National Insurance number",
        "Check your tax code",
        "See Income Tax information",
        "Follow a refund where one is shown",
        "Update personal details",
        "Open your Personal Tax Account",
      ],
      links: [{ label: "Download the HMRC app", href: "https://www.gov.uk/guidance/download-the-hmrc-app" }],
    },
    {
      id: "tips",
      title: "Tips for newcomers",
      paragraphs: ["National Insurance is a separate line on the payslip. It can still be deducted when Income Tax is zero. Its own threshold is on GOV.UK."],
      checklist: [
        "Keep every payslip.",
        "Check the tax code when you start a job, and again after a few weeks.",
        "Tell HMRC when you change jobs if the new one does not appear.",
        "Tell HMRC if your name or address changes.",
        "Look at the account every few months, not only when something looks odd.",
      ],
    },
  ],
  faqs: [
    { question: "Why is tax taken from my first salary?", answer: "An employer has to operate PAYE. The first payslip sometimes uses a temporary or emergency code until HMRC has your details." },
    { question: "Can I get a tax refund?", answer: "You may, if you have paid more than the record says you should. HMRC issues it after the record is corrected or reviewed. SettlingIN cannot tell you the amount." },
    { question: "Where do I check my tax code?", answer: "On your payslip, in the HMRC app, and in your Personal Tax Account." },
    { question: "Do I pay tax if I earn below the Personal Allowance?", answer: "For most people, Income Tax is not due on income inside the standard Personal Allowance for the tax year. National Insurance is separate and can still apply. The allowance can also be reduced if your income is high, or used on another job." },
    { question: "Is National Insurance the same as Income Tax?", answer: "No. Both can leave a payslip. They are different charges, with different rules." },
  ],
  services: [
    { href: "https://www.gov.uk/personal-tax-account", title: "Personal Tax Account", body: "The official place to see your code." },
    { href: "https://www.gov.uk/guidance/download-the-hmrc-app", title: "HMRC app", body: "The official download page." },
    { href: "/contact", title: "Contact Support", body: "General guidance and the right official page." },
  ],
  closing: {
    title: "Need help?",
    body: "Support can explain a payslip in general terms and point you to HMRC. SettlingAI can explain what a code usually means. Neither can see your tax record, tell you the code is wrong, or work out a refund. That belongs with HMRC, or with an accountant if you want advice on your own figures.",
    actions: [
      { href: "/dashboard/assistant", label: "Ask SettlingAI" },
      { href: "/contact", label: "Contact Support" },
    ],
  },
};
