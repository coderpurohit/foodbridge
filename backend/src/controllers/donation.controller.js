import mongoose from 'mongoose';
import { Donation } from '../models/Donation.js';
import { Reservation } from '../models/Reservation.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const toRad = (deg) => (deg * Math.PI) / 180;
const calcDistanceKm = (lat1, lng1, lat2, lng2) => {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
};
export const listDonations = asyncHandler(async (req, res) => {
  const { status, category, foodType, search, mine, lat, lng, page = 1, limit = 20 } = req.query;

  // Mark expired available donations
  await Donation.updateMany(
    { status: 'AVAILABLE', collectBy: { $lt: new Date() } },
    { $set: { status: 'EXPIRED' } }
  );

  const filter = {};
  if (status) filter.status = status;
  if (category) filter.category = category;
  if (foodType) filter.foodType = foodType;
  if (mine === 'true' && req.user) filter.donor = req.user._id;
  if (search) {
    filter.$or = [
      { title: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
      { pickupAddress: { $regex: search, $options: 'i' } },
    ];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [donations, total] = await Promise.all([
    Donation.find(filter)
      .populate('donor', 'name email phone verificationStatus organization')
      .populate('reservedBy', 'name email phone organization')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    Donation.countDocuments(filter),
  ]);

    const userLat = lat !== undefined ? Number(lat) : null;
  const userLng = lng !== undefined ? Number(lng) : null;
  let enriched = donations.map((d) => {
    const obj = d.toObject ? d.toObject() : { ...d };
    const coords = obj.location?.coordinates;
    if (Number.isFinite(userLat) && Number.isFinite(userLng) && Array.isArray(coords) && coords.length === 2) {
      obj.distanceKm = calcDistanceKm(userLat, userLng, coords[1], coords[0]);
    } else {
      obj.distanceKm = null;
    }
    return obj;
  });
  if (Number.isFinite(userLat) && Number.isFinite(userLng)) {
    enriched.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
  }

  res.json({
    donations: enriched,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

export const getDonationById = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw new AppError('Invalid donation ID.', 400);
  }

  const donation = await Donation.findById(req.params.id)
    .populate('donor', 'name email phone verificationStatus organization')
    .populate('reservedBy', 'name email phone organization')
    .populate({
      path: 'reservationRequests',
      populate: { path: 'requester', select: 'name email phone verificationStatus organization' },
    });

  if (!donation) {
    throw new AppError('Donation not found.', 404);
  }

  if (donation.status === 'AVAILABLE' && donation.collectBy < new Date()) {
    donation.status = 'EXPIRED';
    await donation.save();
  }

  res.json({ donation });
});

export const createDonation = asyncHandler(async (req, res) => {
  const data = { ...req.body };

  if (new Date(data.collectBy) <= new Date(data.preparedAt)) {
    throw new AppError('Collection deadline must be after preparation time.', 400);
  }
  if (new Date(data.collectBy) <= new Date()) {
    throw new AppError('Collection deadline must be in the future.', 400);
  }
  if (!data.imageUrl) delete data.imageUrl;

  const donation = await Donation.create({
    ...data,
    donor: req.user._id,
    status: 'AVAILABLE',
  });

  const populated = await Donation.findById(donation._id).populate(
    'donor',
    'name email phone verificationStatus organization'
  );

  res.status(201).json({ donation: populated });
});

export const updateDonation = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw new AppError('Invalid donation ID.', 400);
  }

  const donation = await Donation.findById(req.params.id);
  if (!donation) throw new AppError('Donation not found.', 404);

  const isOwner = donation.donor.toString() === req.user._id.toString();
  if (!isOwner && req.user.role !== 'admin') {
    throw new AppError('You are not authorized to update this donation.', 403);
  }

  if (!['AVAILABLE', 'RESERVED'].includes(donation.status)) {
    throw new AppError(`Cannot edit donation in ${donation.status} status.`, 400);
  }

  const updates = { ...req.body };
  if (updates.imageUrl === '') updates.imageUrl = null;

  Object.assign(donation, updates);
  await donation.save();

  const populated = await Donation.findById(donation._id)
    .populate('donor', 'name email phone verificationStatus organization')
    .populate('reservedBy', 'name email phone organization');

  res.json({ donation: populated });
});

export const cancelDonation = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw new AppError('Invalid donation ID.', 400);
  }

  const donation = await Donation.findById(req.params.id);
  if (!donation) throw new AppError('Donation not found.', 404);

  const isOwner = donation.donor.toString() === req.user._id.toString();
  if (!isOwner && req.user.role !== 'admin') {
    throw new AppError('You are not authorized to cancel this donation.', 403);
  }

  if (['COMPLETED', 'CANCELLED'].includes(donation.status)) {
    throw new AppError(`Donation is already ${donation.status}.`, 400);
  }

  donation.status = 'CANCELLED';
  await donation.save();

  await Reservation.updateMany(
    { donation: donation._id, status: { $in: ['PENDING', 'ACCEPTED'] } },
    { $set: { status: 'REJECTED', donorResponse: 'rejected' } }
  );

  res.json({ donation, message: 'Donation cancelled successfully.' });
});

