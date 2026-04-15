// Salesforce case management — handles lookups and creation
// with built-in duplicate prevention based on caller phone number.

const axios = require("axios");
const { authenticate } = require("../config/salesforce");

// Looks up open cases by phone number. Returns the most recent one or null.
async function findCaseByPhone(phone) {
  const { accessToken, instanceUrl } = await authenticate();

  // NOTE: Using SuppliedPhone (standard Case field) to store caller numbers.
  // Only checking non-closed cases — closed ones shouldn't block new case creation.
  const query = `SELECT Id, CaseNumber, Subject, Status, SuppliedPhone 
                 FROM Case 
                 WHERE SuppliedPhone = '${phone}' 
                 AND Status != 'Closed' 
                 ORDER BY CreatedDate DESC 
                 LIMIT 1`;

  try {
    const response = await axios.get(
      `${instanceUrl}/services/data/v59.0/query`,
      {
        params: { q: query },
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (response.data.totalSize > 0) {
      console.log(`[Salesforce] Found existing case for phone: ${phone}`);
      return response.data.records[0];
    }

    console.log(`[Salesforce] No existing case found for phone: ${phone}`);
    return null;
  } catch (error) {
    const message = error.response?.data?.[0]?.message || error.message;
    console.error("[Salesforce] Query failed:", message);
    throw new Error(`Salesforce query failed: ${message}`);
  }
}

// Creates a case, but checks for duplicates first.
// Returns { created: true/false, case: {...} } so the caller knows what happened.
async function createCase(phone, subject, description) {
  // Check for existing open cases before creating — prevents duplicates
  const existingCase = await findCaseByPhone(phone);

  if (existingCase) {
    console.log(
      `[Salesforce] Duplicate prevented — case ${existingCase.CaseNumber} already exists for ${phone}`
    );
    return { created: false, case: existingCase };
  }

  const { accessToken, instanceUrl } = await authenticate();

  const caseData = {
    Subject: subject,
    Description: description,
    SuppliedPhone: phone,
    Origin: "Phone",
    Status: "New",
    Priority: "Medium",
  };

  try {
    const response = await axios.post(
      `${instanceUrl}/services/data/v59.0/sobjects/Case`,
      caseData,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    console.log(`[Salesforce] New case created — ID: ${response.data.id}`);

    return {
      created: true,
      case: {
        Id: response.data.id,
        Subject: subject,
        SuppliedPhone: phone,
        Status: "New",
      },
    };
  } catch (error) {
    const message = error.response?.data?.[0]?.message || error.message;
    console.error("[Salesforce] Case creation failed:", message);
    throw new Error(`Salesforce case creation failed: ${message}`);
  }
}

module.exports = { findCaseByPhone, createCase };
