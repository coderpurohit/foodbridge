import mongoose from 'mongoose';
import { Reservation } from '../models/Reservation.js';
import { Donation } from '../models/Donation.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createReservation = asyncHandler(async (req, res) => {
  const { donationId, requestedQuantity, notes } = req.body;

  const donation = await Donation.findById(donationId);
  if (!donation) throw new AppError('Donation not found.', 404);

  if (donation.status !== 'AVAILABLE') {
    throw new AppError(`Donation is currently ${donation.status} and cannot be reserved.`, 400);
  }

  if (donation.collectBy < new Date()) {
    donation.status = 'EXPIRED';
    await donation.save();
    throw new AppError('This donation has already expired.', 400);
  }

  if (requestedQuantity && requestedQuantity > donation.quantity) {
    throw new AppError(`Requested quantity cannot exceed available quantity (${donation.quantity} ${donation.unit}).`, 400);
  }

  const existing = await Reservation.findOne({
    donation: donationId,
    requester: req.user._id,
    status: { $in: ['PENDING', 'ACCEPTED'] },
  });
  if (existing) {
    throw new AppError('You already have an active reservation request for this donation.', 409);
  }

  const reservation = await Reservation.create({
    donation: donationId,
    requester: req.user._id,
    requestedQuantity: requestedQuantity ?? donation.quantity,
    notes: notes || '',
    status: 'PENDING',
    donorResponse: 'pending',
  });

  donation.reservationRequests.push(reservation._id);
  await donation.save();

  const populated = await Reservation.findById(reservation._id)
    .populate('donation')
    .populate('requester', 'name email phone verificationStatus organization');

  res.status(201).json({ reservation: populated });
});

export const listReservations = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = {};
  if (status) filter.status = status;

  if (req.user.role === 'ngo') {
    filter.requester = req.user._id;
  } else if (req.user.role === 'donor') {
    const donorDonations = await Donation.find({ donor: req.user._id }).select('_id');
    filter.donation = { $in: donorDonations.map((d) => d._id) };
  }

  const reservations = await Reservation.find(filter)
    .populate({
      path: 'donation',
      populate: { path: 'donor', select: 'name email phone organization' },
    })
    .populate('requester', 'name email phone verificationStatus organization')
    .sort({ createdAt: -1 });

  res.json({ reservations });
});

export const respondToReservation = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw new AppError('Invalid reservation ID.', 400);
  }

  const { response, notes } = req.body;
  const reservation = await Reservation.findById(req.params.id).populate('donation');
  if (!reservation) throw new AppError('Reservation not found.', 404);

  const donation = await Donation.findById(reservation.donation._id);
  if (!donation) throw new AppError('Associated donation not found.', 404);

  if (donation.donor.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new AppError('Only the donor can respond to this reservation.', 403);
  }

  if (reservation.status !== 'PENDING') {
    throw new AppError(`Reservation is already ${reservation.status}.`, 400);
  }

  if (response === 'accepted') {
    if (donation.status !== 'AVAILABLE') {
      throw new AppError(`Donation is no longer available (status: ${donation.status}).`, 400);
    }

    reservation.status = 'ACCEPTED';
    reservation.donorResponse = 'accepted';
    if (notes) reservation.notes = notes;
    await reservation.save();

    donation.status = 'RESERVED';
    donation.reservedBy = reservation.requester;
    await donation.save();

    // Reject other pending requests for this donation
    await Reservation.updateMany(
      { donation: donation._id, _id: { $ne: reservation._id }, status: 'PENDING' },
      { $set: { status: 'REJECTED', donorResponse: 'rejected' } }
    );
  } else {
    reservation.status = 'REJECTED';
    reservation.donorResponse = 'rejected';
    if (notes) reservation.notes = notes;
    await reservation.save();
  }

  const populated = await Reservation.findById(reservation._id)
    .populate('donation')
    .populate('requester', 'name email phone verificationStatus organization');

  res.json({ reservation: populated });
});

export const confirmPickup = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw new AppError('Invalid reservation ID.', 400);
  }

  const reservation = await Reservation.findById(req.params.id).populate('donation');
  if (!reservation) throw new AppError('Reservation not found.', 404);

  const donation = await Donation.findById(reservation.donation._id);
  const isDonor = donation.donor.toString() === req.user._id.toString();
  const isRequester = reservation.requester.toString() === req.user._id.toString();

  if (!isDonor && !isRequester && req.user.role !== 'admin') {
    throw new AppError('Not authorized to confirm pickup.', 403);
  }

  if (reservation.status !== 'ACCEPTED') {
    throw new AppError('Only accepted reservations can confirm pickup.', 400);
  }

  reservation.pickupConfirmedAt = new Date();
  await reservation.save();

  donation.status = 'PICKUP_CONFIRMED';
  await donation.save();

  res.json({ reservation, donation });
});

export const completeReservation = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw new AppError('Invalid reservation ID.', 400);
  }

  const reservation = await Reservation.findById(req.params.id).populate('donation');
  if (!reservation) throw new AppError('Reservation not found.', 404);

  const donation = await Donation.findById(reservation.donation._id);
  const isDonor = donation.donor.toString() === req.user._id.toString();
  const isRequester = reservation.requester.toString() === req.user._id.toString();

  if (!isDonor && !isRequester && req.user.role !== 'admin') {
    throw new AppError('Not authorized to complete reservation.', 403);
  }

  if (reservation.status !== 'ACCEPTED') {
    throw new AppError('Only accepted reservations can be completed.', 400);
  }

  reservation.status = 'COMPLETED';
  reservation.completedAt = new Date();
  if (!reservation.pickupConfirmedAt) reservation.pickupConfirmedAt = new Date();
  await reservation.save();

  donation.status = 'COMPLETED';
  await donation.save();

  res.json({ reservation, donation });
});

export const withdrawReservation = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw new AppError('Invalid reservation ID.', 400);
  }

  const reservation = await Reservation.findById(req.params.id);
  if (!reservation) throw new AppError('Reservation not found.', 404);

  if (reservation.requester.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new AppError('Not authorized to withdraw this reservation.', 403);
  }

  if (reservation.status !== 'PENDING') {
    throw new AppError('Only pending reservations can be withdrawn.', 400);
  }

  reservation.status = 'WITHDRAWN';
  await reservation.save();

  res.json({ reservation });
});
