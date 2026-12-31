import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { deleteAccount, signOut, useAccount } from "../../services/account";
import { deviceOffer } from "../../services/deviceImport";
import { defineCopy, formatDate, LanguageToggle, useLanguage } from "../../services/language";
import { MARKET_PLACES } from "../../services/markets";
import { setMyTown, useMyTown } from "../../services/myTown";
import { setTheme, useTheme, type Theme } from "../../services/theme";
import { SelectPopover } from "../SelectPopover";
import { ACCOUNT_COPY } from "./accountCopy";
import { ConfirmDialog } from "./AccountDialog";
import { Avatar } from "./AccountEntry";
import { OFFER_IMPORT_EVENT } from "./AccountHost";
import type { ViewProps } from "./parts";

const COPY = defineCopy({
  en: {
    profile: "Profile", fromGoogle: "Your name, email and photo come from Google and refresh each time you sign in.", provider: "Signed in with Google", since: (date: string) => `Account created ${date}`,
    preferences: "On this device", preferencesText: "These stay on this device and work without an account.", language: "Language", theme: "Appearance", light: "Light", dark: "Dark", town: "My town", noTown: "Not set", townHint: "Its rates open first on the home page.",
    device: "Bring in what's saved here", deviceText: "Add this device's towns and price watches to your account. Nothing already in your account is replaced.", deviceButton: "Choose what to add",
    stored: "Your data", storedText: "What your account holds, and nothing more.", storedItems: ["Your name, email address, profile photo link and Google account number, from Google.", "When you created the account and last signed in, and a sign-in record for each device for up to 30 days after its last use.", "The markets, alerts and reports you save."],
    notStored: "We never see your Google password, and we do not ask Google for anything else.",
    session: "Sign out", sessionText: "Ends the session on this device. Your other devices stay signed in.",
    remove: "Delete account", removeText: "Permanently deletes your details, markets, alerts, saved reports and every signed-in session. My town and anything else saved on this device stay on the device.",
    removeStart: "Delete my account", removeConfirm: "Yes, delete everything", removeAsk: "Delete your account?", removeWarn: "Everything saved in it is deleted now, on every device. This cannot be undone.",
  },
  kn: {
    profile: "ನಿಮ್ಮ ವಿವರ", fromGoogle: "ಹೆಸರು, ಇಮೇಲ್ ಮತ್ತು ಫೋಟೋ Google ನಿಂದ ಬರುತ್ತವೆ; ಪ್ರತಿ ಸೈನ್ ಇನ್‌ನಲ್ಲಿ ಹೊಸದಾಗುತ್ತವೆ.", provider: "Google ಮೂಲಕ ಸೈನ್ ಇನ್", since: (date: string) => `ಖಾತೆ ತೆರೆದ ದಿನ ${date}`,
    preferences: "ಈ ಸಾಧನದಲ್ಲಿ", preferencesText: "ಇವು ಈ ಸಾಧನದಲ್ಲಿ ಮಾತ್ರ ಇರುತ್ತವೆ; ಖಾತೆ ಇಲ್ಲದೆಯೂ ಕೆಲಸ ಮಾಡುತ್ತವೆ.", language: "ಭಾಷೆ", theme: "ಬಣ್ಣ", light: "ತಿಳಿ", dark: "ಗಾಢ", town: "ನನ್ನ ಊರು", noTown: "ಆರಿಸಿಲ್ಲ", townHint: "ಮುಖಪುಟದಲ್ಲಿ ಮೊದಲು ಈ ಊರಿನ ದರ ಕಾಣುತ್ತದೆ.",
    device: "ಇಲ್ಲಿ ಉಳಿಸಿದ್ದನ್ನು ಸೇರಿಸಿ", deviceText: "ಈ ಸಾಧನದ ಊರು ಮತ್ತು ದರ ಅಲರ್ಟ್‌ಗಳನ್ನು ಖಾತೆಗೆ ಸೇರಿಸಿ. ಖಾತೆಯಲ್ಲಿ ಈಗಾಗಲೇ ಇರುವುದು ಬದಲಾಗುವುದಿಲ್ಲ.", deviceButton: "ಸೇರಿಸಬೇಕಾದದ್ದನ್ನು ಆರಿಸಿ",
    stored: "ನಿಮ್ಮ ಮಾಹಿತಿ", storedText: "ನಿಮ್ಮ ಖಾತೆಯಲ್ಲಿ ಇರುವುದು ಇಷ್ಟೇ.", storedItems: ["Google ನಿಂದ: ನಿಮ್ಮ ಹೆಸರು, ಇಮೇಲ್, ಫೋಟೋ ಕೊಂಡಿ ಮತ್ತು Google ಖಾತೆ ಸಂಖ್ಯೆ.", "ಖಾತೆ ತೆರೆದ ಮತ್ತು ಕೊನೆಯ ಸೈನ್ ಇನ್ ಸಮಯ; ಪ್ರತಿ ಸಾಧನದ ಸೈನ್ ಇನ್ ದಾಖಲೆ, ಕೊನೆಯ ಬಳಕೆಯ ನಂತರ ಗರಿಷ್ಠ 30 ದಿನ.", "ನೀವು ಉಳಿಸಿದ ಮಾರುಕಟ್ಟೆ, ಅಲರ್ಟ್ ಮತ್ತು ವರದಿಗಳು."],
    notStored: "ನಿಮ್ಮ Google ಪಾಸ್‌ವರ್ಡ್ ನಮಗೆ ಕಾಣುವುದಿಲ್ಲ. Google ನಿಂದ ಬೇರೆ ಏನನ್ನೂ ಕೇಳುವುದಿಲ್ಲ.",
    session: "ಸೈನ್ ಔಟ್", sessionText: "ಈ ಸಾಧನದಲ್ಲಿ ಮಾತ್ರ ಸೈನ್ ಔಟ್ ಆಗುತ್ತದೆ. ಬೇರೆ ಸಾಧನಗಳಲ್ಲಿ ಸೈನ್ ಇನ್ ಹಾಗೆಯೇ ಇರುತ್ತದೆ.",
    remove: "ಖಾತೆ ಅಳಿಸಿ", removeText: "ನಿಮ್ಮ ವಿವರ, ಮಾರುಕಟ್ಟೆಗಳು, ಅಲರ್ಟ್‌ಗಳು, ಉಳಿಸಿದ ವರದಿಗಳು ಮತ್ತು ಎಲ್ಲ ಸಾಧನಗಳ ಸೈನ್ ಇನ್ ಶಾಶ್ವತವಾಗಿ ಅಳಿಯುತ್ತವೆ. ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಿದ ನನ್ನ ಊರು ಮುಂತಾದವು ಹಾಗೆಯೇ ಇರುತ್ತವೆ.",
    removeStart: "ನನ್ನ ಖಾತೆ ಅಳಿಸಿ", removeConfirm: "ಹೌದು, ಎಲ್ಲವನ್ನೂ ಅಳಿಸಿ", removeAsk: "ನಿಮ್ಮ ಖಾತೆ ಅಳಿಸಬೇಕೇ?", removeWarn: "ಅದರಲ್ಲಿ ಉಳಿಸಿದ ಎಲ್ಲವೂ ಎಲ್ಲ ಸಾಧನಗಳಲ್ಲೂ ಈಗಲೇ ಅಳಿಯುತ್ತವೆ. ಮರಳಿ ಪಡೆಯಲಾಗುವುದಿಲ್ಲ.",
  },
});

function Group({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return <section className="account-setting"><div><h2>{title}</h2>{text && <p>{text}</p>}</div><div className="account-setting-body">{children}</div></section>;
}
function Choice({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <div className="account-choice"><p><strong>{label}</strong>{hint && <span>{hint}</span>}</p>{children}</div>;
}

export function SettingsView({ run, busy, problem }: ViewProps) {
  const { language } = useLanguage();
  const copy = COPY[language], shared = ACCOUNT_COPY[language];
  const { user, data } = useAccount();
  const theme = useTheme(), town = useMyTown();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  if (!user) return null;
  const offer = deviceOffer(data), hasOffer = offer.towns.length + offer.alerts.length > 0;
  const leave = (action: () => Promise<void>) => void run(action).then((done) => { if (done) navigate("/"); });
  return <div className="panel account-settings">
    <Group title={copy.profile} text={copy.fromGoogle}>
      <div className="account-identity"><Avatar px={56} /><p><strong>{user.name}</strong><span>{user.email}</span><span className="account-muted">{copy.provider} · {copy.since(formatDate(user.created_at.slice(0, 10), language))}</span></p></div>
    </Group>
    <Group title={copy.preferences} text={copy.preferencesText}>
      <Choice label={copy.language}><LanguageToggle /></Choice>
      <Choice label={copy.theme}><div className="language-toggle account-theme" role="group" aria-label={copy.theme}>{(["light", "dark"] as Theme[]).map((option) =>
        <button key={option} type="button" aria-pressed={theme === option} onClick={(event) => setTheme(option, event.currentTarget)}>{copy[option as "light" | "dark"]}</button>)}</div></Choice>
      <Choice label={copy.town} hint={copy.townHint}><SelectPopover value={town?.slug ?? ""} ariaLabel={copy.town} sheetTitle={copy.town} onChange={(slug) => setMyTown(slug || null)}
        options={[{ value: "", label: copy.noTown }, ...MARKET_PLACES.map((place) => ({ value: place.slug, label: place[language], hint: place.district[language], keywords: [place.en, place.kn, place.alias ?? ""] }))]} /></Choice>
    </Group>
    {hasOffer && <Group title={copy.device} text={copy.deviceText}>
      <button type="button" className="button-secondary" onClick={() => window.dispatchEvent(new Event(OFFER_IMPORT_EVENT))}>{copy.deviceButton}</button></Group>}
    <Group title={copy.stored} text={copy.storedText}>
      <ul className="account-stored">{copy.storedItems.map((item) => <li key={item}>{item}</li>)}</ul>
      <p className="account-muted">{copy.notStored} <a href="/privacy">{shared.privacy}</a></p>
    </Group>
    <Group title={copy.session} text={copy.sessionText}><button type="button" className="button-secondary" aria-disabled={busy || undefined} onClick={() => leave(signOut)}>{shared.signOut}</button></Group>
    <Group title={copy.remove} text={copy.removeText}><button type="button" className="button-secondary account-danger" onClick={() => setConfirming(true)}>{copy.removeStart}</button></Group>
    {confirming && <ConfirmDialog title={copy.removeAsk} text={copy.removeWarn} confirm={copy.removeConfirm} busy={busy} problem={problem} onConfirm={() => leave(deleteAccount)} onClose={() => setConfirming(false)} />}
  </div>;
}
