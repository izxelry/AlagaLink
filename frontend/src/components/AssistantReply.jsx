import "./AssistantReply.css";

function formatInline(text) {
  const parts = text.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/);

  return parts.map((part, index) => {
    if (index % 2 === 0) return part;

    return part.startsWith("**")
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : <em key={index}>{part.slice(1, -1)}</em>;
  });
}

function parseBlocks(text) {
  const blocks = [];
  let current;

  for (const line of text.trim().split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) {
      current = undefined;
      continue;
    }

    const heading = trimmed.match(/^#{1,6}\s+(.+)$/);
    if (heading) {
      blocks.push({ type: "heading", text: heading[1] });
      current = undefined;
      continue;
    }

    const item = trimmed.match(/^(?:([-*+•])|(\d{1,9})[.)])\s+(.+)$/);
    if (item) {
      const type = item[2] ? "ol" : "ul";
      if (current?.type !== type) {
        current = { type, start: item[2], items: [] };
        blocks.push(current);
      }
      current.items.push(item[3]);
      continue;
    }

    if (current?.items && /^\s/.test(line)) {
      current.items[current.items.length - 1] += "\n" + trimmed;
      continue;
    }

    if (current?.type !== "paragraph") {
      current = { type: "paragraph", lines: [] };
      blocks.push(current);
    }
    current.lines.push(trimmed);
  }

  return blocks;
}

export default function AssistantReply({ text }) {
  const blocks = parseBlocks(String(text ?? ""));

  return (
    <div className="assistant-reply">
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          return <h4 key={index}>{formatInline(block.text)}</h4>;
        }

        if (block.type === "paragraph") {
          return <p key={index}>{formatInline(block.lines.join("\n"))}</p>;
        }

        const List = block.type;
        return (
          <List key={index} start={block.start}>
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>{formatInline(item)}</li>
            ))}
          </List>
        );
      })}
    </div>
  );
}
