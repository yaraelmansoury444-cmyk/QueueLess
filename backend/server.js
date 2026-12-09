const express = require("express");
const cors = require("cors");
require("dotenv").config();
const connectDB = require("./db");

// Stop right away, with a clear message, if a required setting is missing.
const missing = ["MONGODB_URI", "JWT_SECRET"].filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.error(`Missing ${missing.join(" and ")} in backend/.env. Copy backend/.env.example and fill it in.`);
  process.exit(1);
}

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

// Each use case adds its router here.
app.use("/api/auth", require("./routes/auth"));             // 1. Registration and login
app.use("/api/businesses", require("./routes/businesses"));  // 2. Business management
app.use("/api/bookings", require("./routes/bookings"));      // 3. Queue booking
app.use("/api/my-bookings", require("./routes/myBookings")); // 4. Booking management
app.use("/api/queue", require("./routes/queue"));            // 5. Queue management

// Unknown API address: answer in the same { message } format as everything else.
app.use("/api", (req, res) => {
  res.status(404).json({ message: "Not found" });
});

// Any other error (for example a request with broken JSON) also gets { message }.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  res.status(status).json({ message: status === 500 ? "Something went wrong on the server" : err.message });
});

const PORT = process.env.PORT || 3000;

connectDB()
  .then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
