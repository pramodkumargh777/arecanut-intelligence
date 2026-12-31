import { ArrowUpRight, FileText, Pencil, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { REPORT_NAME_MAX, type ReportPath, type SavedReport } from "../../../../shared/accounts";
import { calendarTodayIST } from "../../../../shared/dates";
import { removeReport, renameReport, useAccount } from "../../services/account";
import { COMMON } from "../../services/commonCopy";
import { DATE_PRESETS } from "../../services/insights";
import { defineCopy, formatDate, useLanguage } from "../../services/language";
import { reportHref } from "../../services/reports";
import { VARIETIES } from "../../services/varieties";
import { ACCOUNT_COPY } from "./accountCopy";
import { ConfirmDialog } from "./AccountDialog";
import { announce } from "./AccountHost";
import { Blank, Tool, type Run, type ViewProps } from "./parts";

const COPY = defineCopy({
  en: {
    pages: { "/prices": "Explore prices", "/compare": "Compare markets", "/analytics": "Price trends", "/overview": "Overview" } as Record<ReportPath, string>,
    none: "Keep a view you come back to", noneHint: "Open a prices page, set the filters you want and choose “Save this view”.", explore: "Explore prices",
    head: { report: "Report", covers: "Covers", period: "Period", updated: "Last updated" }, allVarieties: "All varieties", latest: "Latest reports", from: (date: string) => `From ${date}`, to: (date: string) => `Until ${date}`,
    name: "Report name", rename: "Rename", save: "Save", open: "Open", remove: "Delete", openName: (name: string) => `Open ${name}`, renameName: (name: string) => `Rename ${name}`, removeName: (name: string) => `Delete ${name}`,
    removeAsk: "Delete this report?", removeText: (name: string) => `“${name}” is removed from your account on every device. The prices themselves are not affected.`, renamed: "Report renamed.", removed: "Report deleted.",
  },
  kn: {
    pages: { "/prices": "ಮಾರುಕಟ್ಟೆ ದರಗಳು", "/compare": "ಮಾರುಕಟ್ಟೆ ಹೋಲಿಕೆ", "/analytics": "ದರ ಪ್ರವೃತ್ತಿ", "/overview": "ಸಮಗ್ರ ನೋಟ" } as Record<ReportPath, string>,
    none: "ಮತ್ತೆ ಮತ್ತೆ ನೋಡುವ ನೋಟ ಉಳಿಸಿ", noneHint: "ದರಗಳ ಪುಟ ತೆರೆದು, ಬೇಕಾದ ಫಿಲ್ಟರ್ ಆರಿಸಿ “ಈ ನೋಟ ಉಳಿಸಿ” ಒತ್ತಿ.", explore: "ಮಾರುಕಟ್ಟೆ ದರಗಳು",
    head: { report: "ವರದಿ", covers: "ಏನಿದೆ", period: "ಅವಧಿ", updated: "ಕೊನೆಯ ಬದಲಾವಣೆ" }, allVarieties: "ಎಲ್ಲ ತಳಿಗಳು", latest: "ಇತ್ತೀಚಿನ ವರದಿಗಳು", from: (date: string) => `${date} ರಿಂದ`, to: (date: string) => `${date} ವರೆಗೆ`,
    name: "ವರದಿಯ ಹೆಸರು", rename: "ಹೆಸರು ಬದಲಿಸಿ", save: "ಉಳಿಸಿ", open: "ತೆರೆಯಿರಿ", remove: "ಅಳಿಸಿ", openName: (name: string) => `${name} ತೆರೆಯಿರಿ`, renameName: (name: string) => `${name} ಹೆಸರು ಬದಲಿಸಿ`, removeName: (name: string) => `${name} ಅಳಿಸಿ`,
    removeAsk: "ಈ ವರದಿ ಅಳಿಸಬೇಕೇ?", removeText: (name: string) => `“${name}” ಎಲ್ಲ ಸಾಧನಗಳಲ್ಲೂ ನಿಮ್ಮ ಖಾತೆಯಿಂದ ಅಳಿಯುತ್ತದೆ. ದರಗಳಿಗೆ ಏನೂ ಆಗುವುದಿಲ್ಲ.`, renamed: "ವರದಿಯ ಹೆಸರು ಬದಲಾಗಿದೆ.", removed: "ವರದಿ ಅಳಿಸಲಾಗಿದೆ.",
  },
});

function ReportRow({ report, run, busy, problem }: { report: SavedReport; run: Run; busy: boolean; problem: string }) {
  const { language } = useLanguage();
  const copy = COPY[language];
  const [name, setName] = useState<string | null>(null), [removing, setRemoving] = useState(false);
  const { params } = report, href = reportHref(report, calendarTodayIST());
  // The saved label is the source's own ("CHALI"); show the name the rest of the site uses where one is known.
  const variety = params.variety && (VARIETIES.find((item) => (item.labels[params.feed as keyof typeof item.labels] ?? []).includes(params.variety))?.[language] ?? params.variety);
  const source = params.feed === "official" ? "APMC" : params.feed?.toUpperCase();
  const covers = [source, params.branch, params.market, params.district, params.search, params.grade].filter(Boolean).join(" · ");
  const preset = DATE_PRESETS.find((option) => option.value === params.period && option.value !== "custom")?.value;
  const day = (value: string) => formatDate(value, language);
  const period = preset ? COMMON[language].datePresets[preset] : params.date ? day(params.date) : params.from && params.to ? `${day(params.from)} – ${day(params.to)}` : params.from ? copy.from(day(params.from)) : params.to ? copy.to(day(params.to)) : copy.latest;
  function rename(event: FormEvent) {
    event.preventDefault();
    const next = name?.trim();
    if (next) void run(() => renameReport(report.id, next)).then((done) => { if (done) { setName(null); announce({ text: copy.renamed }); } });
  }
  return <li className="account-row account-report">
    <div className="account-row-main"><h2><Link to={href}>{report.name}</Link></h2><p><span>{copy.pages[report.path]}</span></p></div>
    <p className="account-cell" data-label={copy.head.covers}><strong>{variety ?? copy.allVarieties}</strong>{covers && <span>{covers}</span>}</p>
    <p className="account-cell" data-label={copy.head.period}><span>{period}</span></p>
    <p className="account-cell" data-label={copy.head.updated}><time dateTime={report.updated_at}>{day(report.updated_at.slice(0, 10))}</time></p>
    <div className="account-row-tools">
      <Tool label={copy.renameName(report.name)} tip={copy.rename} onClick={() => setName(name === null ? report.name : null)}><Pencil size={16} aria-hidden="true" /></Tool>
      <Link className="account-tool" to={href} aria-label={copy.openName(report.name)} data-tip={copy.open}><ArrowUpRight size={16} aria-hidden="true" /></Link>
      <Tool label={copy.removeName(report.name)} tip={copy.remove} danger onClick={() => setRemoving(true)}><Trash2 size={16} aria-hidden="true" /></Tool>
    </div>
    {name !== null && <form className="account-row-edit" onSubmit={rename}><div className="account-form">
      <label className="filter-control"><span>{copy.name}</span><input autoFocus required maxLength={REPORT_NAME_MAX} value={name} onChange={(event) => setName(event.target.value)} /></label>
      <div className="account-form-actions"><button className="button-primary" aria-disabled={busy || undefined}>{copy.save}</button><button type="button" className="button-secondary" onClick={() => setName(null)}>{ACCOUNT_COPY[language].cancel}</button></div></div></form>}
    {removing && <ConfirmDialog title={copy.removeAsk} text={copy.removeText(report.name)} confirm={copy.remove} busy={busy} problem={problem} onClose={() => setRemoving(false)}
      onConfirm={() => void run(() => removeReport(report.id)).then((done) => { if (done) announce({ text: copy.removed }); })} />}
  </li>;
}

export function ReportsView({ run, busy, problem }: ViewProps) {
  const { language } = useLanguage();
  const copy = COPY[language];
  const { data: { reports } } = useAccount();
  if (!reports.length) return <Blank icon={<FileText size={24} />} title={copy.none}>{copy.noneHint}<Link className="button-primary" to="/prices">{copy.explore}</Link></Blank>;
  return <section className="panel account-ledger">
    <div className="account-ledger-head account-report-head" aria-hidden="true">{Object.values(copy.head).map((label) => <span key={label}>{label}</span>)}</div>
    <ul className="account-list" aria-busy={busy}>{reports.map((report) => <ReportRow key={report.id} report={report} run={run} busy={busy} problem={problem} />)}</ul></section>;
}
