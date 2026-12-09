import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { todayInCairo, addDays, formatDay, MAX_DAYS_AHEAD } from "../dates.js";

function BookQueue() {
  const today = todayInCairo();
  const [businesses, setBusinesses] = useState([]);
  const [search, setSearch] = useState("");
  const [queueDate, setQueueDate] = useState(today);
  const [booking, setBooking] = useState(null);
  const [bookingId, setBookingId] = useState(null); // business being booked right now
  const [error, setError] = useState("");

  async function loadBusinesses(searchText) {
    try {
      const query = searchText ? `?search=${encodeURIComponent(searchText)}` : "";
      setBusinesses(await api(`/bookings/businesses${query}`));
    } catch (err) {
      setError(err.message);
    }
  }

  // Load all businesses once when the page opens.
  useEffect(() => {
    api("/bookings/businesses")
      .then(setBusinesses)
      .catch((err) => setError(err.message));
  }, []);

  function handleSearch(e) {
    e.preventDefault();
    setError("");
    loadBusinesses(search);
  }

  async function bookPlace(business) {
    setError("");
    setBookingId(business._id);
    try {
      const newBooking = await api("/bookings", {
        method: "POST",
        body: { businessId: business._id, queueDate }
      });
      setBooking(newBooking);
      loadBusinesses(search); // refresh the "waiting today" counts
    } catch (err) {
      setError(err.message);
    } finally {
      setBookingId(null);
    }
  }

  return (
    <div>
      <h2>Book a place in a queue</h2>

      {booking && (
        <div className="confirmation">
          <h3>You're in the queue at {booking.businessName}!</h3>
          <p>Your queue number: <strong>#{booking.queueNumber}</strong></p>
          <p>Day: {formatDay(booking.queueDate)}</p>
          <p>Status: <span className="status status-waiting">{booking.status}</span></p>
          <p>Now serving: {booking.nowServing ? `#${booking.nowServing}` : "nobody yet"}</p>
          <p>People ahead of you: {booking.peopleAhead}</p>
          <p>Estimated wait: about {booking.estimatedWaitingTime} minutes</p>
          <Link to="/my-bookings">Follow it live in My bookings</Link>
        </div>
      )}

      <form className="search-form" onSubmit={handleSearch}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, category or location"
        />
        <button type="submit">Search</button>
      </form>

      <label className="date-picker">
        Day of your visit{" "}
        <input
          type="date"
          value={queueDate}
          min={today}
          max={addDays(today, MAX_DAYS_AHEAD)}
          onChange={(e) => setQueueDate(e.target.value)}
        />
      </label>

      {error && <p className="error">{error}</p>}
      {businesses.length === 0 && <p>No businesses found.</p>}

      <ul className="business-list">
        {businesses.map((business) => (
          <li key={business._id} className="business-item">
            <h3>
              {business.name}{" "}
              <span className={`badge ${business.isQueueOpen ? "badge-open" : "badge-closed"}`}>
                {business.isQueueOpen ? "Queue open" : "Queue closed"}
              </span>
            </h3>
            <p>{business.category} · {business.location}</p>
            {business.openingHours && <p>Open: {business.openingHours}</p>}
            {business.services && business.services.length > 0 && <p>Services: {business.services.join(", ")}</p>}
            {business.description && <p>{business.description}</p>}
            <p>Waiting today: {business.waitingToday} · about {business.avgServiceMinutes || 10} min per customer</p>
            <button
              onClick={() => bookPlace(business)}
              disabled={!business.isQueueOpen || bookingId === business._id}
            >
              {bookingId === business._id ? "Booking..." : `Book for ${queueDate === today ? "today" : formatDay(queueDate)}`}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default BookQueue;
