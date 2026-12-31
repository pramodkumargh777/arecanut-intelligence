import { useState } from "react";
import { AccountError, importFromDevice, useAccount } from "../../services/account";
import { offeredMarkets, type DeviceOffer } from "../../services/deviceImport";
import { defineCopy, useLanguage } from "../../services/language";
import { marketBySlug } from "../../services/markets";
import { VARIETIES } from "../../services/varieties";
import { ACCOUNT_COPY } from "./accountCopy";
import { AccountDialog } from "./AccountDialog";

const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;
const COPY = defineCopy({
  en: {
    title: "Add what's saved on this device?", lead: "Choose what to add to your account. Nothing on this device changes, and nothing already in your account is replaced.",
    towns: "Towns", mine: "My town", variety: "Variety to follow", alerts: "Price alerts", alert: (name: string, price: string) => `${name}, when it reaches ${price}`,
    kept: (name: string, account: string, device: string) => `${name}: your account keeps its alert at ${account}. This device keeps ${device}.`,
    add: "Add to my account", adding: "Adding…", no: "No, keep them on this device only",
  },
  kn: {
    title: "ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಿದ್ದನ್ನು ಸೇರಿಸಬೇಕೇ?", lead: "ಖಾತೆಗೆ ಸೇರಿಸಬೇಕಾದದ್ದನ್ನು ಆರಿಸಿ. ಈ ಸಾಧನದಲ್ಲಿ ಏನೂ ಬದಲಾಗುವುದಿಲ್ಲ; ಖಾತೆಯಲ್ಲಿ ಈಗಾಗಲೇ ಇರುವುದೂ ಬದಲಾಗುವುದಿಲ್ಲ.",
    towns: "ಊರುಗಳು", mine: "ನನ್ನ ಊರು", variety: "ಅನುಸರಿಸಬೇಕಾದ ತಳಿ", alerts: "ದರ ಅಲರ್ಟ್‌ಗಳು", alert: (name: string, price: string) => `${name}, ${price} ತಲುಪಿದಾಗ`,
    kept: (name: string, account: string, device: string) => `${name}: ಖಾತೆಯ ಅಲರ್ಟ್ ${account} ಹಾಗೆಯೇ ಇರುತ್ತದೆ. ಈ ಸಾಧನದಲ್ಲಿ ${device} ಉಳಿಯುತ್ತದೆ.`,
    add: "ನನ್ನ ಖಾತೆಗೆ ಸೇರಿಸಿ", adding: "ಸೇರಿಸಲಾಗುತ್ತಿದೆ…", no: "ಬೇಡ, ಈ ಸಾಧನದಲ್ಲಿ ಮಾತ್ರ ಇರಲಿ",
  },
});

/** Offers this device's towns and price watches to the account. Closing it any way is "no": the device keeps its own. */
export function ImportDialog({ offer, onDone }: { offer: DeviceOffer; onDone: (added: boolean) => void }) {
  const { language } = useLanguage();
  const copy = COPY[language], errors = ACCOUNT_COPY[language].errors;
  const { status } = useAccount();
  const [towns, setTowns] = useState(() => new Set(offer.towns.filter((town) => town.mine).map((town) => town.market)));
  const [alerts, setAlerts] = useState(() => new Set(offer.alerts.map((alert) => alert.variety)));
  const [variety, setVariety] = useState("rashi");
  const [state, setState] = useState<{ busy: boolean; error?: string }>({ busy: false });
  const nameOf = (key: string) => VARIETIES.find((item) => item.key === key)?.[language] ?? key;
  const toggle = (current: Set<string>, key: string) => { const next = new Set(current); if (!next.delete(key)) next.add(key); return next; };
  async function add() {
    setState({ busy: true });
    try {
      await importFromDevice({ markets: offeredMarkets([...towns], variety), alerts: offer.alerts.filter((alert) => alerts.has(alert.variety)) });
      onDone(true);
    } catch (error) { setState({ busy: false, error: errors[error instanceof AccountError ? error.kind : "failed"] }); }
  }
  if (status !== "signed-in") return null;
  return <AccountDialog title={copy.title} onClose={() => onDone(false)}>
    <p>{copy.lead}</p>
    {offer.towns.length > 0 && <fieldset className="account-checks"><legend>{copy.towns}</legend>
      {offer.towns.map(({ market, mine }) => <label key={market}><input type="checkbox" checked={towns.has(market)} onChange={() => setTowns((current) => toggle(current, market))} />
        <span>{marketBySlug(market)?.[language] ?? market}{mine && <small> · {copy.mine}</small>}</span></label>)}
      {/* A native select: the site's own picker opens behind a modal dialog. */}
      <label className="account-field"><span>{copy.variety}</span><select value={variety} onChange={(event) => setVariety(event.target.value)}>
        {VARIETIES.map((item) => <option key={item.key} value={item.key}>{item[language]}</option>)}</select></label>
    </fieldset>}
    {offer.alerts.length > 0 && <fieldset className="account-checks"><legend>{copy.alerts}</legend>
      {offer.alerts.map((alert) => <label key={alert.variety}><input type="checkbox" checked={alerts.has(alert.variety)} onChange={() => setAlerts((current) => toggle(current, alert.variety))} />
        <span>{copy.alert(nameOf(alert.variety), rupees(alert.price))}</span></label>)}
    </fieldset>}
    {offer.kept.map((item) => <p key={item.variety} className="account-fine">{copy.kept(nameOf(item.variety), rupees(item.account), rupees(item.device))}</p>)}
    {state.error && <p className="account-problem" role="alert">{state.error}</p>}
    <button type="button" className="button-primary account-wide" disabled={state.busy || !(towns.size + alerts.size)} onClick={() => void add()}>{state.busy ? copy.adding : copy.add}</button>
    <button type="button" className="account-later" onClick={() => onDone(false)}>{copy.no}</button>
  </AccountDialog>;
}
