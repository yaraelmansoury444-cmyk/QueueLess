import { useEffect, useState } from "react";
import { api } from "../api.js";
import BusinessForm from "../components/BusinessForm.jsx";

function MyBusinesses() {
  const [businesses, setBusinesses] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadBusinesses() {
    try {
      setBusinesses(await api("/businesses/mine"));
    } catch (err) {
      setError(err.message);
    }
  }

  // Load the owner's businesses once when the page opens.
  useEffect(() => {
    api("/businesses/mine")
      .then(setBusinesses)
      .catch((err) => setError(err.message));
  }, []);

  async function createBusiness(form) {
    setError("");
    try {
      await api("/businesses", { method: "POST", body: form });
      setShowCreate(false);
      setMessage("Business created");
      loadBusinesses();
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateBusiness(id, form) {
    setError("");
    try {
      await api(`/businesses/${id}`, { method: "PUT", body: form });
      setEditingId(null);
      setMessage("Changes saved");
      loadBusinesses();
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleQueue(id) {
    setError("");
    try {
      const updated = await api(`/businesses/${id}/queue`, { method: "PATCH" });
      setMessage(updated.isQueueOpen ? "Queue opened" : "Queue closed");
      loadBusinesses();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteBusiness(id) {
    if (!window.confirm("Delete this business?")) return;
    setError("");
    try {
      await api(`/businesses/${id}`, { method: "DELETE" });
      setMessage("Business deleted");
      loadBusinesses();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <h2>My businesses</h2>
      {message && <p>{message}</p>}
      {error && <p className="error">{error}</p>}

      {showCreate ? (
        <BusinessForm saveLabel="Create business" onSave={createBusiness} onCancel={() => setShowCreate(false)} />
      ) : (
        <button onClick={() => setShowCreate(true)}>Add a business</button>
      )}

      {businesses.length === 0 && !showCreate && <p>You have no businesses yet.</p>}

      <ul className="business-list">
        {businesses.map((business) => (
          <li key={business._id} className="business-item">
            {editingId === business._id ? (
              <BusinessForm
                initial={business}
                saveLabel="Save changes"
                onSave={(form) => updateBusiness(business._id, form)}
                onCancel={() => setEditingId(null)}
              />
            ) : (
              <>
                <h3>
                  {business.name}{" "}
                  <span className={`badge ${business.isQueueOpen !== false ? "badge-open" : "badge-closed"}`}>
                    {business.isQueueOpen !== false ? "Queue open" : "Queue closed"}
                  </span>
                </h3>
                <p>{business.category} · {business.location}</p>
                {business.openingHours && <p>Open: {business.openingHours}</p>}
                {business.services && business.services.length > 0 && <p>Services: {business.services.join(", ")}</p>}
                <p>
                  About {business.avgServiceMinutes || 10} min per customer
                  {business.maxQueueSize ? ` · max ${business.maxQueueSize} bookings per day` : ""}
                </p>
                {business.description && <p>{business.description}</p>}
                <div className="form-buttons">
                  <button onClick={() => setEditingId(business._id)}>Edit</button>
                  <button onClick={() => deleteBusiness(business._id)}>Delete</button>
                  <button className="secondary" onClick={() => toggleQueue(business._id)}>
                    {business.isQueueOpen !== false ? "Close queue" : "Open queue"}
                  </button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default MyBusinesses;
