/**
 * Small national flags for the import partners, drawn as SVG so they look the same everywhere (Windows shows flag
 * emoji as two letters). Simplified for a 20×14 slot: Sri Lanka's lion and Bhutan's dragon are reduced to shapes that
 * still read at that size. The country name always sits beside the flag, so the flag is decoration (aria-hidden).
 */
const FLAGS: Record<string, JSX.Element> = {
  Bangladesh: <><rect width="20" height="14" fill="#006a4e" /><circle cx="9" cy="7" r="4" fill="#f42a41" /></>,
  Indonesia: <><rect width="20" height="7" fill="#ce1126" /><rect y="7" width="20" height="7" fill="#fff" /></>,
  "Sri Lanka": <>
    <rect width="20" height="14" fill="#ffbe29" />
    <rect x="1" y="1" width="2.6" height="12" fill="#00534e" /><rect x="3.6" y="1" width="2.6" height="12" fill="#eb7400" />
    <rect x="7" y="1" width="12" height="12" fill="#8d153a" />
    <path d="M10 10.5V6.2c0-1.3 1-2.2 2.2-2.2h1.6c1.2 0 2.2.9 2.2 2.2v1.2l1-.6v3.7h-1.4V9h-3.6v1.5z" fill="#ffbe29" />
  </>,
  Myanmar: <>
    <rect width="20" height="4.7" fill="#fecb00" /><rect y="4.7" width="20" height="4.7" fill="#34b233" /><rect y="9.3" width="20" height="4.7" fill="#ea2839" />
    <path d="M10 2.4l1.35 4.15h4.36l-3.53 2.56 1.35 4.15L10 10.7l-3.53 2.56 1.35-4.15-3.53-2.56h4.36z" fill="#fff" />
  </>,
  Bhutan: <>
    <path d="M0 0h20L0 14z" fill="#ffd520" /><path d="M20 0v14H0z" fill="#ff4e12" />
    <path d="M4.5 10.5c2-1.2 3.4-.4 5-1.8s2.6-3 4.2-3.4 2.2.3 1.8 1.1-1.6.3-2.4 1.2-1.4 2.6-3.6 3.1-3.4.4-5-.2z" fill="#fff" />
  </>,
  UAE: <>
    <rect width="20" height="4.7" fill="#00732f" /><rect y="4.7" width="20" height="4.7" fill="#fff" /><rect y="9.3" width="20" height="4.7" fill="#000" />
    <rect width="5.5" height="14" fill="#ff0000" />
  </>,
};

export const hasFlag = (country: string) => country in FLAGS;

export function Flag({ country }: { country: string }) {
  const flag = FLAGS[country];
  return flag ? <svg className="flag" viewBox="0 0 20 14" width="20" height="14" aria-hidden="true" focusable="false">{flag}</svg> : null;
}
