import mongoose, { Schema, model } from 'mongoose';

const organizationSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Organization name is required'],
      trim: true,
      minlength: [2, 'Organization name must be at least 2 characters'],
      maxlength: [100, 'Organization name cannot exceed 100 characters'],
    },
    type: {
      type: String,
      enum: ['donor', 'ngo'],
      required: [true, 'Organization type is required'],
    },
    registrationNumber: {
      type: String,
      sparse: true,
      trim: true,
    },
    address: {
      street: { type: String, trim: true },
      city: { type: String, trim: true },
      state: { type: String, trim: true },
      postalCode: { type: String, trim: true },
      country: { type: String, default: 'India' },
    },
    contactInfo: {
      phone: { type: String, trim: true },
      email: { type: String, lowercase: true, trim: true },
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        validate: {
          validator: (coord) => !coord || coord.length === 0 || coord.length === 2,
          message: 'Location coordinates must be [longitude, latitude]',
        },
      },
      address: { type: String, trim: true },
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
    },
    verifiedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    verifiedAt: {
      type: Date,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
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
)

// Index for geospatial queries
organizationSchema.index({ location: '2dsphere' })
organizationSchema.index({ type: 1, verificationStatus: 1 })

export const Organization = model('Organization', organizationSchema)
