import { ArrowLeftRight, BookOpenText, ChartNoAxesCombined, Ellipsis, Hourglass, House, MapPin, MessageSquareText, TableProperties, UserRound, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * The menu's own icons for the main links: one drawing style, a solid shape over a lighter tone of the same colour.
 * Each link keeps one quiet colour (`--icon` in styles.css, with lighter values for dark). Bright red is left out,
 * because on this site it means a falling price. Links under "More tools" keep the plain line icons.
 */
/** Two on the 24 grid, as in every lucide icon, so lines weigh the same across the site. */
const line = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const tone = { opacity: .34 } as const;

const ART = new Map<LucideIcon, { name: string; art: ReactNode }>([
  [House, { name: "rates", art: <><path {...tone} d="M5 10.2 12 4.6l7 5.6V18a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" /><path {...line} d="m2.8 11.2 7.9-6.9a2 2 0 0 1 2.6 0l7.9 6.9" /><path d="M9.6 21v-4.6a2.4 2.4 0 0 1 4.8 0V21z" /></> }],
  [MapPin, { name: "town", art: <><path {...tone} d="M12 22.2c-.5 0-.9-.2-1.2-.5C8 19.1 4 14.7 4 10.2a8 8 0 0 1 16 0c0 4.5-4 8.9-6.8 11.5-.3.3-.7.5-1.2.5z" /><circle cx={12} cy={10.2} r={3.5} /></> }],
  [ArrowLeftRight, { name: "compare", art: <><path {...line} d="M4 7.7h15.5M15.7 3.9l3.8 3.8-3.8 3.8" /><path {...line} strokeOpacity={.42} d="M20 16.7H4.5M8.3 12.9l-3.8 3.8 3.8 3.8" /></> }],
  [Hourglass, { name: "sell", art: <><path {...tone} d="M6.5 3h11v3.6c0 2.3-1.5 3.8-3.5 5.4 2 1.6 3.5 3.1 3.5 5.4V21h-11v-3.6c0-2.3 1.5-3.8 3.5-5.4-2-1.6-3.5-3.1-3.5-5.4z" /><path {...line} d="M5.3 3h13.4M5.3 21h13.4" /><path d="M8.4 7.4h7.2c-.5 1.3-1.8 2.3-3.6 3.7-1.8-1.4-3.1-2.4-3.6-3.7zM8 20c0-2.3 2-3.5 4-5 2 1.5 4 2.7 4 5z" /></> }],
  [MessageSquareText, { name: "ask", art: <><path {...tone} d="M6.5 3h11A4.5 4.5 0 0 1 22 7.5v6a4.5 4.5 0 0 1-4.5 4.5H12l-4.4 3.7c-.6.5-1.6.1-1.6-.8V18A4.5 4.5 0 0 1 2 13.5v-6A4.5 4.5 0 0 1 6.5 3z" /><circle cx={7.5} cy={10.5} r={1.5} /><circle cx={12} cy={10.5} r={1.5} /><circle cx={16.5} cy={10.5} r={1.5} /></> }],
  [TableProperties, { name: "prices", art: <><path {...tone} d="M3 9.5h18V17a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 3 17z" /><path d="M6.5 3.5h11A3.5 3.5 0 0 1 21 7v2.5H3V7a3.5 3.5 0 0 1 3.5-3.5z" /><path {...line} d="M7 13.3h3M14 13.3h3M7 16.9h3M14 16.9h3" /></> }],
  [ChartNoAxesCombined, { name: "trends", art: <><g {...tone}><rect x={3} y={14} width={4.4} height={7.5} rx={1.4} /><rect x={9.8} y={11.5} width={4.4} height={10} rx={1.4} /><rect x={16.6} y={9} width={4.4} height={12.5} rx={1.4} /></g><path {...line} d="m3.5 9.5 5.3-4.3 4 2.6L20 2.8M15.8 2.6l4.3.1-.1 4.1" /></> }],
  [BookOpenText, { name: "guide", art: <><path {...tone} d="M12 6.3c2.3-1.7 5.3-2.3 8.6-2.1.8 0 1.4.7 1.4 1.4v11.7c0 .8-.7 1.4-1.5 1.4-3.3-.1-6.2.4-8.5 2.1z" /><path d="M12 6.3C9.7 4.6 6.7 4 3.4 4.2 2.6 4.2 2 4.9 2 5.6v11.7c0 .8.7 1.4 1.5 1.4 3.3-.1 6.2.4 8.5 2.1z" /></> }],
  [Ellipsis, { name: "more", art: <><rect x={3} y={3} width={8} height={8} rx={2.5} /><rect {...tone} x={13} y={3} width={8} height={8} rx={2.5} /><rect {...tone} x={3} y={13} width={8} height={8} rx={2.5} /><rect x={13} y={13} width={8} height={8} rx={2.5} /></> }],
  [UserRound, { name: "you", art: <><path {...tone} d="M12 14c4.6 0 8 2.7 8 6 0 .9-.7 1.5-1.6 1.5H5.6C4.7 21.5 4 20.9 4 20c0-3.3 3.4-6 8-6z" /><circle cx={12} cy={7.5} r={4.5} /></> }],
]);

/** In the menu at every width, and in the phone's bottom bar. Nothing for a link without its own drawing. */
export function MenuIcon({ of }: { of: LucideIcon }) {
  const found = ART.get(of);
  return found ? <svg className={`menu-art menu-art-${found.name}`} viewBox="0 0 24 24" width={24} height={24} fill="currentColor" aria-hidden="true">{found.art}</svg> : null;
}
