import { useState } from "react";

const emptyForm = { name: "", category: "", description: "", location: "", openingHours: "" };

// The form used both to create a business and to edit one.
// `initial` holds the values to start with; `onSave` gets the filled-in values.
function BusinessForm({ initial, onSave, onCancel, saveLabel }) {
  const [form, setForm] = useState({ ...emptyForm, ...initial });

  function update(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleSubmit(e) {
    e.preventDefault();
    onSave(form);
  }

  return (
    <form className="business-form" onSubmit={handleSubmit}>
      <label>Name<input name="name" value={form.name} onChange={update} required /></label>
      <label>
        Category
        <input name="category" value={form.category} onChange={update} placeholder="e.g. Clinic, Barber shop" required />
      </label>
      <label>Location<input name="location" value={form.location} onChange={update} required /></label>
      <label>
        Opening hours
        <input name="openingHours" value={form.openingHours} onChange={update} placeholder="e.g. Sun–Thu 9:00–17:00" />
      </label>
      <label>Description<textarea name="description" value={form.description} onChange={update} rows={3} /></label>
      <div className="form-buttons">
        <button type="submit">{saveLabel}</button>
        {onCancel && <button type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

export default BusinessForm;
