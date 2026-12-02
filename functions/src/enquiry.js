"use strict";

const PRODUCTS = Object.freeze({
  "salt-spray": "Salt Spray Test Chamber",
  ozone: "Ozone Aging Test Chamber",
  "xenon-arc": "Xenon Lamp Aging Tester Chamber",
  "sand-blasting": "Sand Blasting Machine"
});

function cleanText(value) {
  return value.replace(/\u0000/g, "").trim();
}

function formatEnquiryText(enquiry) {
  return [
    "Quick Power – New Product Enquiry",
    "",
    `Full Name: ${enquiry.fullName}`,
    `Email Address: ${enquiry.email || "(Not provided)"}`,
    `Phone Number: ${enquiry.phoneNumber}`,
    `Product of Interest: ${enquiry.productName}`,
    "",
    "Customer Message:",
    enquiry.message
  ].join("\n");
}

function validateEnquiry(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Please check your information and try again." };
  }

  const { fullName, phoneNumber, email, product, message } = body;
  if (
    typeof fullName !== "string" ||
    typeof phoneNumber !== "string" ||
    typeof email !== "string" ||
    typeof product !== "string" ||
    typeof message !== "string"
  ) {
    return { error: "Please complete all required fields." };
  }

  const normalized = {
    fullName: cleanText(fullName),
    phoneNumber: cleanText(phoneNumber),
    email: cleanText(email),
    product: cleanText(product),
    message: cleanText(message)
  };
  const digitCount = (normalized.phoneNumber.match(/\d/g) || []).length;

  if (normalized.fullName.length < 1 || normalized.fullName.length > 120) {
    return { error: "Enter a name of 1 to 120 characters." };
  }
  if (
    normalized.phoneNumber.length > 20 ||
    !/^[0-9+() .-]{7,20}$/.test(normalized.phoneNumber) ||
    digitCount < 7 ||
    digitCount > 15
  ) {
    return { error: "Enter a valid phone number." };
  }
  if (
    normalized.email.length > 254 ||
    (normalized.email !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized.email))
  ) {
    return { error: "Enter a valid email address or leave it blank." };
  }
  if (
    normalized.product.length < 1 ||
    normalized.product.length > 120 ||
    /[\u0001-\u001F\u007F]/.test(normalized.product)
  ) {
    return { error: "Enter a product of interest using up to 120 characters." };
  }
  if (normalized.message.length === 0) {
    return { error: "Please enter your enquiry message before submitting." };
  }
  if (normalized.message.length > 5000) {
    return { error: "Enter a message of up to 5000 characters." };
  }

  return {
    value: {
      ...normalized,
      productName: PRODUCTS[normalized.product] || normalized.product
    }
  };
}

function isSpamSubmission(body, now = Date.now()) {
  if (!body || typeof body !== "object") {
    return true;
  }
  if (typeof body.companyWebsite === "string" && body.companyWebsite.trim() !== "") {
    return true;
  }

  const startedAt = Number(body.formStartedAt);
  return !Number.isSafeInteger(startedAt) || startedAt > now || now - startedAt < 2500;
}

module.exports = { PRODUCTS, formatEnquiryText, isSpamSubmission, validateEnquiry };
