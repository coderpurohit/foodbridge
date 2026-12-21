import mongoose, { Schema, model } from 'mongoose';

const userSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [50, 'Name cannot exceed 50 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        'Please provide a valid email address',
      ],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      select: false, // Never return password hash in queries
    },
    memberId: { type: String, unique: true, sparse: true },
    role: {
      type: String,
      enum: ['donor', 'ngo', 'admin'],
      required: [true, 'Role is required'],
    },
    phone: {
      type: String,
      sparse: true,
      trim: true,
    },
    organization: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
    },
    // Defaults to true so accounts created before email verification existed are
    // not locked out. New signups explicitly set this to false in the register flow.
    isEmailVerified: {
      type: Boolean,
      default: true,
    },
    profile: {
      bio: { type: String, maxlength: [500, 'Bio cannot exceed 500 characters'] },
      website: { type: String, match: [/^https?:\/\//i, 'Please provide a valid URL'] },
      profileImage: { type: String },
    },
    resetPasswordToken: { type: String, select: false },
    resetPasswordExpires: { type: Date, select: false },
    emailVerificationToken: { type: String, select: false },
    emailVerificationExpires: { type: Date, select: false },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Index for frequent queries
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ role: 1 });

userSchema.pre('save', function (next) {
  if (!this.memberId) {
    const prefix = this.role === 'ngo' ? 'VOL' : this.role === 'donor' ? 'DON' : 'ADM';
    const rand = Math.floor(100000 + Math.random() * 900000);
    this.memberId = `${prefix}-${rand}`;
  }
  next();
});

export const User = model('User', userSchema);


