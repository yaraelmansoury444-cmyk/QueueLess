# QueueLess – logic fixes

Every queue is now **one business on one day**. Queue numbers start at 1 for each business every day, positions and waiting times are calculated live, and every status change follows fixed rules.

> **Before testing:** bookings made before this change have no `queueDate`, so they cannot be updated any more. Delete the old test data in MongoDB Atlas once (Data Explorer → `bookings` collection → delete all documents), then test with new bookings.

## Bugs fixed

### Shared (used by use cases 3 and 4)
| What was wrong | What changed | File |
|---|---|---|
| "Today" was not defined anywhere; dates could shift by a day in Egypt's time zone. | All queue days are `"YYYY-MM-DD"` texts in Africa/Cairo time, with helpers for today, adding days and checking a booking date (no past days, at most 7 days ahead). | `backend/utils/dates.js`, `frontend/src/dates.js` |
| Two customers booking at the same moment could get the same number. | A small counter per business per day, increased in one step with `findOneAndUpdate(..., { $inc: { seq: 1 } }, { upsert: true, new: true })`. | `backend/models/QueueCounter.js`, `backend/utils/queueInfo.js` |
| The position and waiting time were saved once and never updated. | `getQueueInfo` calculates `nowServing`, `peopleAhead` and `estimatedWaitingTime` live, whenever bookings are read. | `backend/utils/queueInfo.js` |

### 1. Registration and login (Hazem)
| What was wrong | What changed | File |
|---|---|---|
| The server started even without `JWT_SECRET`, and every login then failed. | Startup stops with a clear message if `MONGODB_URI` or `JWT_SECRET` is missing. | `backend/server.js` |
| Broken JSON and unknown `/api` addresses returned an HTML page. | Both now return `{ message }`, like every other error. | `backend/server.js` |
| The name and email were not trimmed or length-limited, and any email text was accepted. | The name is trimmed (max 60), the email is trimmed and checked, and the password must be 6–100 characters. | `backend/controllers/authController.js`, `backend/models/User.js` |
| The app logged the user out whenever `/auth/me` failed, even when the server simply wasn't running. | The token is only removed when the server answers 401. | `frontend/src/AuthContext.jsx`, `frontend/src/api.js` (errors now carry `status`) |

### 2. Business management (Yara)
| What was wrong | What changed | File |
|---|---|---|
| A business couldn't close its queue, set its service time, or list services. | New fields: `isQueueOpen`, `avgServiceMinutes` (1–240, default 10), `maxQueueSize` (optional) and `services`, each validated. | `backend/models/Business.js`, `backend/controllers/businessController.js`, `frontend/src/components/BusinessForm.jsx` |
| There was no quick way to open or close a queue. | New `PATCH /api/businesses/:id/queue`, and an "Open/Close queue" button on each card. | `backend/routes/businesses.js`, `frontend/src/pages/MyBusinesses.jsx` |
| Deleting a business left customers' bookings pointing at nothing. | Deleting is blocked (400) while there are waiting or serving bookings. Otherwise, the name is kept on the old bookings first. | `backend/controllers/businessController.js` |
| An invalid `:id` caused a 500 error. | It's checked with `mongoose.isValidObjectId` and returns 404. | `backend/controllers/businessController.js` |
| Text fields weren't trimmed or limited. | They're trimmed, with length limits (name 80, category 50, location 120, description 500). | `backend/models/Business.js`, `backend/controllers/businessController.js` |

### 3. Queue booking (Waleed)
| What was wrong | What changed | File |
|---|---|---|
| Queue numbers kept growing forever. | Bookings have a `queueDate`, and numbers come from that day's counter, so they start at 1 every day. Customers book today, or up to 7 days ahead. | `backend/models/Booking.js`, `backend/controllers/bookingController.js`, `frontend/src/pages/BookQueue.jsx` |
| Nothing stopped a number being given twice. | Unique index `{ business, queueDate, queueNumber }`. | `backend/models/Booking.js` |
| "Already in this queue" looked at every day. | It checks the same business on the same day only. | `backend/utils/queueInfo.js` |
| Customers could book a closed or full queue. | Both are rejected with a clear message. | `backend/utils/queueInfo.js` |
| An invalid `businessId` gave a 500. | It's checked, and returns 400. | `backend/controllers/bookingController.js` |
| The hard-coded 10 minutes per customer. | The estimate uses the business's `avgServiceMinutes`. | `backend/utils/queueInfo.js` |
| The business list didn't show whether a queue was open. | It shows "Queue open/closed" and "Waiting today", and the Book button is disabled when the queue is closed. | `backend/controllers/bookingController.js`, `frontend/src/pages/BookQueue.jsx` |
| Customer history lost the business name if the business was deleted. | `businessName` is stored on each booking. | `backend/models/Booking.js` |

### 4. Booking management (Amr)
| What was wrong | What changed | File |
|---|---|---|
| "Change date" kept the old queue number. | Moving a booking puts it at the end of the new day's queue, with a new number. All the booking rules are checked again. | `backend/controllers/myBookingsController.js` |
| The date picker used `toISOString()`, which can show the wrong day in Egypt. | It uses Cairo-time `"YYYY-MM-DD"` dates. | `frontend/src/pages/MyBookings.jsx` |
| The customer never saw their position, and the estimate was out of date. | Each active booking shows "Now serving", "People ahead" and "Estimated wait". The page refreshes every 15 seconds. | `backend/controllers/myBookingsController.js`, `frontend/src/pages/MyBookings.jsx` |
| Active and past bookings were mixed in one list. | The list is split into "Active" and "History". Finished bookings (completed, cancelled, no-show) can be removed from History. | `frontend/src/pages/MyBookings.jsx` |
| It wasn't recorded who cancelled a booking. | `cancelledBy: "customer"` is saved. | `backend/controllers/myBookingsController.js` |
| An invalid `:id` gave a 500. | It's checked, and returns 404. | `backend/controllers/myBookingsController.js` |

### 5. Queue management (Maya)
| What was wrong | What changed | File |
|---|---|---|
| Any status change was allowed, e.g. completed → waiting. | A fixed set of rules: waiting → serving / cancelled / no-show; serving → completed / no-show. Completed, cancelled and no-show are final. | `backend/controllers/queueController.js` |
| Several customers could be "serving" at once. | **Rule:** only one customer is served per queue. To serve someone else, the owner must first complete the current customer or mark them no-show (409 otherwise). A unique partial index also enforces this in the database. | `backend/controllers/queueController.js`, `backend/models/Booking.js` |
| "Call next" mixed all days, and a double click skipped a customer. | It only works on today's queue. The page sends who it shows as "now serving", and if the queue has already moved on, the request is refused, so no one is skipped. The next customer is picked in one step with `findOneAndUpdate`, and the button is disabled while the request runs. | `backend/controllers/queueController.js`, `frontend/src/pages/QueueManagement.jsx` |
| The owner could only see one big list. | `GET /api/queue/:businessId?date=YYYY-MM-DD` (today by default) returns that day's active queue plus counts: booked, served, waiting, no-shows. | `backend/controllers/queueController.js` |
| The page needed a reload to show new bookings, and offered statuses that weren't allowed. | There's a day picker and day counts, each row shows only the allowed buttons (Serve / Complete / No-show / Cancel), and the page refreshes every 10 seconds. | `frontend/src/pages/QueueManagement.jsx` |
| Owner cancellations weren't recorded, and there was no "no-show" status. | `cancelledBy: "owner"` is saved, and "no-show" is added to the status list. | `backend/controllers/queueController.js`, `backend/models/Booking.js` |

### Other problems found while reading the code
- Unknown `/api` addresses and broken JSON returned HTML instead of `{ message }`. This is fixed in `server.js`.
- Two owner requests at the same moment could both change the same booking. Status updates now only apply if the booking still has the status that was checked (`findOneAndUpdate` with the old status in the filter).
- `api.js` errors didn't carry the HTTP status, so the pages couldn't tell a 401 from a network error. This is fixed.

### Known limits (kept simple on purpose)
- If many people book the last free place at exactly the same moment, `maxQueueSize` can be passed by one or two. Queue numbers themselves are always unique.
- There's no automatic "no-show" after a timeout. The owner marks no-shows by hand.

## Manual test checklist

Use two browsers or a normal and a private window: one logged in as the business owner and one as a customer. A third customer needs another private window or browser.

1. **Numbering and daily reset**
   - Owner: create a business with 15 minutes per customer.
   - Customer A books for today and gets **#1**. Customer B books for today and gets **#2**.
   - Customer A books the same business for tomorrow and gets **#1** again.
2. **No double booking:** customer A tries to book the same business today again. The app shows "You already have a place in this queue on that day".
3. **Closed, past and full queues are rejected**
   - Owner: click **Close queue**. Customers see "Queue closed" and the button is disabled. Open the queue again.
   - Choosing a past day isn't possible in the picker. Sending one directly gets the message "You cannot book a date in the past".
   - Owner: set the maximum bookings per day to 2. A third customer gets "This queue is full for that day".
4. **Live position**
   - Customer B's My bookings shows "People ahead: 1" and "Estimated wait: ~15 min".
   - Owner clicks **Call next customer**. Within 15 seconds, customer B sees "Now serving #1".
   - Owner clicks **Call next** again. Customer B sees "It's your turn now!".
5. **Status rules**
   - A completed booking shows no buttons, so it can't go back to waiting.
   - With one customer serving, clicking **Serve** on another gives "Number X is being served. Complete it or mark it as no-show first."
6. **Double click is safe:** double-click **Call next customer** fast. The queue moves forward by one only, and nobody is marked completed without being served.
7. **Delete protection**
   - Owner tries to delete a business that still has waiting customers. The app shows "This business still has N active booking(s)".
   - Cancel those bookings, then delete the business. Customers' history still shows its name.
8. **Change date:** a customer with #2 today clicks **Change date** and picks tomorrow, where #1 and #2 already exist. They get **#3** and see the message "Your new queue number is #3".
9. **Auto refresh:** keep the owner's Queue page open, and let a customer book in the other window. The new booking appears within 10 seconds without reloading.
10. **Bad input:** opening `/api/businesses/abc` (as an owner) returns a 404 `{ message }`, not a crash.
