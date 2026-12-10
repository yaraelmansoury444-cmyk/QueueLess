# QueueLess – Online Queue Booking System

**Course:** Electronic Business Development (BINF 503) · Winter 2026
**Instructor:** Dr. Nourhan Hamdi
**Teaching Assistants:** Mr. Nour Gaser, Mr. Omar Alaa, Ms. Mariam Khalid, Mr. Younes Zied, Mr. Mahmoud Hani

## 1. Team


| Name | Student ID | Tutorial group | GitHub username |
|---|---|---|---|
| YARA Mohamed | 16001381 | T9 | yaraelmansoury444-cmyk |
| Mohamed Waleed | 16003272 | T6 | mkhairyprivate-bot |
| Maya Ismail | 16002499 | T9 | mayaismail349-blip |
| Mohamed Amr | 16005398 | T2 | mohamedamrr519 |
| Hazem Ahmed | 16001349 | T4 | hazemfadel12123-droid |

## 2. The idea
QueueLess is an online queue booking system that allows customers to reserve their place in a queue at businesses such as clinics, barber shops, restaurants, and service centers. Customers can book a queue position online, view their queue number, and track their booking status without waiting physically. Business owners can manage their business profiles, organize customer bookings, and update the queue as customers are served. The application aims to reduce waiting time and make queue management easier for both customers and businesses.

## 3. Features

### 3.1 The full product

- User registration and login with customer and business owner roles.
- Business owners can create, view, update, and delete their business profiles.
- Customers can browse and search for available businesses.
- Customers can book a queue position at a selected business.
- Customers can view their queue number and current booking status.
- Customers can update or cancel their bookings.
- Business owners can view and manage customer bookings.
- Business owners can update queue statuses and call the next customer.
- Customers can view estimated waiting times.
- Businesses can manage their opening hours and services.
- Users can view their booking history.

### Customer and business owner roles

Customers use QueueLess to find businesses, book a place in a queue, and follow their queue number and booking status. Business owners create and manage their business profiles, view customer bookings, and update the queue as customers are served.

### 3.2 The use cases we will build

| # | Use case | What the user does | What they see | What is stored |
|---|---|---|---|---|
| 1 | Registration and login | Registers with name, email and password; logs in with email and password | Their home page, with their name in the header | A User, with the password hashed |
| 2 | Business management | Creates, views, updates or deletes their business profile | Their business profile and confirmation of saved changes | Business details and the owner's user ID |
| 3 | Queue booking | Selects a business and books a queue position | Booking confirmation, queue number and booking status | Customer ID, business ID, queue number and booking status |
| 4 | Booking management | Views, updates or cancels their bookings | Their booking details and updated booking status | Updated booking information or cancelled status |
| 5 | Queue management | Views the queue, updates booking statuses and calls the next customer | Current queue and updated customer statuses | Updated booking statuses and queue information |


## 4. Who owns what

| Member | Use case |
|---|---|
| Hazem Ahmed | 1. Registration and login |
| Yara Mohamed | 2. Business Management |
| Mohamed Waleed | 3. Queue booking |
| Mohamed Amr | 4. Booking management |
| Maya Ismail | 5. Queue management |

## 5. Data model

Every queue belongs to one business on one day (`queueDate`, Cairo time). Queue numbers start at 1 for each business every day.

### User

```js
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  password: { type: String, required: true }, // stored hashed, never as plain text
  role: {
    type: String,
    enum: ["customer", "businessOwner"],
    default: "customer"
  }
});
```

### Business

```js
const businessSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  category: { type: String, required: true, trim: true, maxlength: 50 },
  description: { type: String, trim: true, maxlength: 500 },
  location: { type: String, required: true, trim: true, maxlength: 120 },
  openingHours: { type: String, trim: true, maxlength: 100 },
  services: [{ type: String, trim: true, maxlength: 40 }],
  // Customers can only book while the queue is open.
  isQueueOpen: { type: Boolean, default: true },
  // About how long one customer takes, used for the waiting-time estimate.
  avgServiceMinutes: { type: Number, min: 1, max: 240, default: 10 },
  // Optional: the most bookings allowed per day. Empty means no limit.
  maxQueueSize: { type: Number, min: 1, max: 1000 },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  }
}, { timestamps: true });
```

### Booking

```js
const bookingSchema = new mongoose.Schema({
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  business: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Business",
    required: true
  },
  // Kept so the customer's history still shows the name if the business is deleted.
  businessName: { type: String },
  queueNumber: { type: Number, required: true },
  // The day of the queue, as "YYYY-MM-DD" in Cairo time. Numbers start at 1 every day.
  queueDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  // When the booking was made.
  bookingDate: { type: Date, default: Date.now },
  status: {
    type: String,
    enum: ["waiting", "serving", "completed", "cancelled", "no-show"],
    default: "waiting"
  },
  cancelledBy: { type: String, enum: ["customer", "owner"] },
  // The estimate at the moment of booking. The live estimate is calculated
  // every time bookings are read (see utils/queueInfo.js).
  estimatedWaitingTime: { type: Number, default: 0 }
}, { timestamps: true });

// The same queue number can never be given twice in one business's queue on one day.
bookingSchema.index({ business: 1, queueDate: 1, queueNumber: 1 }, { unique: true });

// Only one customer can be "serving" in one business's queue on one day.
bookingSchema.index(
  { business: 1, queueDate: 1 },
  { unique: true, partialFilterExpression: { status: "serving" }, name: "one_serving_per_queue" }
);
```

### QueueCounter

Hands out the queue numbers 1, 2, 3… for one business on one day, so two customers booking at the same moment never get the same number.

```js
// One counter per business per day. It hands out queue numbers 1, 2, 3...
// MongoDB increases "seq" in a single step ($inc), so two customers booking
// at the same moment can never get the same number.
const queueCounterSchema = new mongoose.Schema({
  business: { type: mongoose.Schema.Types.ObjectId, ref: "Business", required: true },
  queueDate: { type: String, required: true }, // "YYYY-MM-DD" (Cairo time)
  seq: { type: Number, default: 0 }
});

queueCounterSchema.index({ business: 1, queueDate: 1 }, { unique: true });
```

## 6. Run it locally

### Back end

```bash
cd backend
npm install
# create backend/.env from backend/.env.example (see the table below)
npm start
```

The API runs on http://localhost:3000.

| Variable in `.env` | What it is |
|---|---|
| `MONGODB_URI` | The connection string of your MongoDB Atlas database |
| `JWT_SECRET` | Any long random text, used to sign login tokens |

### Front end

```bash
cd frontend
npm install
npm run dev
```

The app runs on http://localhost:5173. Start the back end first: the front end calls the API on http://localhost:3000.
