// Express app config — loads env, sets up parsers, mounts routes

require("dotenv").config();
const express = require("express");
const morgan = require("morgan");

const voiceRoutes = require("./routes/voice");
const salesforceRoutes = require("./routes/salesforce");

const app = express();

// NOTE: Twilio sends webhook data as URL-encoded, so we need both parsers
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(morgan("dev"));

app.use("/voice", voiceRoutes);
app.use("/salesforce", salesforceRoutes);

app.get("/health", (_req, res) => {
  res.json({ status: "ok", uptime: process.uptime() });
});

module.exports = app;
