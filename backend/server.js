const express = require("express");
const cors = require("cors");
require("dotenv").config();
const connectDB = require("./db");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

// Each use case adds its router here, e.g.
app.use("/api/auth", require("./routes/auth"));             // 1. Registration and login
// app.use("/api/businesses", require("./routes/businesses")); // 2. Business management
// app.use("/api/bookings", require("./routes/bookings"));     // 3 & 4. Queue booking / booking management
app.use("/api/my-bookings", require("./routes/myBookings")); // 4. Booking management
app.use("/api/queue", require("./routes/queue"));            // 5. Queue management

const PORT = process.env.PORT || 3000;

connectDB()
  .then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
