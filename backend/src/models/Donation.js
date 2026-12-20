import mongoose, { Schema, model } from 'mongoose';

const donationSchema = new Schema(
  {
    donor: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Donor reference is required'],
    },
    title: {
      type: String,
      required: [true, 'Donation title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: ['vegetarian', 'non-vegetarian', 'bakery', 'dairy', 'produce', 'cooked-meal', 'other'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [0, 'Quantity must be positive'],
    },
    unit: {
      type: String,
      required: [true, 'Unit is required'],
      enum: ['kg', 'g', 'ltr', 'ml', 'plate', 'pack', 'box'],
      default: 'kg',
    },
    foodType: {
      type: String,
      enum: ['vegetarian', 'non-vegetarian'],
      required: true,
    },
    preparedAt: {
      type: Date,
      required: [true, 'Preparation date is required'],
    },
    collectBy: {
      type: Date,
      required: [true, 'Collection deadline is required'],
    },
    pickupAddress: {
      type: String,
      required: [true, 'Pickup address is required'],
      trim: true,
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
    storageInfo: {
      type: String,
      trim: true,
    },
    imageUrl: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ['AVAILABLE', 'RESERVED', 'PICKUP_CONFIRMED', 'COMPLETED', 'EXPIRED', 'CANCELLED'],
      default: 'AVAILABLE',
    },
    reservedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reservationRequests: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Reservation',
      },
    ],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
)

// Indexes for frequent queries
donationSchema.index({ donor: 1, status: 1 })
donationSchema.index({ category: 1, status: 1 })
donationSchema.index({ foodType: 1, status: 1 })
donationSchema.index({ location: '2dsphere' })

export const Donation = model('Donation', donationSchema)
