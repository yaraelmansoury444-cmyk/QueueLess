import { useEffect, useState } from "react";
import { api } from "../api.js";
import { todayInCairo, formatDay } from "../dates.js";

const REFRESH_EVERY_MS = 10000; // 10 seconds

// The buttons each row shows, depending on the booking's status.
// This matches the rules on the back end (queueController NEXT_STATUSES).
const ACTIONS = {
  waiting: [
    { status: "serving", label: "Serve" },
    { status: "no-show", label: "No-show" },
    { status: "cancelled", label: "Cancel" }
  ],
  serving: [
    { status: "completed", label: "Complete" },
    { status: "no-show", label: "No-show" }
  ]
};

function QueueManagement() {
  const [businesses, setBusinesses] = useState([]);
  const [businessId, setBusinessId] = useState("");
  const [date, setDate] = useState(todayInCairo());
  const [data, setData] = useState(null); // { queue, nowServing, stats, isToday }
  const [busy, setBusy] = useState(false); // true while a button's request is running
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // 1. Load the owner's businesses once, and pick the first one.
  useEffect(() => {
    api("/queue/my-businesses")
      .then((list) => {
        setBusinesses(list);
        if (list.length > 0) setBusinessId(list[0]._id);
      })
      .catch((err) => setError(err.message));
  }, []);

  async function loadQueue() {
    if (!businessId) return;
    try {
      setData(await api(`/queue/${businessId}?date=${date}`));
    } catch (err) {
      setError(err.message);
    }
  }

  // 2. Load the chosen business's queue for the chosen day, and refresh it every
  //    10 seconds so new bookings appear without reloading. Stop when the page closes.
  useEffect(() => {
    if (!businessId) return;
    function refresh() {
      api(`/queue/${businessId}?date=${date}`)
        .then(setData)
        .catch((err) => setError(err.message));
    }
    refresh();
    const timer = setInterval(refresh, REFRESH_EVERY_MS);
    return () => clearInterval(timer);
  }, [businessId, date]);

  async function changeStatus(bookingId, status) {
    setError("");
    setBusy(true);
    try {
      await api(`/queue/bookings/${bookingId}`, { method: "PATCH", body: { status } });
      setMessage("Status updated");
    } catch (err) {
      setError(err.message);
    } finally {
      await loadQueue();
      setBusy(false);
    }
  }

  async function callNext() {
    setError("");
    setBusy(true); // the button is disabled until this finishes, so a double click does nothing
    const serving = data.queue.find((b) => b.status === "serving");
    try {
      const result = await api(`/queue/${businessId}/next`, {
        method: "POST",
        body: { currentBookingId: serving ? serving._id : null }
      });
      setMessage(result.message);
    } catch (err) {
      setError(err.message);
    } finally {
      await loadQueue();
      setBusy(false);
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

  const serving = data && data.queue.find((b) => b.status === "serving");

  return (
    <div>
      <h2>Queue management</h2>

      <div className="queue-controls">
        <label>
          Business{" "}
          <select value={businessId} onChange={(e) => setBusinessId(e.target.value)}>
            {businesses.map((b) => (
              <option key={b._id} value={b._id}>{b.name}</option>
            ))}
          </select>
        </label>
        <label>
          Day{" "}
          <input type="date" value={date} onChange={(e) => setDate(e.target.value || todayInCairo())} />
        </label>
      </div>

      {data && (
        <>
          <div className="stats">
            <div><strong>{data.stats.totalBooked}</strong><span>Booked</span></div>
            <div><strong>{data.stats.waiting}</strong><span>Waiting</span></div>
            <div><strong>{data.stats.served}</strong><span>Served</span></div>
            <div><strong>{data.stats.noShows}</strong><span>No-shows</span></div>
          </div>

          <p>
            {formatDay(data.date)} · Now serving:{" "}
            <strong>{serving ? `#${serving.queueNumber} ${serving.customer?.name || ""}` : "nobody"}</strong>
          </p>
          {data.isToday ? (
            <button onClick={callNext} disabled={busy}>
              {busy ? "Please wait..." : "Call next customer"}
            </button>
          ) : (
            <p>You can call customers only in today's queue.</p>
          )}
        </>
      )}

      {message && <p>{message}</p>}
      {error && <p className="error">{error}</p>}

      <h3>Current queue ({data ? data.queue.length : 0})</h3>
      {data && data.queue.length === 0 && <p>No one is waiting.</p>}
      <ul className="queue-list">
        {data && data.queue.map((booking) => (
          <li key={booking._id} className="queue-item">
            <span className="queue-number">#{booking.queueNumber}</span>
            <span>{booking.customer?.name}</span>
            <span className={`status status-${booking.status}`}>{booking.status}</span>
            <span className="row-actions">
              {(ACTIONS[booking.status] || [])
                .filter((action) => data.isToday || action.status !== "serving")
                .map((action) => (
                  <button
                    key={action.status}
                    className={action.status === "serving" || action.status === "completed" ? "" : "secondary"}
                    disabled={busy}
                    onClick={() => changeStatus(booking._id, action.status)}
                  >
                    {action.label}
                  </button>
                ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default QueueManagement;
