import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { requireAuth } from "../middleware/requireAuth.js";
import User from "../models/User.js";
import PasskeyCredential from "../models/PasskeyCredential.js";
import PasskeyChallenge from "../models/PasskeyChallenge.js";
import { createNotification } from "../services/notifications.js";
import {
  createPasskeyAuthenticationOptions,
  createPasskeyRegistrationOptions,
  verifyPasskeyAuthentication,
  verifyPasskeyRegistration
} from "../services/webAuthn.js";

const router = Router();
const challengeExpiry = () => new Date(Date.now() + 60_000);
const cookieName = () => process.env.COOKIE_NAME || "apm_session";
const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  path: "/",
  maxAge: 7 * 24 * 60 * 60 * 1000
});

function publicUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phoneNumber: user.phoneNumber,
    country: user.country,
    state: user.state,
    postalCode: user.postalCode,
    currencyCode: user.currencyCode,
    currencySymbol: user.currencySymbol,
    acceptedTermsVersion: user.acceptedTermsVersion || null,
    walletAddress: user.walletAddress || null,
    emailVerified: Boolean(user.emailVerifiedAt)
  };
}


async function notifySecurity(userId, eventKey, title, message) {
  try {
    await createNotification({ userId, eventKey, type: "security", title, message });
  } catch (error) {
    console.warn("Passkey security notification could not be created:", {
      name: error?.name || "Error",
      code: typeof error?.code === "string" || typeof error?.code === "number" ? error.code : null
    });
  }
}

async function saveChallenge(userId, type, challenge, webAuthnUserId = null) {
  return PasskeyChallenge.findOneAndUpdate(
    { userId, type },
    { $set: { challenge, expiresAt: challengeExpiry(), webAuthnUserId } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
}

router.post("/authentication/options", async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Enter the email address linked to your passkey." });
    }
    const user = await User.findOne({ email, emailVerifiedAt: { $ne: null } });
    if (!user) {
      return res.status(400).json({ message: "If this verified account has a registered passkey, you can continue with it." });
    }
    const credentials = await PasskeyCredential.find({ userId: user._id }).lean();
    if (!credentials.length) {
      return res.status(400).json({ message: "If this verified account has a registered passkey, you can continue with it." });
    }
    const options = await createPasskeyAuthenticationOptions({ credentials });
    await saveChallenge(user._id, "authentication", options.challenge);
    return res.json(options);
  } catch (error) {
    if (error?.code === "WEBAUTHN_NOT_CONFIGURED") {
      return res.status(503).json({ message: "Passkey sign-in is not configured for this APM domain yet." });
    }
    console.error("Passkey authentication options failed:", {
      name: error?.name || "Error",
      code: typeof error?.code === "string" || typeof error?.code === "number" ? error.code : null
    });
    return res.status(503).json({ message: "Passkey sign-in is temporarily unavailable." });
  }
});

router.post("/authentication/verify", async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const response = req.body?.credential;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof response?.id !== "string" || response.id.length > 1024) {
      return res.status(400).json({ message: "The passkey response is incomplete." });
    }
    const user = await User.findOne({ email, emailVerifiedAt: { $ne: null } });
    if (!user) return res.status(401).json({ message: "Passkey authentication could not be verified." });

    const challenge = await PasskeyChallenge.findOneAndDelete({
      userId: user._id,
      type: "authentication",
      expiresAt: { $gt: new Date() }
    });
    if (!challenge) return res.status(409).json({ message: "The passkey challenge expired or was already used. Start again." });

    const passkey = await PasskeyCredential.findOne({ userId: user._id, credentialId: response.id });
    if (!passkey) return res.status(401).json({ message: "This passkey is not registered to the supplied account." });

    let verification;
    try {
      verification = await verifyPasskeyAuthentication({
        response,
        expectedChallenge: challenge.challenge,
        credential: passkey
      });
    } catch {
      return res.status(401).json({ message: "Passkey authentication could not be verified." });
    }
    if (!verification.verified) return res.status(401).json({ message: "Passkey authentication could not be verified." });

    passkey.counter = verification.authenticationInfo.newCounter;
    passkey.lastUsedAt = new Date();
    await passkey.save();
    await notifySecurity(user._id, "passkey-login:" + passkey._id + ":" + Date.now(), "Passkey sign-in", "Your APM account was signed in using a registered passkey.");

    user.lastLoginAt = new Date();
    await user.save();
    const token = jwt.sign(
      { sv: user.sessionVersion || 0 },
      process.env.JWT_SECRET,
      { subject: user.id, expiresIn: "7d", issuer: "apm-agro" }
    );
    res.cookie(cookieName(), token, cookieOptions());
    return res.json({ user: publicUser(user) });
  } catch (error) {
    if (error?.code === "WEBAUTHN_NOT_CONFIGURED") {
      return res.status(503).json({ message: "Passkey sign-in is not configured for this APM domain yet." });
    }
    console.error("Passkey authentication verification failed:", {
      name: error?.name || "Error",
      code: typeof error?.code === "string" || typeof error?.code === "number" ? error.code : null
    });
    return res.status(503).json({ message: "Passkey sign-in is temporarily unavailable." });
  }
});

router.use(requireAuth);

router.get("/", async (req, res) => {
  try {
    const credentials = await PasskeyCredential.find({ userId: req.user._id })
      .select("credentialId name deviceType backedUp createdAt lastUsedAt")
      .sort({ createdAt: -1 })
      .lean();
    return res.json({
      passkeys: credentials.map(item => ({
        id: String(item._id),
        name: item.name,
        deviceType: item.deviceType,
        backedUp: Boolean(item.backedUp),
        createdAt: item.createdAt,
        lastUsedAt: item.lastUsedAt
      }))
    });
  } catch {
    return res.status(500).json({ message: "Passkeys could not be loaded." });
  }
});

router.post("/registration/options", async (req, res) => {
  try {
    const password = String(req.body?.password || "");
    const user = await User.findById(req.user._id).select("+passwordHash");
    if (!user || !user.emailVerifiedAt) return res.status(403).json({ message: "Verify your email address before adding a passkey." });
    if (!password || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(403).json({ message: "Confirm your current APM password before adding a passkey." });
    }
    const credentials = await PasskeyCredential.find({ userId: user._id }).lean();
    const options = await createPasskeyRegistrationOptions({ user, credentials });
    await saveChallenge(user._id, "registration", options.challenge, options.user?.id || null);
    return res.json(options);
  } catch (error) {
    if (error?.code === "WEBAUTHN_NOT_CONFIGURED") {
      return res.status(503).json({ message: "Passkeys are not configured for this APM domain yet." });
    }
    console.error("Passkey registration options failed:", {
      name: error?.name || "Error",
      code: typeof error?.code === "string" || typeof error?.code === "number" ? error.code : null
    });
    return res.status(503).json({ message: "Passkey registration is temporarily unavailable." });
  }
});

router.post("/registration/verify", async (req, res) => {
  try {
    const response = req.body?.credential;
    const name = String(req.body?.name || "Passkey").trim().slice(0, 80) || "Passkey";
    if (typeof response?.id !== "string" || response.id.length > 1024) return res.status(400).json({ message: "The passkey registration response is incomplete." });

    const challenge = await PasskeyChallenge.findOneAndDelete({
      userId: req.user._id,
      type: "registration",
      expiresAt: { $gt: new Date() }
    });
    if (!challenge || !challenge.webAuthnUserId) return res.status(409).json({ message: "The passkey registration challenge expired or was incomplete. Start again." });

    let verification;
    try {
      verification = await verifyPasskeyRegistration({
        response,
        expectedChallenge: challenge.challenge
      });
    } catch {
      return res.status(400).json({ message: "The passkey registration response could not be verified." });
    }
    if (!verification.verified || !verification.registrationInfo) {
      return res.status(400).json({ message: "The passkey registration response could not be verified." });
    }

    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
    let createdPasskey;
    try {
      createdPasskey = await PasskeyCredential.create({
        userId: req.user._id,
        credentialId: credential.id,
        webAuthnUserId: challenge.webAuthnUserId,
        publicKey: Buffer.from(credential.publicKey),
        counter: credential.counter,
        transports: credential.transports || response.response?.transports || [],
        deviceType: credentialDeviceType,
        backedUp: credentialBackedUp,
        name
      });
    } catch (saveError) {
      if (saveError?.code === 11000) {
        return res.status(409).json({ message: "This passkey is already registered to an APM account." });
      }
      throw saveError;
    }

    await notifySecurity(req.user._id, "passkey-added:" + createdPasskey._id, "New passkey added", "A new passkey was added to your APM account.");
    return res.status(201).json({ message: "Passkey added successfully." });
  } catch (error) {
    if (error?.code === "WEBAUTHN_NOT_CONFIGURED") {
      return res.status(503).json({ message: "Passkeys are not configured for this APM domain yet." });
    }
    console.error("Passkey registration verification failed:", {
      name: error?.name || "Error",
      code: typeof error?.code === "string" || typeof error?.code === "number" ? error.code : null
    });
    return res.status(500).json({ message: "Passkey registration could not be completed." });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const password = String(req.body?.password || "");
    if (!password) return res.status(400).json({ message: "Confirm your APM password before revoking a passkey." });
    const user = await User.findById(req.user._id).select("+passwordHash");
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(403).json({ message: "Your APM password could not be verified." });
    }
    const removed = await PasskeyCredential.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id
    });
    if (!removed) return res.status(404).json({ message: "Passkey not found for this account." });
    await PasskeyChallenge.deleteMany({ userId: req.user._id, type: "registration" });
    await notifySecurity(req.user._id, "passkey-revoked:" + removed._id, "Passkey revoked", "A passkey was removed from your APM account.");
    return res.json({ message: "Passkey revoked successfully." });
  } catch {
    return res.status(400).json({ message: "Passkey could not be revoked." });
  }
});

export default router;
