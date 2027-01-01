import { decode, verifyWithJwks } from "hono/jwt";
import type { HonoJsonWebKey } from "hono/utils/jwt/jws";

/** Google OpenID Connect, authorization-code flow with PKCE. The endpoints are Google's published ones. */
const AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const KEYS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const ISSUER = /^(https:\/\/)?accounts\.google\.com$/;
const TIMEOUT_MS = 10_000;

export type GoogleClient = { id: string; secret: string; redirectUri: string };
export type GoogleProfile = { subject: string; name: string; email: string; picture: string | null };

const base64Url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
/** 256 random bits, for states, nonces, PKCE verifiers and session tokens. */
export const randomToken = () => base64Url(crypto.getRandomValues(new Uint8Array(32)));

export async function authorizeUrl(client: GoogleClient, { state, nonce, verifier, language }: { state: string; nonce: string; verifier: string; language: string }) {
  const challenge = base64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  return `${AUTHORIZE_URL}?${new URLSearchParams({
    client_id: client.id, redirect_uri: client.redirectUri, response_type: "code",
    // Name, email and photo only. No offline access, so Google issues no refresh token.
    scope: "openid email profile", state, nonce, code_challenge: challenge, code_challenge_method: "S256",
    prompt: "select_account", hl: language,
  })}`;
}

let cachedKeys: { keys: HonoJsonWebKey[]; until: number } | null = null;

async function googleKeys(kid: string | undefined): Promise<HonoJsonWebKey[]> {
  if (cachedKeys && cachedKeys.until > Date.now() && cachedKeys.keys.some((key) => key.kid === kid)) return cachedKeys.keys;
  const response = await fetch(KEYS_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Google keys: HTTP ${response.status}`);
  const { keys } = await response.json() as { keys: HonoJsonWebKey[] };
  const maxAge = Number(/max-age=(\d+)/.exec(response.headers.get("Cache-Control") ?? "")?.[1] ?? 300);
  cachedKeys = { keys, until: Date.now() + maxAge * 1000 };
  return keys;
}

/** For tests, which sign with keys of their own. */
export function forgetGoogleKeys() { cachedKeys = null; }

const text = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";

/** Only Google's own image host, so a profile cannot point the site at another address. */
function pictureUrl(value: unknown) {
  try {
    const url = new URL(text(value, 1000));
    return url.protocol === "https:" && url.hostname.endsWith(".googleusercontent.com") ? url.href : null;
  } catch { return null; }
}

/** Checks an ID token's signature, issuer, audience, expiry and nonce. Throws unless every check passes. */
export async function verifyIdToken(token: string, clientId: string, nonce: string): Promise<GoogleProfile> {
  const keys = await googleKeys(decode(token).header.kid);
  // iat is not checked: a clock a second behind Google's would refuse a good sign-in, and expiry already bounds it.
  const claims = await verifyWithJwks(token, { keys, allowedAlgorithms: ["RS256"], verification: { iss: ISSUER, aud: clientId, exp: true, iat: false } });
  if (typeof claims.exp !== "number") throw new Error("ID token has no expiry");
  if (claims.nonce !== nonce) throw new Error("ID token nonce does not match");
  if (claims.azp !== undefined && claims.azp !== clientId) throw new Error("ID token was issued to another client");
  const subject = text(claims.sub, 255), email = text(claims.email, 320);
  if (!subject || !email) throw new Error("ID token has no subject or email");
  return { subject, email, name: text(claims.name, 120) || email.split("@")[0], picture: pictureUrl(claims.picture) };
}

/** Exchanges the code for an ID token and verifies it. Google's access token is dropped here, never stored or logged. */
export async function profileFromCode(client: GoogleClient, code: string, verifier: string, nonce: string): Promise<GoogleProfile> {
  const response = await fetch(TOKEN_URL, {
    method: "POST", signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: client.id, client_secret: client.secret, redirect_uri: client.redirectUri, code_verifier: verifier }).toString(),
  });
  if (!response.ok) throw new Error(`Google token exchange: HTTP ${response.status}`);
  const { id_token: idToken } = await response.json() as { id_token?: unknown };
  if (typeof idToken !== "string") throw new Error("Google returned no ID token");
  return verifyIdToken(idToken, client.id, nonce);
}
