import { User } from '../models/User.js';
import { Donation } from '../models/Donation.js';
import { Reservation } from '../models/Reservation.js';
import { Report } from '../models/Report.js';
import { Organization } from '../models/Organization.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listUsers = asyncHandler(async (req, res) => {
  const { role, verificationStatus, search } = req.query;
  const filter = {};
  if (role) filter.role = role;
  if (verificationStatus) filter.verificationStatus = verificationStatus;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  const users = await User.find(filter)
    .populate('organization')
    .sort({ createdAt: -1 });

  res.json({ users });
});

export const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).populate('organization');
  if (!user) throw new AppError('User not found.', 404);
  res.json({ user });
});

export const updateVerificationStatus = asyncHandler(async (req, res) => {
  const { verificationStatus } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found.', 404);

  user.verificationStatus = verificationStatus;
  await user.save();

  if (user.organization) {
    await Organization.findByIdAndUpdate(user.organization, {
      verificationStatus,
      verifiedBy: req.user._id,
      verifiedAt: new Date(),
    });
  }

  const updated = await User.findById(user._id).populate('organization');
  res.json({ user: updated });
});

export const getDashboardStats = asyncHandler(async (req, res) => {
  const [
    totalUsers,
    pendingNgos,
    totalDonations,
    availableDonations,
    completedDonations,
    totalReservations,
    pendingReports,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'ngo', verificationStatus: 'pending' }),
    Donation.countDocuments(),
    Donation.countDocuments({ status: 'AVAILABLE' }),
    Donation.countDocuments({ status: 'COMPLETED' }),
    Reservation.countDocuments(),
    Report.countDocuments({ status: 'PENDING' }),
  ]);

  res.json({
    stats: {
      totalUsers,
      pendingNgos,
      totalDonations,
      availableDonations,
      completedDonations,
      totalReservations,
      pendingReports,
    },
  });
});
