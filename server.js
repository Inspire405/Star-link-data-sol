const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname)));

// Telegram Helper Function
async function sendTelegramAlert(messageText) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.warn("Telegram credentials missing in environment variables.");
    return;
  }

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: messageText
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Telegram API error: ${errText}`);
  }
}

// Route 1: Consultation Form Notification
app.post("/api/inquiry", async (req, res) => {
  const { name, email, message } = req.body;

  if (!name || !email || !message) {
    return res.status(400).json({ error: "All fields are required." });
  }

  try {
    await sendTelegramAlert(
      `New Consultation Inquiry:\nName: ${name}\nEmail: ${email}\nDetails: ${message}`
    );
    return res.json({ ok: true, message: "Inquiry sent successfully." });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Failed to send Telegram alert." });
  }
});

// Route 2: Non-sensitive Admin Review Alert
app.post("/api/notify-admin", async (req, res) => {
  const { contactNumber, stage } = req.body;

  if (!contactNumber) {
    return res.status(400).json({ error: "Contact number is required." });
  }

  try {
    await sendTelegramAlert(
      `Admin Approval Needed:\nAccount: ${contactNumber}\nStage: ${stage || "Pending Review"}`
    );
    return res.json({ ok: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Failed to notify admin." });
  }
});

// Serve index.html for all other routes
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
