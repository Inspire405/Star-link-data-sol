const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// Parse JSON and URL-encoded form bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files (including index.html) from the project root
app.use(express.static(path.join(__dirname)));

// In-memory store for verification sessions (use a real database in production)
const sessions = new Map();

function normalizeEcoCash(input) {
  const digits = String(input || "").replace(/\D/g, "");
  if (digits.length === 10 && digits.startsWith("0")) {
    return `+263${digits.slice(1)}`;
  }
  if (digits.length === 9) {
    return `+263${digits}`;
  }
  if (digits.length === 12 && digits.startsWith("263")) {
    return `+${digits}`;
  }
  return null;
}

// Step 1: Submit EcoCash number + 4-digit PIN (awaiting first admin approval)
app.post("/api/submit-pin", (req, res) => {
  const ecocash = normalizeEcoCash(req.body.ecocash);
  const pin = String(req.body.pin || "").trim();

  if (!ecocash) {
    return res.status(400).json({
      error: "Please enter a valid 9-digit EcoCash number after +263."
    });
  }

  if (!/^\d{4}$/.test(pin)) {
    return res.status(400).json({
      error: "Please enter a valid 4-digit PIN."
    });
  }

  const sessionId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  sessions.set(sessionId, {
    id: sessionId,
    ecocash,
    pinEntered: true,
    pinApproved: false,
    sms: null,
    finalApproved: false,
    createdAt: new Date().toISOString()
  });

  return res.json({
    sessionId,
    status: "PENDING_PIN_APPROVAL",
    ecocash
  });
});

// Poll current status for a session
app.get("/api/status/:sessionId", (req, res) => {
  const session = sessions.get(req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: "Session not found." });
  }

  return res.json({
    sessionId: session.id,
    ecocash: session.ecocash,
    pinApproved: session.pinApproved,
    smsSubmitted: Boolean(session.sms),
    finalApproved: session.finalApproved
  });
});

// Step 3: Submit 6-digit SMS code (awaiting final admin approval)
app.post("/api/submit-sms", (req, res) => {
  const session = sessions.get(req.body.sessionId);
  const sms = String(req.body.sms || "").trim();

  if (!session) {
    return res.status(404).json({ error: "Session not found." });
  }

  if (!/^\d{6}$/.test(sms)) {
    return res.status(400).json({
      error: "Please enter a valid 6-digit SMS verification code."
    });
  }

  session.sms = sms;
  return res.json({
    sessionId: session.id,
    status: "PENDING_FINAL_APPROVAL"
  });
});

// Admin helper: list sessions (add authentication before public use)
app.get("/api/admin/sessions", (req, res) => {
  return res.json(Array.from(sessions.values()));
});

// Admin helper: approve PIN step -> unlocks 6-digit SMS screen
app.post("/api/admin/approve-pin/:sessionId", (req, res) => {
  const session = sessions.get(req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: "Session not found." });
  }
  session.pinApproved = true;
  return res.json({ ok: true, session });
});

// Admin helper: approve final step -> marks verification complete
app.post("/api/admin/approve-final/:sessionId", (req, res) => {
  const session = sessions.get(req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: "Session not found." });
  }
  session.finalApproved = true;
  return res.json({ ok: true, session });
});

// Fallback to index.html
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
