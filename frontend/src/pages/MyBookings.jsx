import { useEffect, useState } from "react";
import { api } from "../api.js";

// Turns a date into the "YYYY-MM-DD" text that <input type="date"> needs.
function toInputDate(date) {
  return new Date(date).toISOString().slice(0, 10);
}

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

  // Load the bookings once when the page opens.
  useEffect(() => {
    api("/my-bookings")
      .then(setBookings)
      .catch((err) => setError(err.message));
  }, []);

  function startEditing(booking) {
    setEditingId(booking._id);
    setNewDate(toInputDate(booking.bookingDate));
  }

  async function saveDate(bookingId) {
    setError("");
    try {
      await api(`/my-bookings/${bookingId}`, { method: "PATCH", body: { bookingDate: newDate } });
      setEditingId(null);
      setMessage("Booking updated");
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

  return (
    <div>
      <h2>My bookings</h2>
      {message && <p>{message}</p>}
      {error && <p className="error">{error}</p>}
      {bookings.length === 0 && <p>You have no bookings yet.</p>}

      <ul className="booking-list">
        {bookings.map((booking) => (
          <li key={booking._id} className="booking-item">
            <div>
              <strong>{booking.business?.name || "Business removed"}</strong>
              <p>Queue number: #{booking.queueNumber}</p>
              <p>Status: <span className={`status status-${booking.status}`}>{booking.status}</span></p>
              <p>Date: {new Date(booking.bookingDate).toLocaleDateString()}</p>
            </div>

            {booking.status === "waiting" && editingId !== booking._id && (
              <div className="booking-actions">
                <button onClick={() => startEditing(booking)}>Change date</button>
                <button onClick={() => cancelBooking(booking._id)}>Cancel booking</button>
              </div>
            )}

            {editingId === booking._id && (
              <div className="booking-actions">
                <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
                <button onClick={() => saveDate(booking._id)}>Save</button>
                <button onClick={() => setEditingId(null)}>Back</button>
              </div>
            )}

            {(booking.status === "cancelled" || booking.status === "completed") && (
              <div className="booking-actions">
                <button onClick={() => removeBooking(booking._id)}>Remove</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default MyBookings;
