import { useEffect, useState } from "react";
import { api } from "../api.js";
import { todayInCairo, addDays, formatDay, MAX_DAYS_AHEAD } from "../dates.js";

const REFRESH_EVERY_MS = 15000; // 15 seconds

function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [newDate, setNewDate] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadBookings() {
    try {
      setBookings(await api("/my-bookings"));
    } catch (err) {
      setError(err.message);
    }
  }

  // Load the bookings when the page opens, then again every 15 seconds
  // so the position and waiting time stay up to date. Stop when the page closes.
  useEffect(() => {
    function refresh() {
      api("/my-bookings")
        .then(setBookings)
        .catch((err) => setError(err.message));
    }
    refresh();
    const timer = setInterval(refresh, REFRESH_EVERY_MS);
    return () => clearInterval(timer);
  }, []);

  function startEditing(booking) {
    setEditingId(booking._id);
    setNewDate(booking.queueDate);
  }

  async function saveDate(bookingId) {
    setError("");
    try {
      const moved = await api(`/my-bookings/${bookingId}`, { method: "PATCH", body: { queueDate: newDate } });
      setEditingId(null);
      setMessage(`Moved to ${formatDay(moved.queueDate)}. Your new queue number is #${moved.queueNumber}.`);
      loadBookings();
    } catch (err) {
      setError(err.message);
    }
  }

  async function cancelBooking(bookingId) {
    if (!window.confirm("Cancel this booking?")) return;
    setError("");
    try {
      await api(`/my-bookings/${bookingId}/cancel`, { method: "PATCH" });
      setMessage("Booking cancelled");
      loadBookings();
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeBooking(bookingId) {
    if (!window.confirm("Remove this booking from your history?")) return;
    setError("");
    try {
      await api(`/my-bookings/${bookingId}`, { method: "DELETE" });
      setMessage("Booking removed");
      loadBookings();
    } catch (err) {
      setError(err.message);
    }
  }

  const today = todayInCairo();
  // Active = still waiting or being served, today or on a later day.
  // A waiting booking whose day has passed has expired, so it moves to History.
  const isActive = (b) => (b.status === "waiting" || b.status === "serving") && b.queueDate >= today;
  const active = bookings.filter(isActive);
  const history = bookings.filter((b) => !isActive(b));

  // The business name, even if the business was deleted later.
  const businessName = (booking) => (booking.business && booking.business.name) || booking.businessName || "Business removed";

  return (
    <div>
      <h2>My bookings</h2>
      {message && <p>{message}</p>}
      {error && <p className="error">{error}</p>}

      <h3>Active</h3>
      {active.length === 0 && <p>You have no active bookings.</p>}
      <ul className="booking-list">
        {active.map((booking) => (
          <li key={booking._id} className="booking-item">
            <div>
              <strong>{businessName(booking)}</strong>
              <p>Day: {formatDay(booking.queueDate)}</p>
              <p>Queue number: <strong>#{booking.queueNumber}</strong></p>
              <p>Status: <span className={`status status-${booking.status}`}>{booking.status}</span></p>
              {booking.status === "serving" ? (
                <p><strong>It's your turn now!</strong></p>
              ) : (
                <>
                  <p>Now serving: {booking.nowServing ? `#${booking.nowServing}` : "nobody yet"}</p>
                  <p>People ahead: {booking.peopleAhead}</p>
                  <p>Estimated wait: ~{booking.estimatedWaitingTime} min</p>
                </>
              )}
            </div>

            {booking.status === "waiting" && editingId !== booking._id && (
              <div className="booking-actions">
                <button onClick={() => startEditing(booking)}>Change date</button>
                <button onClick={() => cancelBooking(booking._id)}>Cancel booking</button>
              </div>
            )}

            {editingId === booking._id && (
              <div className="booking-actions">
                <input
                  type="date"
                  value={newDate}
                  min={today}
                  max={addDays(today, MAX_DAYS_AHEAD)}
                  onChange={(e) => setNewDate(e.target.value)}
                />
                <button onClick={() => saveDate(booking._id)}>Save</button>
                <button onClick={() => setEditingId(null)}>Back</button>
              </div>
            )}
          </li>
        ))}
      </ul>

      <h3>History</h3>
      {history.length === 0 && <p>No past bookings yet.</p>}
      <ul className="booking-list">
        {history.map((booking) => (
          <li key={booking._id} className="booking-item">
            <div>
              <strong>{businessName(booking)}</strong>
              <p>Day: {formatDay(booking.queueDate)} · Queue number #{booking.queueNumber}</p>
              {booking.status === "waiting" || booking.status === "serving" ? (
                <p>Status: <span className="status status-no-show">expired</span> (the day has passed)</p>
              ) : (
                <p>
                  Status: <span className={`status status-${booking.status}`}>{booking.status}</span>
                  {booking.cancelledBy === "owner" && " (by the business)"}
                </p>
              )}
            </div>
            <div className="booking-actions">
              <button onClick={() => removeBooking(booking._id)}>Remove from history</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default MyBookings;
