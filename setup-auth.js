// One-time setup script — gets a Salesforce refresh token via browser login.
// Uses Authorization Code flow with PKCE because Salesforce requires it
// on newer orgs. Run this once, grab the token, paste it into .env.
//
// Usage: node setup-auth.js

require("dotenv").config();
const express = require("express");
const axios = require("axios");
const crypto = require("crypto");
const { exec } = require("child_process");

const app = express();
const PORT = 3000;

const CLIENT_ID = process.env.SF_CLIENT_ID;
const CLIENT_SECRET = process.env.SF_CLIENT_SECRET;
const CALLBACK_URL = `http://localhost:${PORT}/oauth/callback`;
const LOGIN_URL =
  process.env.SF_LOGIN_URL || "https://login.salesforce.com";

// PKCE: generate a random verifier and its SHA256 challenge.
// Salesforce validates these to prevent authorization code interception.
const codeVerifier = crypto.randomBytes(64).toString("hex").slice(0, 128);

const codeChallenge = crypto
  .createHash("sha256")
  .update(codeVerifier)
  .digest("base64")
  .replace(/\+/g, "-")
  .replace(/\//g, "_")
  .replace(/=/g, "");

const authUrl =
  `${LOGIN_URL}/services/oauth2/authorize` +
  `?response_type=code` +
  `&client_id=${CLIENT_ID}` +
  `&redirect_uri=${encodeURIComponent(CALLBACK_URL)}` +
  `&code_challenge=${codeChallenge}` +
  `&code_challenge_method=S256`;

// Salesforce redirects here after the user logs in and approves access
app.get("/oauth/callback", async (req, res) => {
  const code = req.query.code;

  if (!code) {
    const error = req.query.error_description || req.query.error || "Unknown error";
    console.error("[Setup] Error:", error);
    return res.send(`<h1>Error</h1><p>${error}</p>`);
  }

  console.log("\n[Setup] Authorization code received! Exchanging for tokens...\n");

  try {
    // Swap the auth code + verifier for actual tokens
    const params = new URLSearchParams({
      grant_type: "authorization_code",
      code: code,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      redirect_uri: CALLBACK_URL,
      code_verifier: codeVerifier,
    });

    const response = await axios.post(
      `${LOGIN_URL}/services/oauth2/token`,
      params.toString(),
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    );

    const { access_token, refresh_token, instance_url } = response.data;

    console.log("===========================================");
    console.log("  ✅ SUCCESS! Authentication complete!");
    console.log("===========================================\n");
    console.log(`Instance URL:  ${instance_url}`);
    console.log(`Access Token:  ${access_token.slice(0, 20)}...`);
    console.log(`Refresh Token: ${refresh_token}\n`);
    console.log("===========================================");
    console.log("  ADD THIS LINE TO YOUR .env FILE:");
    console.log("===========================================\n");
    console.log(`SF_REFRESH_TOKEN=${refresh_token}\n`);
    console.log("Then restart your server with: npm run dev\n");

    res.send(
      "<h1>&#9989; Success!</h1>" +
        "<p>Salesforce authentication complete.</p>" +
        "<p>Check your terminal for the refresh token.</p>" +
        "<p>You can close this tab.</p>"
    );

    setTimeout(() => process.exit(0), 2000);
  } catch (error) {
    const errMsg =
      error.response?.data?.error_description || error.message;
    console.error("[Setup] Token exchange failed:", errMsg);
    if (error.response?.data) {
      console.error("[Setup] Full error:", JSON.stringify(error.response.data, null, 2));
    }
    res.send(`<h1>Error</h1><p>${errMsg}</p>`);
  }
});

app.listen(PORT, () => {
  console.log("===========================================");
  console.log("  Salesforce OAuth Setup (with PKCE)");
  console.log("===========================================\n");
  console.log("[Setup] Server running on port", PORT);
  console.log("[Setup] Opening Salesforce login in your browser...\n");
  console.log("If the browser doesn't open, go to:");
  console.log(`\n  ${authUrl}\n`);

  // Auto-open browser — Windows only
  exec(`start "" "${authUrl}"`, (err) => {
    if (err) console.log("[Setup] Open the URL above manually.\n");
  });

  console.log("Waiting for you to log in and authorize...\n");
});
