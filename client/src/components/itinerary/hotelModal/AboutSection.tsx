import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

type Block =
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; items: string[] };

const PROMO_SENTENCE_RE =
  /\s*(?:Don['’]t miss (?:the|your) chance|Book your stay|Reserve your room today|Elevate your stay|Experience the magic|Make your reservation today)[^.!?]*[.!?]?/gi;

const KNOWN_HEADINGS = new Set([
  "central location",
  "prime location",
  "great location",
  "ideal location",
  "convenient location",
  "cozy rooms",
  "modern rooms",
  "comfortable rooms",
  "spacious rooms",
  "stylish rooms",
  "accommodations",
  "dining",
  "dining options",
  "food and drink",
  "wellness",
  "wellness and leisure",
  "nearby attractions",
  "amenities",
  "facilities",
  "helpful staff",
  "friendly staff",
  "guest services",
  "property overview",
  "location",
]);

function cleanText(raw: string): string {
  return raw
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .replace(PROMO_SENTENCE_RE, "")
    .trim();
}

function parseDescriptionBlocks(rawHtmlOrText?: string): Block[] {
  if (!rawHtmlOrText?.trim()) return [];

  const blocks: Block[] = [];

  if (typeof window !== "undefined" && typeof DOMParser !== "undefined") {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtmlOrText, "text/html");

    const pushParagraphText = (text: string) => {
      const cleaned = cleanText(text);
      if (!cleaned) return;
      if (cleaned.length <= 56 && !cleaned.endsWith(".") && KNOWN_HEADINGS.has(cleaned.toLowerCase())) {
        blocks.push({ kind: "heading", text: cleaned });
      } else {
        blocks.push({ kind: "paragraph", text: cleaned });
      }
    };

    const walk = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = cleanText(node.textContent || "");
        if (text) blocks.push({ kind: "paragraph", text });
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();

      if (tag === "script" || tag === "style" || tag === "noscript") return;

      if (/^h[1-6]$/.test(tag)) {
        const t = cleanText(el.textContent || "");
        if (t) blocks.push({ kind: "heading", text: t });
        return;
      }

      if (tag === "ul" || tag === "ol") {
        const items = Array.from(el.querySelectorAll(":scope > li"))
          .map(li => cleanText(li.textContent || ""))
          .filter(Boolean);
        if (items.length > 0) blocks.push({ kind: "list", items });
        return;
      }

      if (tag === "p") {
        // Check if paragraph starts with a standalone <strong>/<b> heading followed by body text
        const firstChild = el.firstElementChild;
        if (
          firstChild &&
          (firstChild.tagName.toLowerCase() === "strong" || firstChild.tagName.toLowerCase() === "b")
        ) {
          const headText = cleanText(firstChild.textContent || "").replace(/:$/, "");
          const rest = cleanText((el.textContent || "").replace(firstChild.textContent || "", ""));
          if (headText && headText.length <= 60 && rest) {
            blocks.push({ kind: "heading", text: headText });
            pushParagraphText(rest);
            return;
          }
          if (headText && !rest) {
            blocks.push({ kind: "heading", text: headText });
            return;
          }
        }
        pushParagraphText(el.textContent || "");
        return;
      }

      if (tag === "div" || tag === "section" || tag === "article" || tag === "body") {
        const hasBlockChildren = Array.from(el.children).some(child =>
          /^(p|div|section|article|ul|ol|h[1-6]|br)$/i.test(child.tagName),
        );
        if (hasBlockChildren) {
          Array.from(el.childNodes).forEach(walk);
        } else {
          pushParagraphText(el.textContent || "");
        }
        return;
      }

      if (tag === "br") return;

      pushParagraphText(el.textContent || "");
    };

    walk(doc.body);
  } else {
    // SSR / non-DOM fallback: split by blank lines cleanly without breaking words
    const plain = rawHtmlOrText
      .replace(/<\/(p|div|li|h[1-6])>/gi, "\n\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, " ");
    plain
      .split(/\n{2,}/)
      .map(cleanText)
      .filter(Boolean)
      .forEach(text => {
        if (text.length <= 56 && !text.endsWith(".") && KNOWN_HEADINGS.has(text.toLowerCase())) {
          blocks.push({ kind: "heading", text });
        } else {
          blocks.push({ kind: "paragraph", text });
        }
      });
  }

  // Filter out pure promo blocks or duplicates
  const seen = new Set<string>();
  return blocks.filter(block => {
    if (block.kind === "list") return block.items.length > 0;
    const key = `${block.kind}:${block.text.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return block.text.length > 0;
  });
}

export function AboutSection({ descriptionHtml }: { descriptionHtml?: string }) {
  const [expanded, setExpanded] = useState(false);

  const blocks = useMemo(() => parseDescriptionBlocks(descriptionHtml), [descriptionHtml]);

  const totalChars = useMemo(
    () =>
      blocks.reduce((sum, b) => {
        if (b.kind === "list") return sum + b.items.join(" ").length;
        return sum + b.text.length;
      }, 0),
    [blocks],
  );

  if (blocks.length === 0) return null;

  const isLong = totalChars > 460 || blocks.length > 3;
  const visibleBlocks = !isLong || expanded ? blocks : blocks.slice(0, 3);

  return (
    <section id="section-overview" className="scroll-mt-28 border-b border-[#e4e2da] py-7">
      <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#171d1b]">
        About this stay
      </h2>

      <div className="mt-3.5 max-w-[66ch] space-y-3 text-[14.5px] leading-[1.65] text-[#2b3330]">
        {visibleBlocks.map((block, idx) => {
          if (block.kind === "heading") {
            return (
              <h3
                key={`h-${idx}`}
                className="pt-1 text-[14px] font-semibold tracking-[-0.01em] text-[#171d1b]"
              >
                {block.text}
              </h3>
            );
          }
          if (block.kind === "list") {
            return (
              <ul key={`l-${idx}`} className="list-disc space-y-1.5 pl-5 text-[14px] text-[#2b3330]">
                {block.items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            );
          }
          return <p key={`p-${idx}`}>{block.text}</p>;
        })}
      </div>

      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded(v => !v)}
          className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 text-[13.5px] font-semibold text-[#163a31] underline-offset-4 hover:underline"
        >
          <span>{expanded ? "Show less" : "Read more"}</span>
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      )}
    </section>
  );
}
