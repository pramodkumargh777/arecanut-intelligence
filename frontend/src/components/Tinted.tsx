/**
 * A sentence whose signed percentages carry the site's colours: a rise ("+75%") in green, a fall ("−17%") in red. For
 * copy that builds the figure into its wording, which differs by language; a figure on its own takes hold-up / hold-down.
 */
export function Tinted({ text }: { text: string }) {
  return <>{text.split(/([+−]\d[\d.,]*%)/).map((part, index) => index % 2 === 0 ? part
    : <span key={index} className={/[1-9]/.test(part) ? part.startsWith("+") ? "hold-up" : "hold-down" : undefined}>{part}</span>)}</>;
}
