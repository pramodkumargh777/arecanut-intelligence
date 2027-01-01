import { Bell, Bookmark, FileText } from "lucide-react";
import { closeSignIn, useAccount } from "../../services/account";
import { useCopy } from "../../services/language";
import { ACCOUNT_COPY } from "./accountCopy";
import { AccountDialog } from "./AccountDialog";
import { GoogleButton } from "./GoogleButton";

/** What an account holds, each line true today. Shown in the dialog and on the signed-out account page. */
export function AccountBenefits() {
  const { benefits } = useCopy(ACCOUNT_COPY);
  return <ul className="account-benefits">{([[Bookmark, benefits.markets], [Bell, benefits.alerts], [FileText, benefits.reports]] as const).map(([Icon, item]) =>
    <li key={item.title}><Icon size={18} aria-hidden="true" /><p><strong>{item.title}</strong><span>{item.text}</span></p></li>)}</ul>;
}

export function AccountPrivacyNote() {
  const copy = useCopy(ACCOUNT_COPY);
  return <p className="account-fine">{copy.optional} {copy.privacyLead} <a href="/privacy">{copy.privacy}</a></p>;
}

/** Why an account helps with what was just tapped, one button, and an easy way out. */
export function SignInDialog() {
  const copy = useCopy(ACCOUNT_COPY);
  const { prompt } = useAccount();
  if (!prompt) return null;
  const { title, text } = copy.reasons[prompt.reason];
  return <AccountDialog title={title} onClose={closeSignIn}>
    <p>{text}</p>
    <AccountBenefits />
    {prompt.problem && <p className="account-problem" role="alert">{copy.problems[prompt.problem]}</p>}
    <div className="account-signin-actions"><GoogleButton />
      <button type="button" className="account-later" onClick={closeSignIn}>{copy.notNow}</button></div>
    <AccountPrivacyNote />
  </AccountDialog>;
}
