/** What asked for an account: also the only detail ever sent with an event. */
export type SignInReason = "menu" | "markets" | "alerts" | "reports";

export type AccountEvent =
  | "signin_cta_clicked" | "google_auth_started" | "signin_completed" | "signin_failed" | "my_markets_opened"
  | "favourite_added" | "favourite_removed" | "alert_setup_started" | "alert_setup_completed" | "report_saved";

/**
 * Counts an account action in Google Analytics. The types allow an event name and a fixed reason and nothing else, so a
 * name, email, account id, market or price cannot be sent, as the privacy policy promises.
 */
export function track(event: AccountEvent, context?: SignInReason) {
  if (typeof window === "undefined") return;
  window.gtag?.("event", event, context ? { context } : {});
}
