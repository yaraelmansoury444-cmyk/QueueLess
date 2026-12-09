// Date helpers. Every queue belongs to ONE day, written as a "YYYY-MM-DD" text
// in Egypt's time zone, so "today" is the same for the server and the customer.
const TIME_ZONE = "Africa/Cairo";
const MAX_DAYS_AHEAD = 7;

// Today's date in Cairo, e.g. "2026-12-09".
function todayInCairo() {
  // The "en-CA" format happens to be YYYY-MM-DD.
  return new Date().toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
}

// True if the text is a real date written as YYYY-MM-DD.
function isDateString(text) {
  if (typeof text !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return false;
  }
  const [year, month, day] = text.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

// Adds whole days to a "YYYY-MM-DD" text, e.g. addDays("2026-12-30", 3) -> "2027-01-02".
function addDays(dateString, days) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

// Checks a date a customer wants to book. Returns an error message, or null if it is fine.
// "YYYY-MM-DD" texts can be compared with < and > because they sort like dates.
function checkBookingDate(dateString) {
  if (!isDateString(dateString)) {
    return "Please choose a valid date";
  }
  const today = todayInCairo();
  if (dateString < today) {
    return "You cannot book a date in the past";
  }
  if (dateString > addDays(today, MAX_DAYS_AHEAD)) {
    return `You can book at most ${MAX_DAYS_AHEAD} days ahead`;
  }
  return null;
}

module.exports = { todayInCairo, isDateString, addDays, checkBookingDate, MAX_DAYS_AHEAD };
