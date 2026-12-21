import crypto from 'crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { Organization } from '../models/Organization.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendPasswordResetEmail, sendVerificationEmail } from '../utils/mailer.js';

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const getFrontendBase = () =>
  (process.env.FRONTEND_URL || process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')[0]
    .trim();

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
  delete obj.emailVerificationToken;
  delete obj.emailVerificationExpires;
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

  const rawToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

  const user = await User.create({
    name: name.trim(),
    email: email.toLowerCase().trim(),
    phone: phone?.trim() || undefined,
    role,
    passwordHash,
    organization: organizationId,
    verificationStatus: role === 'ngo' ? 'pending' : 'verified',
    isEmailVerified: false,
    emailVerificationToken: hashedToken,
    emailVerificationExpires: new Date(Date.now() + VERIFICATION_TTL_MS),
  });

  const verifyUrl = `${getFrontendBase()}/verify-email?token=${rawToken}`;

  let emailResult = { sent: false, reason: 'smtp_not_configured' };
  try {
    emailResult = await sendVerificationEmail({ to: user.email, name: user.name, verifyUrl });
  } catch (err) {
    console.error('Verification email send failed:', err.message);
    emailResult = { sent: false, reason: 'smtp_send_failed', error: err.message };
  }

  const payload = {
    requiresEmailVerification: true,
    emailSent: emailResult.sent,
    email: user.email,
    message: emailResult.sent
      ? `Almost there! We've emailed a verification link to ${user.email}. Verify your email to activate your account.`
      : `Your account was created, but the verification email could not be sent (${emailResult.reason}). Use "Resend verification email" once the mail service is available.`,
  };

  if (!emailResult.sent && process.env.NODE_ENV !== 'production') {
    payload.verifyUrl = `/verify-email?token=${rawToken}`;
    payload.devVerifyToken = rawToken;
  }

  res.status(201).json(payload);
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

  // Only accounts with an explicit `false` are blocked; legacy accounts hydrate
  // to the schema default (true), so no data migration is required.
  if (user.isEmailVerified === false) {
    throw new AppError(
      'Please verify your email address before signing in. Check your inbox for the verification link.',
      403,
      null,
      'EMAIL_NOT_VERIFIED'
    );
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

  const frontendBase = getFrontendBase();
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

export const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.body;
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    emailVerificationToken: hashedToken,
    emailVerificationExpires: { $gt: new Date() },
  }).select('+emailVerificationToken +emailVerificationExpires');

  if (!user) {
    throw new AppError(
      'This verification link is invalid or has expired. Please request a new one.',
      400
    );
  }

  user.isEmailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpires = undefined;
  await user.save({ validateBeforeSave: false });

  res.json({ verified: true, message: 'Your email has been verified. You can now sign in.' });
});

export const resendVerification = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase().trim() });

  // Generic response either way so the endpoint can't be used to enumerate accounts.
  const payload = {
    message: 'If an unverified account exists for that email, a new verification link has been sent.',
  };

  if (!user || user.isEmailVerified) {
    return res.json(payload);
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.emailVerificationToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  user.emailVerificationExpires = new Date(Date.now() + VERIFICATION_TTL_MS);
  await user.save({ validateBeforeSave: false });

  const verifyUrl = `${getFrontendBase()}/verify-email?token=${rawToken}`;

  let emailResult = { sent: false, reason: 'smtp_not_configured' };
  try {
    emailResult = await sendVerificationEmail({ to: user.email, name: user.name, verifyUrl });
  } catch (err) {
    console.error('Verification email resend failed:', err.message);
    emailResult = { sent: false, reason: 'smtp_send_failed', error: err.message };
  }

  payload.emailSent = emailResult.sent;

  if (!emailResult.sent && process.env.NODE_ENV !== 'production') {
    payload.verifyUrl = `/verify-email?token=${rawToken}`;
    payload.devVerifyToken = rawToken;
  }

  res.json(payload);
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
