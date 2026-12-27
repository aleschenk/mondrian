import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

/** Verified email of a Google sign-in; rejects if the credential isn't valid. */
export type VerifyCredential = (credential: string) => Promise<string>;

const GOOGLE_KEYS = "https://www.googleapis.com/oauth2/v3/certs";

/**
 * Checks the token that Google's button hands to the page: that Google signed
 * it, for this app, and that it hasn't expired. Needs no client secret.
 */
export const createGoogleVerifier = (
  clientId: string,
  keys: JWTVerifyGetKey = createRemoteJWKSet(new URL(GOOGLE_KEYS)),
): VerifyCredential => {
  return async (credential) => {
    const { payload } = await jwtVerify(credential, keys, {
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: clientId,
      algorithms: ["RS256"],
      requiredClaims: ["exp"],
    });
    if (typeof payload.email !== "string" || payload.email_verified !== true) {
      throw new Error("The account has no verified email");
    }
    return payload.email;
  };
};
