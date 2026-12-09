// Date helpers for the pages. Queue days are "YYYY-MM-DD" texts in Cairo time,
// the same as on the back end. We never use toISOString() on a local date,
// because that converts to UTC and can move the day.
const TIME_ZONE = "Africa/Cairo";
export const MAX_DAYS_AHEAD = 7;

// Today's date in Cairo, e.g. "2026-12-09".
export function todayInCairo() {
  return new Date().toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
}

// addDays("2026-12-30", 3) -> "2027-01-02"
export function addDays(dateString, days) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

// "2026-12-09" -> "Wed, 9 Dec 2026"
export function formatDay(dateString) {
  if (!dateString) return "";
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}
