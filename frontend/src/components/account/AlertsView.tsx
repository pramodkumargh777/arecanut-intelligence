import { Bell, BellOff, Pencil, Trash2 } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { ALERT_PRICE_MAX, ALERT_PRICE_MIN, type AccountAlert, type AlertType } from "../../../../shared/accounts";
import { addAlert, removeAlert, updateAlert, useAccount } from "../../services/account";
import { defineCopy, useLanguage } from "../../services/language";
import { track } from "../../services/track";
import { SelectField } from "../SelectPopover";
import { ACCOUNT_COPY } from "./accountCopy";
import { ConfirmDialog } from "./AccountDialog";
import { announce } from "./AccountHost";
import { Blank, Rates, rupees, Switch, Tool, TownAndVariety, useNames, type Run, type ViewProps } from "./parts";

const range = `₹${ALERT_PRICE_MIN.toLocaleString("en-IN")}`, rangeEnd = `₹${ALERT_PRICE_MAX.toLocaleString("en-IN")}`;
const COPY = defineCopy({
  en: {
    pending: "Messages are not sent yet", pendingText: "You can set and manage alerts now, but no email or phone notification goes out so far. “Reached” below shows when a source's latest rate meets your price.",
    none: "Set your first target price", noneHint: "Choose a town, a variety and the price you are waiting for. It is kept in your account on every device.",
    add: "Add alert", addTitle: "Add an alert", done: "Done", any: "Any cooperative", anyHint: "Best rate in any town", when: "When the rate is", above: "At or above", below: "At or below", price: "Price, ₹ per quintal",
    fault: `Enter a whole price from ${range} to ${rangeEnd}.`, have: "You already have this alert. Change its price in the list.",
    on: "On", off: "Paused", toggle: (name: string) => `Alert for ${name}`, email: "Email me once messages start", emailOn: "Email once messages start", edit: "Edit", save: "Save", remove: "Delete",
    editName: (name: string) => `Edit the alert for ${name}`, removeName: (name: string) => `Delete the alert for ${name}`, removeAsk: "Delete this alert?", removeText: (name: string, rule: string) => `${name}, ${rule}. It is removed from your account on every device.`,
    added: "Alert saved.", saved: "Alert updated.", removed: "Alert deleted.",
  },
  kn: {
    pending: "ಸಂದೇಶಗಳನ್ನು ಇನ್ನೂ ಕಳುಹಿಸುತ್ತಿಲ್ಲ", pendingText: "ಈಗ ಅಲರ್ಟ್ ಮಾಡಿ ನಿರ್ವಹಿಸಬಹುದು, ಆದರೆ ಸದ್ಯಕ್ಕೆ ಇಮೇಲ್ ಅಥವಾ ಫೋನ್ ಸೂಚನೆ ಬರುವುದಿಲ್ಲ. ಒಂದು ಮೂಲದ ಇತ್ತೀಚಿನ ದರ ನಿಮ್ಮ ದರಕ್ಕೆ ಹೊಂದಿದರೆ ಕೆಳಗೆ “ತಲುಪಿದೆ” ಎಂದು ಕಾಣುತ್ತದೆ.",
    none: "ನಿಮ್ಮ ಮೊದಲ ಗುರಿ ದರ ಇಡಿ", noneHint: "ಊರು, ತಳಿ ಮತ್ತು ನೀವು ಕಾಯುತ್ತಿರುವ ದರ ಆರಿಸಿ. ಅದು ನಿಮ್ಮ ಖಾತೆಯಲ್ಲಿ, ಎಲ್ಲ ಸಾಧನಗಳಲ್ಲೂ ಇರುತ್ತದೆ.",
    add: "ಅಲರ್ಟ್ ಸೇರಿಸಿ", addTitle: "ಅಲರ್ಟ್ ಸೇರಿಸಿ", done: "ಮುಗಿಯಿತು", any: "ಯಾವುದೇ ಸಹಕಾರಿ ಸಂಘ", anyHint: "ಯಾವುದೇ ಊರಿನ ಅತ್ಯುತ್ತಮ ದರ", when: "ದರ ಹೀಗಿದ್ದಾಗ", above: "ಇಷ್ಟು ಅಥವಾ ಹೆಚ್ಚು", below: "ಇಷ್ಟು ಅಥವಾ ಕಡಿಮೆ", price: "ದರ, ಕ್ವಿಂಟಾಲ್‌ಗೆ ₹",
    fault: `${range} ರಿಂದ ${rangeEnd} ವರೆಗಿನ ಪೂರ್ಣ ದರ ನಮೂದಿಸಿ.`, have: "ಈ ಅಲರ್ಟ್ ಈಗಾಗಲೇ ಇದೆ. ಪಟ್ಟಿಯಲ್ಲಿ ಅದರ ದರ ಬದಲಿಸಿ.",
    on: "ಆನ್", off: "ನಿಲ್ಲಿಸಿದೆ", toggle: (name: string) => `${name} ಅಲರ್ಟ್`, email: "ಸಂದೇಶ ಶುರುವಾದಾಗ ಇಮೇಲ್ ಮಾಡಿ", emailOn: "ಸಂದೇಶ ಶುರುವಾದಾಗ ಇಮೇಲ್", edit: "ಬದಲಿಸಿ", save: "ಉಳಿಸಿ", remove: "ಅಳಿಸಿ",
    editName: (name: string) => `${name} ಅಲರ್ಟ್ ಬದಲಿಸಿ`, removeName: (name: string) => `${name} ಅಲರ್ಟ್ ಅಳಿಸಿ`, removeAsk: "ಈ ಅಲರ್ಟ್ ಅಳಿಸಬೇಕೇ?", removeText: (name: string, rule: string) => `${name}, ${rule}. ಇದು ಎಲ್ಲ ಸಾಧನಗಳಲ್ಲೂ ನಿಮ್ಮ ಖಾತೆಯಿಂದ ಅಳಿಯುತ್ತದೆ.`,
    added: "ಅಲರ್ಟ್ ಉಳಿದಿದೆ.", saved: "ಅಲರ್ಟ್ ಬದಲಾಗಿದೆ.", removed: "ಅಲರ್ಟ್ ಅಳಿಸಲಾಗಿದೆ.",
  },
});

const validPrice = (value: string) => { const price = Number(value); return value.trim() !== "" && Number.isInteger(price) && price >= ALERT_PRICE_MIN && price <= ALERT_PRICE_MAX; };

function PriceField({ value, invalid, autoFocus, onChange }: { value: string; invalid: boolean; autoFocus?: boolean; onChange: (value: string) => void }) {
  const { language } = useLanguage();
  return <label className="filter-control"><span>{COPY[language].price}</span><input type="number" inputMode="numeric" step={1} autoFocus={autoFocus} aria-invalid={invalid || undefined} placeholder="45000" value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}

function AlertRow({ alert, run, busy, problem }: { alert: AccountAlert; run: Run; busy: boolean; problem: string }) {
  const { language } = useLanguage();
  const copy = COPY[language], names = useNames();
  const [draft, setDraft] = useState<{ price: string; email: boolean; asked?: boolean } | null>(null);
  const [removing, setRemoving] = useState(false);
  const above = alert.type === "at_or_above", rule = `${above ? copy.above : copy.below} ${rupees(alert.price)}`;
  const name = `${alert.market ? names.town(alert.market) : copy.any} · ${names.variety(alert.variety)}`;
  const fault = draft?.asked && !validPrice(draft.price);
  function save(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    if (!validPrice(draft.price)) return setDraft({ ...draft, asked: true });
    void run(() => updateAlert(alert.id, { price: Number(draft.price), channel: draft.email ? "email" : "site" })).then((done) => { if (done) { setDraft(null); announce({ text: copy.saved }); } });
  }
  return <li className={`account-row account-alert${alert.active ? "" : " is-paused"}`}>
    <div className="account-row-main"><h2>{alert.market ? names.town(alert.market) : copy.any}</h2>
      <p><strong>{names.variety(alert.variety)}</strong><span>{alert.market ? names.district(alert.market) : copy.anyHint}</span></p></div>
    <p className="account-rule"><span>{above ? copy.above : copy.below}</span><strong>{rupees(alert.price)}</strong>{alert.channel === "email" && <span>{copy.emailOn}</span>}</p>
    {alert.market ? <Rates item={{ market: alert.market, variety: alert.variety }} reaches={alert.active ? (price) => above ? price >= alert.price : price <= alert.price : undefined} /> : <span className="account-rates" aria-hidden="true" />}
    <div className="account-row-tools">
      <Switch on={alert.active} label={copy.toggle(name)} text={alert.active ? copy.on : copy.off} onChange={(active) => void run(() => updateAlert(alert.id, { active }))} />
      <Tool label={copy.editName(name)} tip={copy.edit} onClick={() => setDraft(draft ? null : { price: String(alert.price), email: alert.channel === "email" })}><Pencil size={16} aria-hidden="true" /></Tool>
      <Tool label={copy.removeName(name)} tip={copy.remove} danger onClick={() => setRemoving(true)}><Trash2 size={16} aria-hidden="true" /></Tool>
    </div>
    {draft && <form className="account-row-edit" onSubmit={save} noValidate><div className="account-form">
      <PriceField autoFocus value={draft.price} invalid={Boolean(fault)} onChange={(price) => setDraft({ ...draft, price })} />
      <label className="account-check"><input type="checkbox" checked={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.checked })} /><span>{copy.email}</span></label>
      <div className="account-form-actions"><button className="button-primary" aria-disabled={busy || undefined}>{copy.save}</button>
        <button type="button" className="button-secondary" onClick={() => setDraft(null)}>{ACCOUNT_COPY[language].cancel}</button></div></div>
      <p className="account-fault" role="alert">{fault ? copy.fault : ""}</p></form>}
    {removing && <ConfirmDialog title={copy.removeAsk} text={copy.removeText(name, rule.toLowerCase())} confirm={copy.remove} busy={busy} problem={problem} onClose={() => setRemoving(false)}
      onConfirm={() => void run(() => removeAlert(alert.id)).then((done) => { if (done) announce({ text: copy.removed }); })} />}
  </li>;
}

export function AlertsView({ run, busy, problem, adding, setAdding }: ViewProps) {
  const { language } = useLanguage();
  const copy = COPY[language];
  const { data: { alerts, markets } } = useAccount();
  const [market, setMarket] = useState(markets[0]?.market ?? ""), [variety, setVariety] = useState(markets[0]?.variety ?? "rashi");
  const [type, setType] = useState<AlertType>("at_or_above"), [price, setPrice] = useState(""), [asked, setAsked] = useState(false);
  const started = useRef(false);
  const have = alerts.some((alert) => (alert.market ?? "") === market && alert.variety === variety && alert.type === type);
  const badPrice = asked && !validPrice(price);
  function submit(event: FormEvent) {
    event.preventDefault();
    setAsked(true);
    if (have || !validPrice(price)) return;
    void run(() => addAlert({ market: market || null, variety, type, price: Number(price) })).then((done) => { if (done) { setPrice(""); setAsked(false); started.current = false; setAdding(false); announce({ text: copy.added }); } });
  }
  return <>
    <div className="account-pending" role="note"><BellOff size={18} aria-hidden="true" /><p><strong>{copy.pending}</strong><span>{copy.pendingText}</span></p></div>
    {!alerts.length && <Blank icon={<Bell size={24} />} title={copy.none}>{copy.noneHint}</Blank>}
    {(adding || !alerts.length) && <section className="panel account-compose" id="account-compose"><h2>{copy.addTitle}</h2>
      <form className="account-form" noValidate onSubmit={submit} onFocus={() => { if (!started.current) { started.current = true; track("alert_setup_started"); } }}>
        <TownAndVariety market={market} variety={variety} anyLabel={copy.any} onMarket={setMarket} onVariety={setVariety} />
        <SelectField label={copy.when} value={type} searchable={false} onChange={(value) => setType(value as AlertType)} options={[{ value: "at_or_above", label: copy.above }, { value: "at_or_below", label: copy.below }]} />
        <PriceField value={price} invalid={badPrice} onChange={setPrice} />
        <div className="account-form-actions"><button className="button-primary" aria-disabled={busy || have || undefined}>{copy.add}</button>
          {alerts.length > 0 && <button type="button" className="button-secondary" onClick={() => setAdding(false)}>{copy.done}</button>}</div>
      </form>
      <p className="account-fault" role="alert">{have ? copy.have : badPrice ? copy.fault : ""}</p></section>}
    {alerts.length > 0 && <section className="panel account-ledger"><ul className="account-list" aria-busy={busy}>{alerts.map((alert) => <AlertRow key={alert.id} alert={alert} run={run} busy={busy} problem={problem} />)}</ul></section>}
  </>;
}
