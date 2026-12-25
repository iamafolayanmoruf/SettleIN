import type { Source } from "./types";

export type HelpAnswerParts = {
  quick: string;
  explanation: string;
  steps: string[];
  requirements: string[];
  tips: string[];
  mistakes: string[];
  resources: Source[];
  help: string[];
  related: string[];
};

const supportClose = [
  "## Still Need Help?",
  "",
  "Didn't find the answer you were looking for?",
  "",
  "Click [Open Support Ticket](/dashboard/support) to contact the SettlingIN support team. Include as much detail as possible, and our team will respond as soon as possible.",
].join("\n");

function list(items: string[], ordered = false) {
  return items.map((item, index) => (ordered ? `${index + 1}. ${item}` : `- ${item}`)).join("\n");
}

export function formatHelpAnswer(parts: HelpAnswerParts) {
  const blocks = [
    "## Quick Answer",
    parts.quick.trim(),
    "## Detailed Explanation",
    parts.explanation.trim(),
  ];

  if (parts.steps.length > 0) {
    blocks.push("## Step-by-Step Guide", list(parts.steps, true));
  }
  if (parts.requirements.length > 0) {
    blocks.push("## Requirements", "You may need:", list(parts.requirements));
  }
  if (parts.tips.length > 0) {
    blocks.push("## Helpful Tips", list(parts.tips));
  }
  if (parts.mistakes.length > 0) {
    blocks.push("## Common Mistakes to Avoid", "Avoid these common mistakes:", list(parts.mistakes));
  }
  if (parts.resources.length > 0) {
    blocks.push(
      "## Official Resources",
      list(parts.resources.map((resource) => `[${resource.label}](${resource.href})`)),
    );
  }
  if (parts.help.length > 0) {
    blocks.push("## SettlingIn Can Help", list(parts.help));
  }
  if (parts.related.length > 0) {
    blocks.push("## Related Questions", "You may also want to know:", list(parts.related));
  }

  blocks.push(supportClose);
  return blocks.join("\n\n");
}

export function sentences(text: string) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function quickFrom(text: string) {
  return sentences(text).slice(0, 3).join(" ");
}

const requirementHints: { pattern: RegExp; label: string }[] = [
  { pattern: /\bpassport\b/i, label: "Passport" },
  { pattern: /\b(visa|evisa|share[- ]code)\b/i, label: "Valid visa, eVisa, or share code, if your status uses one" },
  { pattern: /\b(address|tenancy|proof of address)\b/i, label: "UK address details, when you have them" },
  { pattern: /\b(email)\b/i, label: "Email address" },
  { pattern: /\b(phone|sim|mobile)\b/i, label: "UK phone number, when a service asks for one" },
  { pattern: /\b(payment card|debit card|pay in the booking)\b/i, label: "Payment card, if the official service charges a fee" },
  { pattern: /\b(provisional)\b/i, label: "UK provisional driving licence" },
];

export function requirementsFrom(text: string) {
  return requirementHints.filter((item) => item.pattern.test(text)).map((item) => item.label);
}

export function tipsFrom(text: string) {
  const tips = sentences(text).filter((sentence) => /\b(check|compare|keep|read|confirm|double-check)\b/i.test(sentence));
  return [...new Set(tips)].slice(0, 4);
}

export function mistakesFrom(text: string) {
  const mistakes = sentences(text)
    .filter((sentence) => /^(do not|don't|never|ignore|avoid)\b/i.test(sentence))
    .map((sentence) => {
      const cleaned = sentence.replace(/^(do not|don't|never|ignore|avoid)\s+/i, "").replace(/\.$/, "");
      return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    });
  return [...new Set(mistakes)].slice(0, 4);
}

export function stepsFrom(text: string) {
  const actions = sentences(text).filter((sentence) =>
    /^(apply|book|register|find|check|compare|take|call|read|keep|confirm|generate|open|choose|ask|tell|use|start|study|wait)\b/i.test(sentence),
  );
  return actions.slice(0, 6);
}
