export function stripRichText(value: string | null | undefined) {
  return (value ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function looksLikeHtml(value: string) {
  return /<\/?[a-z][\s\S]*>/i.test(value);
}

export function RichContent({
  html,
  className,
}: {
  html: string | null | undefined;
  className?: string;
}) {
  const value = (html ?? "").trim();
  if (!value) return null;
  if (looksLikeHtml(value)) {
    return <div className={className} dangerouslySetInnerHTML={{ __html: value }} />;
  }
  return (
    <div className={className}>
      {value.split(/\r?\n\s*\r?\n/).map((part, i) => (
        <p key={i}>{part}</p>
      ))}
    </div>
  );
}