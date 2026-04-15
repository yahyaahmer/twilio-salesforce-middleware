// REST endpoints for Salesforce case management.
// Mostly used for manual testing / debugging — the actual IVR flow
// goes through /voice/gather which calls the service layer directly.

const express = require("express");
const router = express.Router();
const { findCaseByPhone, createCase } = require("../services/salesforceService");

// GET /salesforce/case?phone=+1234567890 — quick lookup to test duplicate checking
router.get("/case", async (req, res) => {
  const { phone } = req.query;

  if (!phone) {
    return res.status(400).json({
      error: "Missing required query parameter: phone",
      example: "/salesforce/case?phone=+1234567890",
    });
  }

  try {
    const existingCase = await findCaseByPhone(phone);

    if (existingCase) {
      return res.json({
        found: true,
        case: existingCase,
      });
    }

    return res.json({
      found: false,
      message: `No open case found for phone: ${phone}`,
    });
  } catch (error) {
    console.error("[SF Route] Error:", error.message);
    return res.status(500).json({ error: error.message });
  }
});

// POST /salesforce/case — manually create a case (same duplicate prevention as IVR)
router.post("/case", async (req, res) => {
  const { phone, subject, description } = req.body;

  if (!phone) {
    return res.status(400).json({
      error: "Missing required field: phone",
      example: {
        phone: "+1234567890",
        subject: "Support Inquiry",
        description: "Customer called about...",
      },
    });
  }

  try {
    const result = await createCase(
      phone,
      subject || "Phone Inquiry",
      description || `Manual case creation for phone: ${phone}`
    );

    // 201 for new cases, 200 if we're returning an existing one
    const status = result.created ? 201 : 200;
    return res.status(status).json({
      created: result.created,
      message: result.created
        ? "New case created successfully"
        : "Case already exists for this phone number (duplicate prevented)",
      case: result.case,
    });
  } catch (error) {
    console.error("[SF Route] Error:", error.message);
    return res.status(500).json({ error: error.message });
  }
});

module.exports = router;
