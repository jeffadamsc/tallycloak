import * as oauth from "oauth4webapi";
import type { Accounts } from "./accounts.ts";

const provider: oauth.AuthorizationServer = {
  issuer: "https://accounts.google.com",
  token_endpoint: "https://oauth2.googleapis.com/token",
  jwks_uri: "https://www.googleapis.com/oauth2/v3/certs",
};
type Flow = { state: string; nonce: string; verifier: string; expires: number };
export function googleSignIn(origin: string, accounts: Accounts) {
  const client_id = process.env.GOOGLE_CLIENT_ID?.trim(),
    secret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!client_id || !secret) return null;
  const client: oauth.Client = {
    client_id,
    id_token_signed_response_alg: "RS256",
  };
  const auth = oauth.ClientSecretPost(secret);
  const redirect_uri = origin + "/v1/google/callback";
  const pending = new Map<string, Flow>();
  const secure = origin.startsWith("https://");
  const cookieName = secure ? "__Host-tallycloak_google" : "tallycloak_google";
  const flowCookie = (id: string) =>
    cookieName +
    "=" +
    id +
    (secure ? "; Secure; Path=/" : "; Path=/v1/google") +
    "; HttpOnly; SameSite=Lax; Max-Age=" +
    (id ? 600 : 0);
  return {
    cookieName,
    clear: flowCookie(""),
    async start() {
      const id = oauth.generateRandomState(),
        state = oauth.generateRandomState(),
        nonce = oauth.generateRandomNonce(),
        verifier = oauth.generateRandomCodeVerifier();
      const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      url.search = new URLSearchParams({
        client_id,
        redirect_uri,
        response_type: "code",
        scope: "openid email",
        state,
        nonce,
        code_challenge: await oauth.calculatePKCECodeChallenge(verifier),
        code_challenge_method: "S256",
        prompt: "select_account",
      }).toString();
      const now = Date.now();
      for (const [key, flow] of pending)
        if (flow.expires <= now) pending.delete(key);
      if (pending.size >= 100) pending.delete(pending.keys().next().value!);
      pending.set(id, { state, nonce, verifier, expires: now + 600000 });
      return { location: url.href, cookie: flowCookie(id) };
    },
    async finish(id: string, params: URLSearchParams) {
      const flow = pending.get(id);
      pending.delete(id);
      if (!flow || flow.expires <= Date.now())
        throw new Error("Google sign-in expired");
      const code = oauth.validateAuthResponse(
        provider,
        client,
        params,
        flow.state,
      );
      const timeout = { signal: AbortSignal.timeout(15000) };
      const response = await oauth.authorizationCodeGrantRequest(
        provider,
        client,
        auth,
        code,
        redirect_uri,
        flow.verifier,
        timeout,
      );
      const token = await oauth.processAuthorizationCodeResponse(
        provider,
        client,
        response,
        { expectedNonce: flow.nonce, requireIdToken: true },
      );
      await oauth.validateApplicationLevelSignature(
        provider,
        response,
        timeout,
      );
      const claims = oauth.getValidatedIdTokenClaims(token)!;
      if (
        !claims.sub ||
        claims.email_verified !== true ||
        typeof claims.email !== "string" ||
        !claims.email
      )
        throw new Error("Verified Google account required");
      return accounts.google(claims.sub, claims.email);
    },
  };
}
