// Shared queue logic used by queue booking (3) and booking management (4).
const Booking = require("../models/Booking");
const QueueCounter = require("../models/QueueCounter");

const ACTIVE = ["waiting", "serving"];
const DEFAULT_SERVICE_MINUTES = 10;

// Gives the next queue number for one business on one day: 1, 2, 3...
// findOneAndUpdate + $inc happens in one step inside MongoDB, so it is safe
// when many customers book at the same moment. upsert creates the counter on first use.
async function takeQueueNumber(businessId, queueDate) {
  const counter = await QueueCounter.findOneAndUpdate(
    { business: businessId, queueDate },
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );
  return counter.seq;
}

// Checks whether a customer may join a business's queue on a day.
// Returns { status, message } when they may not, or null when they may.
// ignoreBookingId: when a customer moves a booking, their own booking is not a duplicate.
async function checkCanJoinQueue(business, queueDate, customerId, ignoreBookingId) {
  if (business.isQueueOpen === false) {
    return { status: 400, message: "This business's queue is closed right now" };
  }

  const duplicateFilter = {
    customer: customerId,
    business: business._id,
    queueDate,
    status: { $in: ACTIVE }
  };
  if (ignoreBookingId) {
    duplicateFilter._id = { $ne: ignoreBookingId };
  }
  const duplicate = await Booking.findOne(duplicateFilter);
  if (duplicate) {
    return { status: 409, message: "You already have a place in this queue on that day" };
  }

  if (business.maxQueueSize) {
    const taken = await Booking.countDocuments({
      business: business._id,
      queueDate,
      status: { $ne: "cancelled" }
    });
    if (taken >= business.maxQueueSize) {
      return { status: 400, message: "This queue is full for that day" };
    }
  }
  return null;
}

// Calculates the live position of an active booking:
//  - nowServing: the number being served in that queue right now (or null)
//  - peopleAhead: waiting customers with a lower number, plus 1 if someone is being served
//  - estimatedWaitingTime: peopleAhead x the business's minutes per customer
async function getQueueInfo(booking, avgServiceMinutes) {
  if (!ACTIVE.includes(booking.status)) {
    return {};
  }
  // booking.business may be just the ID or the full (populated) business.
  const businessId = booking.business._id || booking.business;
  const minutes = avgServiceMinutes || DEFAULT_SERVICE_MINUTES;

  if (booking.status === "serving") {
    return { nowServing: booking.queueNumber, peopleAhead: 0, estimatedWaitingTime: 0 };
  }

  const serving = await Booking.findOne({ business: businessId, queueDate: booking.queueDate, status: "serving" });
  const waitingAhead = await Booking.countDocuments({
    business: businessId,
    queueDate: booking.queueDate,
    status: "waiting",
    queueNumber: { $lt: booking.queueNumber }
  });
  const peopleAhead = waitingAhead + (serving ? 1 : 0);
  return {
    nowServing: serving ? serving.queueNumber : null,
    peopleAhead,
    estimatedWaitingTime: peopleAhead * minutes
  };
}

// Returns the booking as a plain object with the live queue fields added.
async function withQueueInfo(booking, avgServiceMinutes) {
  const info = await getQueueInfo(booking, avgServiceMinutes);
  return { ...booking.toObject(), ...info };
}

// True when MongoDB refused a save because of a unique index (error code 11000).
function isDuplicateKeyError(err) {
  return err && err.code === 11000;
}

module.exports = { takeQueueNumber, checkCanJoinQueue, getQueueInfo, withQueueInfo, isDuplicateKeyError, ACTIVE };
