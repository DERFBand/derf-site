const URL_PATTERN = /https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"]/g;

/**
 * Split plain text into alternating text and URL segments.
 *
 * @param {string} text
 * @returns {Array<{ type: 'text' | 'url', value: string }>}
 */
export function plainTextLinkSegments(text) {
  if (!text) return [];
  const segments = [];
  let lastIndex = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index;
    if (start > lastIndex) {
      segments.push({ type: "text", value: text.slice(lastIndex, start) });
    }
    segments.push({ type: "url", value: match[0] });
    lastIndex = start + match[0].length;
  }
  if (lastIndex < text.length) {
    segments.push({ type: "text", value: text.slice(lastIndex) });
  }
  return segments;
}

const linkClassName =
  "font-semibold text-zinc-300 underline decoration-white/25 underline-offset-4 transition hover:text-white hover:decoration-white/40";

/**
 * Render plain text with http(s) URLs turned into external links.
 *
 * @param {{ text: string, className?: string, linkClassName?: string }} props
 */
export default function PlainTextWithLinks({
  text,
  className,
  linkClassName: linkClass = linkClassName,
}) {
  const segments = plainTextLinkSegments(text);
  if (!segments.length) return null;
  return (
    <p className={className}>
      {segments.map((segment) =>
        segment.type === "url" ? (
          <a
            key={`url-${segment.value}`}
            href={segment.value}
            target="_blank"
            rel="noreferrer"
            className={linkClass}
          >
            {segment.value}
          </a>
        ) : (
          <span key={`text-${segment.value}`}>{segment.value}</span>
        ),
      )}
    </p>
  );
}
