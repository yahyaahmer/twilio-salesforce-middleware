// Twilio voice webhook handlers
//
// Flow: Caller dials in → /incoming returns IVR menu →
// caller presses a key → /gather creates a Salesforce case

const express = require("express");
const router = express.Router();
const { buildIvrMenu, buildSayResponse } = require("../services/twilioService");
const { createCase } = require("../services/salesforceService");

// POST /voice/incoming — first thing Twilio hits when a call comes in
router.post("/incoming", (req, res) => {
  console.log("[Voice] Incoming call from:", req.body.From);

  const twiml = buildIvrMenu("/voice/gather");

  res.type("text/xml");
  res.send(twiml);
});

// POST /voice/gather — called after the caller presses a digit
router.post("/gather", async (req, res) => {
  const digit = req.body.Digits;
  const callerPhone = req.body.From || "Unknown";

  console.log(`[Voice] Caller ${callerPhone} pressed: ${digit}`);

  // Mapping digit to department
  const departments = {
    "1": "Sales",
    "2": "Technical Support",
    "3": "Billing",
  };

  const department = departments[digit];

  // Handling invalid input
  if (!department) {
    const twiml = buildSayResponse(
      "Sorry, that is not a valid option. Please call again and try once more. Goodbye."
    );
    res.type("text/xml");
    return res.send(twiml);
  }

  try {
    // createCase handles duplicate prevention internally
    const result = await createCase(
      callerPhone,
      `${department} Inquiry via Phone`,
      `Incoming call from ${callerPhone}. Caller selected the ${department} department via IVR.`
    );

    let message;
    if (result.created) {
      message = `Thank you. A new ${department} case has been created for your phone number. Our team will reach out to you shortly. Goodbye.`;
    } else {
      message = `We found an existing case for your phone number, case number ${result.case.CaseNumber}. Our team is already working on it. Goodbye.`;
    }

    const twiml = buildSayResponse(message);
    res.type("text/xml");
    res.send(twiml);
  } catch (error) {
    console.error("[Voice] Error processing gather:", error.message);

    // Always respond with valid TwiML so the caller hears something
    const twiml = buildSayResponse(
      "We are sorry, an error occurred while processing your request. Please try again later. Goodbye."
    );
    res.type("text/xml");
    res.send(twiml);
  }
});

module.exports = router;
