// Edge/Node-compatible session helpers (Web Crypto only), shared by proxy and server actions.
export const SESSION_COOKIE = "photos_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export function authEnabled() {
  return Boolean(process.env.APP_PASSWORD);
}

function secret() {
  return process.env.AUTH_SECRET || process.env.APP_PASSWORD || "";
}

async function hmac(data: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return Buffer.from(sig).toString("base64url");
}

/** Token = "<expiresAt>.<hmac(expiresAt + password)>" — rotating APP_PASSWORD logs everyone out. */
export async function createSessionToken() {
  const expires = Date.now() + SESSION_MAX_AGE * 1000;
  return `${expires}.${await hmac(`${expires}:${process.env.APP_PASSWORD}`)}`;
}

export async function verifySessionToken(token: string | undefined) {
  if (!authEnabled()) return true;
  if (!token) return false;
  const [expires, sig] = token.split(".");
  if (!expires || !sig || Number(expires) < Date.now()) return false;
  const expected = await hmac(`${expires}:${process.env.APP_PASSWORD}`);
  return timingSafeEqual(sig, expected);
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function checkPassword(input: string) {
  const pw = process.env.APP_PASSWORD ?? "";
  return pw.length > 0 && timingSafeEqual(input, pw);
}
