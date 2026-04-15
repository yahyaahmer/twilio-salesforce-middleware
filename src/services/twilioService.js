// TwiML response builders — generates the XML that Twilio reads to
// know what to say/do during a call.

const twilio = require("twilio");
const VoiceResponse = twilio.twiml.VoiceResponse;

// Builds the main IVR menu. Caller hears the options and presses a digit,
// which gets POSTed to gatherUrl by Twilio.
function buildIvrMenu(gatherUrl) {
  const response = new VoiceResponse();

  const gather = response.gather({
    numDigits: 1,
    action: gatherUrl,
    method: "POST",
    timeout: 10,
  });

  gather.say(
    { voice: "alice", language: "en-US" },
    "Welcome to our support line. " +
    "Press 1 for Sales. " +
    "Press 2 for Technical Support. " +
    "Press 3 for Billing."
  );

  // If the caller doesn't press anything, redirect back to the menu
  response.say(
    { voice: "alice" },
    "We didn't receive any input. Please try again."
  );
  response.redirect("/voice/incoming");

  return response.toString();
}

// Simple wrapper — just speaks a message and ends the call
function buildSayResponse(message) {
  const response = new VoiceResponse();
  response.say({ voice: "alice", language: "en-US" }, message);
  return response.toString();
}

module.exports = { buildIvrMenu, buildSayResponse };
