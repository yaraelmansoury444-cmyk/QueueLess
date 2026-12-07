import { useEffect, useState } from "react";
import { api } from "../api.js";

function QueueManagement() {
  const [businesses, setBusinesses] = useState([]);
  const [businessId, setBusinessId] = useState("");
  const [bookings, setBookings] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // 1. Load the owner's businesses once, and pick the first one.
  useEffect(() => {
    api("/queue/my-businesses")
      .then((data) => {
        setBusinesses(data);
        if (data.length > 0) setBusinessId(data[0]._id);
      })
      .catch((err) => setError(err.message));
  }, []);

  // 2. Load the queue of the chosen business.
  async function loadQueue(id) {
    try {
      setBookings(await api(`/queue/${id}`));
    } catch (err) {
      setError(err.message);
    }
  }

  // Load it again whenever the owner picks another business.
  useEffect(() => {
    if (!businessId) return;
    api(`/queue/${businessId}`)
      .then(setBookings)
      .catch((err) => setError(err.message));
  }, [businessId]);

  async function changeStatus(bookingId, status) {
    setError("");
    try {
      await api(`/queue/bookings/${bookingId}`, { method: "PATCH", body: { status } });
      setMessage("Status updated");
      loadQueue(businessId);
    } catch (err) {
      setError(err.message);
    }
  }

  async function callNext() {
    setError("");
    try {
      const data = await api(`/queue/${businessId}/next`, { method: "POST" });
      setMessage(data.message);
      loadQueue(businessId);
    } catch (err) {
      setError(err.message);
    }
  }

  if (businesses.length === 0) {
    return (
      <div>
        <h2>Queue management</h2>
        {error ? <p className="error">{error}</p> : <p>You have no business yet. Create one first.</p>}
      </div>
    );
  }

  const serving = bookings.find((b) => b.status === "serving");

  return (
    <div>
      <h2>Queue management</h2>

      <label>
        Business{" "}
        <select value={businessId} onChange={(e) => setBusinessId(e.target.value)}>
          {businesses.map((b) => (
            <option key={b._id} value={b._id}>{b.name}</option>
          ))}
        </select>
      </label>

      <p>Now serving: <strong>{serving ? `#${serving.queueNumber} ${serving.customer?.name}` : "nobody"}</strong></p>
      <button onClick={callNext}>Call next customer</button>

      {message && <p>{message}</p>}
      {error && <p className="error">{error}</p>}

      <h3>Current queue ({bookings.length})</h3>
      {bookings.length === 0 && <p>No one is waiting.</p>}
      <ul className="queue-list">
        {bookings.map((booking) => (
          <li key={booking._id} className="queue-item">
            <span className="queue-number">#{booking.queueNumber}</span>
            <span>{booking.customer?.name}</span>
            <select
              value={booking.status}
              onChange={(e) => changeStatus(booking._id, e.target.value)}
            >
              <option value="waiting">Waiting</option>
              <option value="serving">Serving</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default QueueManagement;
