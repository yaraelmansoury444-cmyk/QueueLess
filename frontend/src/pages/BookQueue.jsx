import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";

function BookQueue() {
  const [businesses, setBusinesses] = useState([]);
  const [search, setSearch] = useState("");
  const [booking, setBooking] = useState(null);
  const [bookedBusiness, setBookedBusiness] = useState(null);
  const [error, setError] = useState("");

  // Load all businesses once when the page opens.
  useEffect(() => {
    api("/bookings/businesses")
      .then(setBusinesses)
      .catch((err) => setError(err.message));
  }, []);

  async function handleSearch(e) {
    e.preventDefault();
    setError("");
    try {
      setBusinesses(await api(`/bookings/businesses?search=${encodeURIComponent(search)}`));
    } catch (err) {
      setError(err.message);
    }
  }

  async function bookPlace(business) {
    setError("");
    try {
      const newBooking = await api("/bookings", { method: "POST", body: { businessId: business._id } });
      setBooking(newBooking);
      setBookedBusiness(business);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <h2>Book a place in a queue</h2>

      {booking && (
        <div className="confirmation">
          <h3>You're in the queue at {bookedBusiness.name}!</h3>
          <p>Your queue number: <strong>#{booking.queueNumber}</strong></p>
          <p>Status: {booking.status}</p>
          <p>Estimated waiting time: about {booking.estimatedWaitingTime} minutes</p>
          <Link to="/my-bookings">See all my bookings</Link>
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

      {error && <p className="error">{error}</p>}
      {businesses.length === 0 && <p>No businesses found.</p>}

      <ul className="business-list">
        {businesses.map((business) => (
          <li key={business._id} className="business-item">
            <h3>{business.name}</h3>
            <p>{business.category} · {business.location}</p>
            {business.openingHours && <p>Open: {business.openingHours}</p>}
            {business.description && <p>{business.description}</p>}
            <button onClick={() => bookPlace(business)}>Book a place</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default BookQueue;
