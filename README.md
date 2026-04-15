# Twilio ↔ Salesforce Middleware

An Express.js middleware that connects **Twilio IVR (Interactive Voice Response)** calls to **Salesforce Case Management**. When a caller dials the Twilio phone number, the IVR collects input and automatically creates a corresponding case in Salesforce — while preventing duplicate cases based on the caller's phone number.

---

## Table of Contents

- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Project Structure](#project-structure)
- [Setup Instructions](#setup-instructions)
- [Running the Server](#running-the-server)
- [Exposing Localhost with ngrok](#exposing-localhost-with-ngrok)
- [Twilio Webhook Configuration](#twilio-webhook-configuration)
- [Twilio Studio IVR Setup](#twilio-studio-ivr-setup)
- [API Endpoints](#api-endpoints)
- [Testing](#testing)
- [Duplicate Prevention Logic](#duplicate-prevention-logic)
- [Error Handling](#error-handling)
- [Technologies Used](#technologies-used)

---

## Architecture

```
Caller → Twilio Phone Number → Webhook → Express Middleware → Salesforce REST API
```

1. A caller dials the Twilio phone number.
2. Twilio sends a webhook (HTTP POST) to the middleware.
3. The middleware returns TwiML to play an IVR menu.
4. The caller selects a department (1 = Sales, 2 = Support, 3 = Billing).
5. Twilio sends the selection back to the middleware.
6. The middleware queries Salesforce for an existing case by the caller's phone number.
7. If no case exists, the middleware creates a new case in Salesforce.
8. If a case already exists, it informs the caller — **no duplicate is created**.
9. A confirmation message is played to the caller.

---

## Prerequisites

- **Node.js** v18 or later
- **npm** (comes with Node.js)
- **Twilio Account** — [Sign up free](https://www.twilio.com/try-twilio)
- **Salesforce Developer Account** — [Sign up free](https://developer.salesforce.com/signup)
- **ngrok** — To expose localhost to the internet (`npm install -g ngrok`)

---

## Project Structure

```
twilio-middleware/
├── src/
│   ├── config/
│   │   └── salesforce.js          # OAuth2 authentication with Salesforce
│   ├── routes/
│   │   ├── voice.js               # Twilio voice webhook handlers
│   │   └── salesforce.js          # Salesforce case management API
│   ├── services/
│   │   ├── salesforceService.js   # Salesforce business logic (case CRUD)
│   │   └── twilioService.js       # TwiML response builders
│   └── app.js                     # Express app configuration
├── .env.example                   # Environment variable template
├── .gitignore
├── package.json
├── README.md
└── server.js                      # Application entry point
```

---

## Setup Instructions

### 1. Clone the Repository

```bash
git clone https://github.com/<your-username>/twilio-salesforce-middleware.git
cd twilio-salesforce-middleware
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy the example environment file and fill in your credentials:

```bash
cp .env.example .env
```

Edit `.env` with your actual values:

```env
# Salesforce
SF_LOGIN_URL=https://login.salesforce.com
SF_CLIENT_ID=<your_connected_app_consumer_key>
SF_CLIENT_SECRET=<your_connected_app_consumer_secret>
SF_USERNAME=<your_salesforce_username>
SF_PASSWORD=<your_salesforce_password>
SF_SECURITY_TOKEN=<your_salesforce_security_token>

# Twilio
TWILIO_ACCOUNT_SID=<your_twilio_account_sid>
TWILIO_AUTH_TOKEN=<your_twilio_auth_token>
TWILIO_PHONE_NUMBER=<your_twilio_phone_number>

# Server
PORT=3000
```

### 4. Salesforce Connected App Setup

1. Log in to Salesforce → Setup → App Manager → **New Connected App**
2. Enable OAuth Settings with scopes: `Full access (full)` and `Perform requests at any time`
3. Set Callback URL to `https://login.salesforce.com/services/oauth2/callback`
4. After saving, copy the **Consumer Key** and **Consumer Secret** into your `.env`
5. Reset your Security Token: Profile → Settings → Reset My Security Token

### 5. Twilio Setup

1. Log in to Twilio Console
2. Get a free phone number with Voice capability
3. Copy your **Account SID** and **Auth Token** from the dashboard into your `.env`

---

## Running the Server

```bash
# Production
npm start

# Development (auto-restart on file changes)
npm run dev
```

The server starts on `http://localhost:3000`.

---

## Exposing Localhost with ngrok

Twilio needs a public URL to reach your local server:

```bash
ngrok http 3000
```

Copy the `https://` forwarding URL (e.g., `https://abcd-1234.ngrok-free.app`).

---

## Twilio Webhook Configuration

1. Go to **Twilio Console → Phone Numbers → Manage → Active Numbers**
2. Click your phone number
3. Under **Voice Configuration → A Call Comes In**:
   - Type: **Webhook**
   - URL: `https://<your-ngrok-url>/voice/incoming`
   - Method: **HTTP POST**
4. Click **Save Configuration**

---

## Twilio Studio IVR Setup

For a visual IVR flow using Twilio Studio:

1. Go to **Twilio Console → Studio → Flows → Create New Flow**
2. Name: `Inbound IVR Flow` → Start from scratch
3. Add widgets in this order:
   - **Say/Play** → Welcome message
   - **Gather Input on Call** → Prompt for department selection (1, 2, 3)
   - **Split Based On** → Route based on the digit pressed
   - **Make HTTP Request** → POST to `https://<ngrok-url>/voice/gather`
     - Set HTTP parameters: `Digits` = (gathered digit), `From` = `{{trigger.call.From}}`
   - **Say/Play** → Read back the HTTP response
4. Connect the flow to your phone number:
   - Phone Number settings → A Call Comes In → **Studio Flow** → Select your flow

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/voice/incoming` | Twilio webhook — returns IVR menu TwiML |
| `POST` | `/voice/gather` | Twilio webhook — processes key press, creates case |
| `GET` | `/salesforce/case?phone=<number>` | Look up a case by phone number |
| `POST` | `/salesforce/case` | Manually create a case (with duplicate prevention) |
| `GET` | `/health` | Health check endpoint |

### Example: Look Up a Case

```bash
curl "http://localhost:3000/salesforce/case?phone=+1234567890"
```

### Example: Create a Case

```bash
curl -X POST http://localhost:3000/salesforce/case \
  -H "Content-Type: application/json" \
  -d '{"phone": "+1234567890", "subject": "Test Inquiry", "description": "Test case"}'
```

---

## Testing

### Manual Testing Steps

1. **Start the server**: `npm start`
2. **Start ngrok**: `ngrok http 3000`
3. **Update Twilio webhook** with the ngrok URL
4. **Call your Twilio number** from any phone
5. **Press 1, 2, or 3** when prompted
6. **Check Salesforce** → Cases tab → verify the new case appears
7. **Call again from the same number** → verify no duplicate case is created and you hear a different message

### API Testing

```bash
# Test case creation
curl -X POST http://localhost:3000/salesforce/case \
  -H "Content-Type: application/json" \
  -d '{"phone": "+1234567890", "subject": "Test"}'

# Test duplicate prevention (run the same command again)
curl -X POST http://localhost:3000/salesforce/case \
  -H "Content-Type: application/json" \
  -d '{"phone": "+1234567890", "subject": "Test"}'
# Response should show: "created": false
```

---

## Duplicate Prevention Logic

The middleware prevents duplicate cases using a simple check:

1. Before creating a new case, it runs a **SOQL query** against Salesforce:
   ```sql
   SELECT Id, CaseNumber, Subject, Status, SuppliedPhone
   FROM Case
   WHERE SuppliedPhone = '<phone_number>' AND Status != 'Closed'
   ORDER BY CreatedDate DESC LIMIT 1
   ```
2. If an **open case** already exists for that phone number → **skip creation**, return existing case info.
3. If **no open case** exists → **create a new case**.
4. Closed cases are not considered duplicates, allowing repeat callers to get new cases after their previous case has been resolved.

---

## Error Handling

- **Authentication errors**: If Salesforce OAuth2 fails, the middleware logs the error and returns a user-friendly voice message.
- **API errors**: All Salesforce API calls are wrapped in try/catch blocks with descriptive error messages.
- **Invalid IVR input**: If the caller presses an invalid key, they hear an error message and the call ends gracefully.
- **Missing parameters**: API endpoints validate required fields and return 400 status codes with helpful error messages.
- **Token caching**: The OAuth2 token is cached for 1 hour to minimize authentication requests and avoid rate limits.

---

## Technologies Used

- **Node.js** + **Express.js** — Backend middleware framework
- **Twilio SDK** — TwiML generation for voice responses
- **Axios** — HTTP client for Salesforce REST API calls
- **Salesforce REST API v59.0** — Case creation and querying
- **OAuth2 (Username-Password Flow)** — Salesforce authentication
- **dotenv** — Environment variable management
- **morgan** — HTTP request logging
