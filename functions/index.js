"use strict";

const { createHash } = require("node:crypto");
const { initializeApp, getApps } = require("firebase-admin/app");
const { Timestamp, getFirestore } = require("firebase-admin/firestore");
const { defineSecret, defineString } = require("firebase-functions/params");
const { onRequest } = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const { Resend } = require("resend");
const { formatEnquiryText, isSpamSubmission, validateEnquiry } = require("./src/enquiry");

if (getApps().length === 0) {
  initializeApp();
}

const db = getFirestore();
const resendApiKey = defineSecret("RESEND_API_KEY");
const fromEmail = defineString("ENQUIRY_FROM_EMAIL", {
  description: "A verified sender address, e.g. Quick Power Website <info@quickpowers.co.in>"
});
const recipientEmails = ["info@quickpowers.co.in", "quickpower14@gmail.com"];
const rateLimitWindowMs = 60 * 60 * 1000;
const rateLimitMaxSubmissions = 5;

async function applyRateLimit(ip, now) {
  const ipHash = createHash("sha256").update(ip).digest("hex");
  const rateLimitRef = db.collection("enquiryRateLimits").doc(ipHash);
  const currentWindow = Math.floor(now / rateLimitWindowMs);

  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(rateLimitRef);
    const currentCount = snapshot.exists ? snapshot.get("count") : 0;
    const storedWindow = snapshot.exists ? snapshot.get("window") : currentWindow;
    if (storedWindow === currentWindow && currentCount >= rateLimitMaxSubmissions) {
      const error = new Error("RATE_LIMITED");
      error.code = "RATE_LIMITED";
      throw error;
    }

    transaction.set(rateLimitRef, {
      count: storedWindow === currentWindow ? currentCount + 1 : 1,
      window: currentWindow,
      expiresAt: Timestamp.fromMillis(now + 30 * 24 * rateLimitWindowMs)
    });
  });
}

exports.submitEnquiry = onRequest(
  {
    region: "asia-south1",
    maxInstances: 5,
    secrets: [resendApiKey]
  },
  async (request, response) => {
    response.set("Cache-Control", "no-store");
    response.set("X-Content-Type-Options", "nosniff");

    if (request.method !== "POST") {
      response.set("Allow", "POST").status(405).json({ error: "Method not allowed." });
      return;
    }
    if (!request.is("application/json")) {
      response.status(415).json({ error: "Send the enquiry as JSON." });
      return;
    }

    const now = Date.now();
    const spam = isSpamSubmission(request.body, now);
    const validation = validateEnquiry(request.body);
    if (spam || validation.error) {
      response.status(400).json({
        error: validation.error || "Unable to submit this enquiry. Please try again."
      });
      return;
    }

    const clientIp = request.ip || request.socket.remoteAddress || "unknown";
    try {
      await applyRateLimit(clientIp, now);
    } catch (error) {
      if (error.code === "RATE_LIMITED") {
        response.status(429).json({ error: "Too many enquiries. Please try again later." });
        return;
      }

      logger.error("Enquiry rate-limit storage failed", { code: error.code || "unknown" });
      response.status(503).json({ error: "Enquiry service is temporarily unavailable. Please try again later." });
      return;
    }

    const enquiry = validation.value;

    try {
      const resend = new Resend(resendApiKey.value());
      const { error } = await resend.emails.send({
        from: fromEmail.value(),
        to: recipientEmails,
        replyTo: enquiry.email || undefined,
        subject: `New Product Enquiry – ${enquiry.productName}`,
        text: formatEnquiryText(enquiry)
      });
      if (error) {
        logger.error("Resend rejected an enquiry", { name: error.name || "provider_error" });
        response.status(502).json({ error: "We couldn't send your enquiry. Please try again." });
        return;
      }
    } catch (error) {
      logger.error("Enquiry email delivery failed", { code: error.code || "provider_error" });
      response.status(502).json({ error: "We couldn't send your enquiry. Please try again." });
      return;
    }

    response.status(200).json({ success: true });
  }
);
