"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { formatEnquiryText, isSpamSubmission, validateEnquiry } = require("../src/enquiry");

const validEnquiry = {
  fullName: "Alex Quick",
  phoneNumber: "+91 98765 43210",
  email: "",
  product: "salt-spray",
  message: "Please share product details.",
  companyWebsite: "",
  formStartedAt: "1000"
};

test("validates and normalizes a product enquiry", () => {
  const result = validateEnquiry({ ...validEnquiry, fullName: " Alex Quick " });

  assert.equal(result.error, undefined);
  assert.equal(result.value.fullName, "Alex Quick");
  assert.equal(result.value.productName, "Salt Spray Test Chamber");
});

test("rejects missing required fields, invalid products, and malformed contact details", () => {
  assert.ok(validateEnquiry({ ...validEnquiry, product: "" }).error);
  assert.ok(validateEnquiry({ ...validEnquiry, product: "Product\nSubject: forged" }).error);
  assert.ok(validateEnquiry({ ...validEnquiry, product: "x".repeat(121) }).error);
  assert.ok(validateEnquiry({ ...validEnquiry, phoneNumber: "1234567abc" }).error);
  assert.ok(validateEnquiry({ ...validEnquiry, email: "not-an-email" }).error);
});

test("requires a non-whitespace enquiry message and returns the specified validation error", () => {
  for (const message of ["", "   ", "\t \n"]) {
    const result = validateEnquiry({ ...validEnquiry, message });
    assert.equal(result.error, "Please enter your enquiry message before submitting.");
  }
});

test("accepts and normalizes a free-text product of interest", () => {
  const result = validateEnquiry({ ...validEnquiry, product: "  Custom instrument  " });

  assert.equal(result.error, undefined);
  assert.equal(result.value.product, "Custom instrument");
  assert.equal(result.value.productName, "Custom instrument");
});

test("formats the email with all enquiry details and the actual customer message", () => {
  const validation = validateEnquiry({
    ...validEnquiry,
    fullName: "Alex Quick",
    email: "alex@example.com"
  });

  assert.equal(formatEnquiryText(validation.value), [
    "Quick Power – New Product Enquiry",
    "",
    "Full Name: Alex Quick",
    "Email Address: alex@example.com",
    "Phone Number: +91 98765 43210",
    "Product of Interest: Salt Spray Test Chamber",
    "",
    "Customer Message:",
    "Please share product details."
  ].join("\n"));
});

test("accepts an omitted optional email address", () => {
  const result = validateEnquiry({ ...validEnquiry, email: "" });

  assert.equal(result.error, undefined);
  assert.equal(result.value.email, "");
});

test("rejects honeypot entries and submissions made too quickly", () => {
  assert.equal(isSpamSubmission({ ...validEnquiry, companyWebsite: "spam" }, 5000), true);
  assert.equal(isSpamSubmission(validEnquiry, 3000), true);
  assert.equal(isSpamSubmission({ ...validEnquiry, formStartedAt: "1000" }, 4000), false);
});
