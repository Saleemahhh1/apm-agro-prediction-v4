import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse
} from "@simplewebauthn/server";

function configurationError(message) {
  const error = new Error(message);
  error.code = "WEBAUTHN_NOT_CONFIGURED";
  error.status = 503;
  return error;
}

export function getWebAuthnConfig() {
  const isProduction = process.env.NODE_ENV === "production";
  const rpId = String(process.env.WEBAUTHN_RP_ID || (isProduction ? "" : "localhost")).trim().toLowerCase();
  const configuredOrigins = String(
    process.env.WEBAUTHN_ORIGINS ||
    (isProduction ? "" : process.env.CLIENT_URL || "http://localhost:5173")
  ).split(",").map(value => value.trim()).filter(Boolean);

  if (!rpId || !configuredOrigins.length) {
    throw configurationError("Passkeys are not configured for this APM domain yet.");
  }
  if (!/^[a-z0-9.-]+$/.test(rpId) || rpId.startsWith(".") || rpId.endsWith(".")) {
    throw configurationError("The configured passkey relying-party ID is invalid.");
  }

  const origins = [];
  for (const value of configuredOrigins) {
    let parsed;
    try { parsed = new URL(value); } catch {
      throw configurationError("Every configured passkey origin must be an absolute URL.");
    }
    if (parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash) {
      throw configurationError("Passkey origins must not contain credentials, paths, queries or fragments.");
    }
    if (isProduction && parsed.protocol !== "https:") {
      throw configurationError("Production passkey origins must use HTTPS.");
    }
    if (!isProduction && !["http:", "https:"].includes(parsed.protocol)) {
      throw configurationError("Passkey origins must use HTTP or HTTPS.");
    }
    const hostname = parsed.hostname.toLowerCase();
    const rpMatchesOrigin = hostname === rpId || hostname.endsWith("." + rpId);
    if (!rpMatchesOrigin) {
      throw configurationError("The passkey relying-party ID must match each configured origin domain.");
    }
    origins.push(parsed.origin);
  }

  return {
    rpID: rpId,
    rpName: String(process.env.WEBAUTHN_RP_NAME || "APM Agro Prediction Market").trim(),
    expectedOrigin: [...new Set(origins)]
  };
}

export async function createPasskeyRegistrationOptions({ user, credentials }) {
  const { rpID, rpName } = getWebAuthnConfig();
  return generateRegistrationOptions({
    rpName,
    rpID,
    userName: user.email,
    userDisplayName: user.fullName || user.email,
    userID: credentials[0]?.webAuthnUserId ? Buffer.from(credentials[0].webAuthnUserId, "base64url") : undefined,
    attestationType: "none",
    timeout: 60_000,
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: "required"
    },
    supportedAlgorithmIDs: [-7, -257],
    excludeCredentials: credentials.map(item => ({
      id: item.credentialId,
      transports: item.transports || []
    }))
  });
}

export async function verifyPasskeyRegistration({ response, expectedChallenge }) {
  const { rpID, expectedOrigin } = getWebAuthnConfig();
  return verifyRegistrationResponse({
    response,
    expectedChallenge,
    expectedOrigin,
    expectedRPID: rpID,
    requireUserVerification: true
  });
}

export async function createPasskeyAuthenticationOptions({ credentials }) {
  const { rpID } = getWebAuthnConfig();
  return generateAuthenticationOptions({
    rpID,
    timeout: 60_000,
    userVerification: "required",
    allowCredentials: credentials.map(item => ({
      id: item.credentialId,
      transports: item.transports || []
    }))
  });
}

export async function verifyPasskeyAuthentication({ response, expectedChallenge, credential }) {
  const { rpID, expectedOrigin } = getWebAuthnConfig();
  return verifyAuthenticationResponse({
    response,
    expectedChallenge,
    expectedOrigin,
    expectedRPID: rpID,
    credential: {
      id: credential.credentialId,
      publicKey: new Uint8Array(credential.publicKey),
      counter: credential.counter,
      transports: credential.transports || []
    },
    requireUserVerification: true
  });
}
