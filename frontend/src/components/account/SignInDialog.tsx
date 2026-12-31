import { closeSignIn, useAccount } from "../../services/account";
import { useCopy } from "../../services/language";
import { ACCOUNT_COPY } from "./accountCopy";
import { AccountDialog } from "./AccountDialog";
import { GoogleButton } from "./GoogleButton";

/** Why an account helps with what was just tapped, one button, and an easy way out. */
export function SignInDialog() {
  const copy = useCopy(ACCOUNT_COPY);
  const { prompt } = useAccount();
  if (!prompt) return null;
  const { title, text } = copy.reasons[prompt.reason];
  return <AccountDialog title={title} onClose={closeSignIn}>
    <p>{text}</p>
    {prompt.problem && <p className="account-problem" role="alert">{copy.problems[prompt.problem]}</p>}
    <GoogleButton />
    <button type="button" className="account-later" onClick={closeSignIn}>{copy.notNow}</button>
    <p className="account-fine">{copy.optional} {copy.privacyLead} <a href="/privacy">{copy.privacy}</a></p>
  </AccountDialog>;
}
