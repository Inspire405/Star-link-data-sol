
const express = require("express");
const cors = require("cors");
const nodemailer = require("nodemailer");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "20kb" }));
app.use(cors());app.use(express.static(__dirname));

const records = new Map();

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

app.get("/", (req, res) => {
  res.send("Star Link Data Solutions is running.");
});

app.get("/health", (req, res) => {
  res.json({ ok: true });
});

app.post("/register", async (req, res) => {
  try {
    const { name, phone } = req.body || {};

    if (!name || !phone) {
      return res.status(400).json({
        ok: false,
        message: "Name and phone number are required."
      });
    }

    const id = crypto.randomUUID();

    const record = {
      id,
      name: String(name).slice(0, 100),
      phone: String(phone).slice(0, 30),
      status: "Pending admin approval",
      createdAt: new Date().toISOString()
    };

    records.set(id, record);

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: process.env.EMAIL_TO,
      subject: "New Star Link Registration",
      text: `New registration\nName: ${record.name}\nPhone: ${record.phone}\nStatus: ${record.status}`
    });

    res.json({
      ok: true,
      registrationId: id,
      status: record.status
    });
  } catch (error) {
    console.error("Registration error:", error.message);
    res.status(500).json({
      ok: false,
      message: "Registration could not be completed."
    });
  }
});

app.get("/admin/registrations", (req, res) => {
  if (req.headers.authorization !== `Bearer ${process.env.ADMIN_TOKEN}`) {
    return res.status(401).json({ ok: false });
  }

  res.json([...records.values()]);
});

app.post("/admin/approve/:id", (req, res) => {
  if (req.headers.authorization !== `Bearer ${process.env.ADMIN_TOKEN}`) {
    return res.status(401).json({ ok: false });
  }

  const record = records.get(req.params.id);

  if (!record) {
    return res.status(404).json({ ok: false });
  }

  record.status = "Approved";
  res.json({ ok: true, record });
});

app.listen(PORT, () => {
  console.log(`Star Link Data Solutions running on ${PORT}`);
});
