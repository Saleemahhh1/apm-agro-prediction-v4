import test from "node:test";
import assert from "node:assert/strict";
import { getWebAuthnConfig } from "../src/services/webAuthn.js";

const keys = ["NODE_ENV", "WEBAUTHN_RP_ID", "WEBAUTHN_RP_NAME", "WEBAUTHN_ORIGINS", "CLIENT_URL"];
function withEnv(values, callback) {
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(values, key)) process.env[key] = values[key];
    else delete process.env[key];
  }
  try {
    return callback();
  } finally {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
}

test("production passkeys fail closed when RP ID or allowed origins are missing", () => {
  withEnv({ NODE_ENV: "production" }, () => {
    assert.throws(() => getWebAuthnConfig(), { code: "WEBAUTHN_NOT_CONFIGURED" });
  });
});

test("production passkeys accept only explicitly configured HTTPS origins under the RP ID", () => {
  withEnv({
    NODE_ENV: "production",
    WEBAUTHN_RP_ID: "apm-agro-prediction.com",
    WEBAUTHN_RP_NAME: "APM Agro Prediction Market",
    WEBAUTHN_ORIGINS: "https://apm-agro-prediction.com,https://www.apm-agro-prediction.com"
  }, () => {
    const config = getWebAuthnConfig();
    assert.equal(config.rpID, "apm-agro-prediction.com");
    assert.deepEqual(config.expectedOrigin, [
      "https://apm-agro-prediction.com",
      "https://www.apm-agro-prediction.com"
    ]);
  });
});

test("production passkeys reject insecure or unrelated origins", () => {
  withEnv({
    NODE_ENV: "production",
    WEBAUTHN_RP_ID: "apm-agro-prediction.com",
    WEBAUTHN_ORIGINS: "http://apm-agro-prediction.com"
  }, () => {
    assert.throws(() => getWebAuthnConfig(), { code: "WEBAUTHN_NOT_CONFIGURED" });
  });
  withEnv({
    NODE_ENV: "production",
    WEBAUTHN_RP_ID: "apm-agro-prediction.com",
    WEBAUTHN_ORIGINS: "https://attacker.example"
  }, () => {
    assert.throws(() => getWebAuthnConfig(), { code: "WEBAUTHN_NOT_CONFIGURED" });
  });
});

test("local development defaults to localhost when no passkey settings are supplied", () => {
  withEnv({ NODE_ENV: "development", CLIENT_URL: "http://localhost:5173" }, () => {
    const config = getWebAuthnConfig();
    assert.equal(config.rpID, "localhost");
    assert.deepEqual(config.expectedOrigin, ["http://localhost:5173"]);
  });
});
