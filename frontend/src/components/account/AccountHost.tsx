import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { accountState, completeSignin, loadAccount, mayBeSignedIn, readSigninResult, useAccount } from "../../services/account";
import { deviceOffer, importAnswered, rememberImportAnswer, worthOffering, type DeviceOffer } from "../../services/deviceImport";
import { useLanguage } from "../../services/language";
import { ACCOUNT_COPY } from "./accountCopy";

// Loaded only when opened, so a visitor reading prices downloads none of it.
const SignInDialog = lazy(() => import("./SignInDialog").then((module) => ({ default: module.SignInDialog })));
const ImportDialog = lazy(() => import("./ImportDialog").then((module) => ({ default: module.ImportDialog })));
const NOTICE_MS = 5_000;

/** Asked for by Account settings, to offer this device's saved towns and watches again. */
export const OFFER_IMPORT_EVENT = "ani-offer-import";

/** The account's one place in the page: finishes a return from Google, and holds the dialogs and short confirmations. */
export function AccountHost() {
  const { language } = useLanguage();
  const copy = ACCOUNT_COPY[language];
  const { status, prompt } = useAccount();
  const [params, setParams] = useSearchParams();
  const [notice, setNotice] = useState("");
  const [offer, setOffer] = useState<DeviceOffer | null>(null);
  const started = useRef(false);

  useEffect(() => {
    // Once per page load; React's development double-run must not use up the return from Google twice.
    if (started.current) return;
    started.current = true;
    const result = readSigninResult(params.get("signin"));
    if (params.has("signin")) setParams((current) => { const next = new URLSearchParams(current); next.delete("signin"); return next; }, { replace: true });
    if (!result) { if (mayBeSignedIn()) void loadAccount(); return; }
    void completeSignin(result).then((outcome) => {
      if (outcome.cancelled) return setNotice(copy.cancelled);
      if (!outcome.signedIn) return;
      setNotice(outcome.error ? copy.errors[outcome.error] : outcome.saved ? copy.saved[outcome.saved] : copy.signedIn);
      const { user, data } = accountState();
      const found = deviceOffer(data);
      if (user && !importAnswered(user.id) && worthOffering(found)) setOffer(found);
    });
  }, [copy, params, setParams]);

  useEffect(() => {
    const again = () => setOffer(deviceOffer(accountState().data));
    window.addEventListener(OFFER_IMPORT_EVENT, again);
    return () => window.removeEventListener(OFFER_IMPORT_EVENT, again);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  function answered(added: boolean) {
    const { user } = accountState();
    if (user) rememberImportAnswer(user.id);
    setOffer(null);
    if (added) setNotice(copy.imported);
  }

  return <>
    <div className="account-notice" role="status" data-nosnippet="">{notice && <span>{notice}</span>}</div>
    <Suspense fallback={null}>
      {prompt && <SignInDialog />}
      {!prompt && offer && status === "signed-in" && <ImportDialog offer={offer} onDone={answered} />}
    </Suspense>
  </>;
}
