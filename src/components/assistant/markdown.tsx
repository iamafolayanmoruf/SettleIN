function formatInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|\[[^\]]+\]\(\/[^)\s]+\))/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index} className="rounded bg-card px-1 py-0.5 text-[0.92em]">{part.slice(1, -1)}</code>;
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]+)\)$/);
    if (link) {
      const external = link[2].startsWith("http");
      return (
        <a key={index} href={link[2]} className="font-semibold text-primary underline underline-offset-2" {...(external ? { target: "_blank", rel: "noreferrer" } : {})}>
          {link[1]}
        </a>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

export function AssistantMarkdown({ content }: { content: string }) {
  const blocks = content.split(/\n{2,}/);
  return (
    <div className="grid gap-3 text-sm leading-6">
      {blocks.map((block, index) => {
        const lines = block.split("\n");
        if (lines.length === 1 && lines[0].startsWith("## ")) {
          return <h2 key={index} className="text-base font-semibold tracking-tight">{formatInline(lines[0].slice(3))}</h2>;
        }
        if (lines.every((line) => line.startsWith("- "))) {
          return (
            <ul key={index} className="grid list-disc gap-1 pl-5">
              {lines.map((line) => <li key={line}>{formatInline(line.slice(2))}</li>)}
            </ul>
          );
        }
        if (lines.every((line) => /^\d+\.\s/.test(line))) {
          return (
            <ol key={index} className="grid list-decimal gap-1 pl-5">
              {lines.map((line) => <li key={line}>{formatInline(line.replace(/^\d+\.\s/, ""))}</li>)}
            </ol>
          );
        }
        if (block.startsWith("```")) {
          const code = block.replace(/^```[a-z]*\n?/, "").replace(/```$/, "");
          return <pre key={index} className="overflow-x-auto rounded-2xl bg-card p-3 text-xs"><code>{code}</code></pre>;
        }
        return <p key={index}>{formatInline(block)}</p>;
      })}
    </div>
  );
}
