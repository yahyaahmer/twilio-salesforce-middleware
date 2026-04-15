// Salesforce OAuth2 auth via Refresh Token flow.
//
// We use refresh tokens instead of username-password because Salesforce
// blocks the password grant type on newer orgs. The refresh token is
// obtained once via setup-auth.js (browser-based login) and never expires
// unless manually revoked.

const axios = require("axios");

// In-memory token cache — avoids hitting the token endpoint on every request
let authData = {
  accessToken: null,
  instanceUrl: null,
  issuedAt: null,
};

async function authenticate() {
  // Reuse cached token if it's under an hour old
  if (authData.accessToken && authData.issuedAt) {
    const tokenAge = Date.now() - authData.issuedAt;
    const ONE_HOUR = 60 * 60 * 1000;
    if (tokenAge < ONE_HOUR) {
      return {
        accessToken: authData.accessToken,
        instanceUrl: authData.instanceUrl,
      };
    }
  }

  console.log("[Salesforce] Authenticating via OAuth2 Refresh Token flow...");

  // Building the token request using the refresh token
  const params = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: process.env.SF_CLIENT_ID,
    client_secret: process.env.SF_CLIENT_SECRET,
    refresh_token: process.env.SF_REFRESH_TOKEN,
  });

  try {
    const response = await axios.post(
      `${process.env.SF_LOGIN_URL}/services/oauth2/token`,
      params.toString(),
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    );

    // Cache the auth data
    authData.accessToken = response.data.access_token;
    authData.instanceUrl = response.data.instance_url;
    authData.issuedAt = Date.now();

    console.log("[Salesforce] Authentication successful.");
    console.log(`[Salesforce] Instance URL: ${authData.instanceUrl}`);

    return {
      accessToken: authData.accessToken,
      instanceUrl: authData.instanceUrl,
    };
  } catch (error) {
    // Dump full response — Salesforce error messages are often vague
    if (error.response?.data) {
      console.error(
        "[Salesforce] Full error response:",
        JSON.stringify(error.response.data, null, 2)
      );
    }
    const message =
      error.response?.data?.error_description ||
      error.response?.data?.error ||
      error.message;
    console.error("[Salesforce] Authentication failed:", message);
    throw new Error(`Salesforce authentication failed: ${message}`);
  }
}

module.exports = { authenticate };
