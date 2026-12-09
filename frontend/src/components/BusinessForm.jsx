import { useState } from "react";

const emptyForm = {
  name: "",
  category: "",
  description: "",
  location: "",
  openingHours: "",
  services: "",
  avgServiceMinutes: 10,
  maxQueueSize: ""
};

// Turns a saved business into form values (services list -> "a, b").
function toFormValues(initial) {
  if (!initial) return emptyForm;
  return {
    ...emptyForm,
    ...initial,
    services: (initial.services || []).join(", "),
    maxQueueSize: initial.maxQueueSize || ""
  };
}

// The form used both to create a business and to edit one.
// `initial` holds the values to start with; `onSave` gets the filled-in values.
function BusinessForm({ initial, onSave, onCancel, saveLabel }) {
  const [form, setForm] = useState(toFormValues(initial));

  function update(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleSubmit(e) {
    e.preventDefault();
    onSave({
      name: form.name,
      category: form.category,
      description: form.description,
      location: form.location,
      openingHours: form.openingHours,
      services: form.services,
      avgServiceMinutes: Number(form.avgServiceMinutes),
      maxQueueSize: form.maxQueueSize === "" ? "" : Number(form.maxQueueSize)
    });
  }

  return (
    <form className="business-form" onSubmit={handleSubmit}>
      <label>Name<input name="name" value={form.name} onChange={update} maxLength={80} required /></label>
      <label>
        Category
        <input name="category" value={form.category} onChange={update} maxLength={50} placeholder="e.g. Clinic, Barber shop" required />
      </label>
      <label>Location<input name="location" value={form.location} onChange={update} maxLength={120} required /></label>
      <label>
        Opening hours
        <input name="openingHours" value={form.openingHours} onChange={update} maxLength={100} placeholder="e.g. Sun–Thu 9:00–17:00" />
      </label>
      <label>
        Services (separate with commas)
        <input name="services" value={form.services} onChange={update} placeholder="e.g. Haircut, Beard trim" />
      </label>
      <label>
        Minutes per customer (for the waiting-time estimate)
        <input name="avgServiceMinutes" type="number" min={1} max={240} value={form.avgServiceMinutes} onChange={update} required />
      </label>
      <label>
        Maximum bookings per day (leave empty for no limit)
        <input name="maxQueueSize" type="number" min={1} max={1000} value={form.maxQueueSize} onChange={update} />
      </label>
      <label>Description<textarea name="description" value={form.description} onChange={update} maxLength={500} rows={3} /></label>
      <div className="form-buttons">
        <button type="submit">{saveLabel}</button>
        {onCancel && <button type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

export default BusinessForm;
