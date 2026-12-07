const jwt = require("jsonwebtoken");

// Checks the "Authorization: Bearer <token>" header and puts { id, role } on req.user.
function protect(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Not logged in" });
  }
  const token = header.split(" ")[1];
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: payload.id, role: payload.role };
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

// Use after protect, e.g. router.post("/", protect, onlyBusinessOwner, createBusiness)
function onlyBusinessOwner(req, res, next) {
  if (req.user.role !== "businessOwner") {
    return res.status(403).json({ message: "Only business owners can do this" });
  }
  next();
}

function onlyCustomer(req, res, next) {
  if (req.user.role !== "customer") {
    return res.status(403).json({ message: "Only customers can do this" });
  }
  next();
}

module.exports = { protect, onlyBusinessOwner, onlyCustomer };
