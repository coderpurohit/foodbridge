import crypto from 'crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { Organization } from '../models/Organization.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendPasswordResetEmail } from '../utils/mailer.js';

const signToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role, email: user.email, name: user.name },
    process.env.JWT_SECRET || 'foodbridge-jwt-secret-key-change-in-production',
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

const sanitizeUser = (user) => {
  const obj = user.toObject ? user.toObject() : { ...user };
  delete obj.passwordHash;
  delete obj.resetPasswordToken;
  delete obj.resetPasswordExpires;
  return obj;
};

export const register = asyncHandler(async (req, res) => {
  const { name, email, phone, role, organizationName, organizationType, password } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS) || 10;
  const passwordHash = await bcrypt.hash(password, saltRounds);

  let organizationId = null;
  if (organizationName && organizationName.trim() && (role === 'donor' || role === 'ngo')) {
    const org = await Organization.create({
      name: organizationName.trim(),
      type: organizationType === 'ngo' || role === 'ngo' ? 'ngo' : 'donor',
      contactInfo: { email: email.toLowerCase(), phone },
      verificationStatus: role === 'donor' ? 'verified' : 'pending',
    });
    organizationId = org._id;
  }

  const user = await User.create({
    name: name.trim(),
    email: email.toLowerCase().trim(),
    phone: phone?.trim() || undefined,
    role,
    passwordHash,
    organization: organizationId,
    verificationStatus: role === 'ngo' ? 'pending' : 'verified',
  });

  const populatedUser = await User.findById(user._id).populate('organization');
  const token = signToken(populatedUser);

  res.status(201).json({
    token,
    user: sanitizeUser(populatedUser),
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase().trim() })
    .select('+passwordHash')
    .populate('organization');

  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signToken(user);
  res.json({
    token,
    user: sanitizeUser(user),
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, bio, website } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) throw new AppError('User not found', 404);

  if (name !== undefined) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (bio !== undefined) user.profile.bio = bio;
  if (website !== undefined) user.profile.website = website;

  await user.save();
  const updated = await User.findById(user._id).populate('organization');
  res.json({ user: sanitizeUser(updated) });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user) throw new AppError('User not found', 404);

  const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Current password is incorrect.', 400);
  }

  const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS) || 10;
  user.passwordHash = await bcrypt.hash(newPassword, saltRounds);
  await user.save();

  res.json({ message: 'Password updated successfully.' });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase().trim() });

  if (!user) {
    return res.json({
      message: 'If an account with that email exists, a password reset link has been generated.',
    });
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

  user.resetPasswordToken = hashedToken;
  user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
  await user.save({ validateBeforeSave: false });

  const frontendBase = (process.env.FRONTEND_URL || process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')[0]
    .trim();
  const fullResetUrl = `${frontendBase}/reset-password?token=${rawToken}`;

  let emailResult = { sent: false };
  try {
    emailResult = await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl: fullResetUrl,
    });
  } catch (err) {
    console.error('SMTP email send failed:', err.message);
    emailResult = { sent: false, reason: 'smtp_auth_failed', error: err.message };
  }

  if (emailResult.sent) {
    return res.json({
      emailSent: true,
      message: `A password reset link has been sent to ${user.email}. It is valid for 15 minutes.`,
    });
  }

  const fallbackMessage =
    emailResult.reason === 'smtp_auth_failed'
      ? `Email delivery failed (${emailResult.error}). Check your 16-character Gmail App Password in SMTP_PASS inside backend/.env and restart the backend.`
      : 'SMTP email is not configured on this server yet. Add SMTP_HOST, SMTP_USER, and SMTP_PASS in backend/.env to send real emails.';

  const responsePayload = {
    emailSent: false,
    message: fallbackMessage,
  };

  if (process.env.NODE_ENV !== 'production') {
    responsePayload.resetToken = rawToken;
    responsePayload.resetUrl = `/reset-password?token=${rawToken}`;
  }

  res.json(responsePayload);
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: new Date() },
  }).select('+passwordHash +resetPasswordToken +resetPasswordExpires');

  if (!user) {
    throw new AppError('Reset token is invalid or has expired.', 400);
  }

  const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS) || 10;
  user.passwordHash = await bcrypt.hash(newPassword, saltRounds);
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();

  res.json({ message: 'Password has been reset successfully. You can now log in.' });
});

export const submitNgoVerification = asyncHandler(async (req, res) => {
  const { organizationName, registrationNumber, city, phone } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) throw new AppError('User not found', 404);

  user.phone = phone;
  let org;
  if (user.organization) {
    org = await Organization.findByIdAndUpdate(
      user.organization,
      {
        name: organizationName,
        registrationNumber,
        'address.city': city,
        'contactInfo.phone': phone,
        'contactInfo.email': user.email,
      },
      { new: true }
    );
  } else {
    org = await Organization.create({
      name: organizationName,
      type: user.role === 'ngo' ? 'ngo' : 'donor',
      registrationNumber,
      address: { city },
      contactInfo: { email: user.email, phone },
      verificationStatus: 'pending',
    });
    user.organization = org._id;
  }

  await user.save();
  const updated = await User.findById(user._id).populate('organization');
  res.json({
    message: 'Verification details submitted. An admin will review and approve your NGO account.',
    user: sanitizeUser(updated),
  });
});
