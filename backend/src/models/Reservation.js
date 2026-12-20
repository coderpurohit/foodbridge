import { Donation } from './Donation.js';
import mongoose, { Schema, model } from 'mongoose';

const reservationSchema = new Schema(
  {
    donation: {
      type: Schema.Types.ObjectId,
      ref: 'Donation',
      required: [true, 'Donation reference is required'],
    },
    requester: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Requester reference is required'],
    },
    requestedQuantity: {
      type: Number,
      default: null,
      validate: {
        validator: function (val) {
          if (val === null) return true; // Partial collection allowed
          return val > 0;
        },
        message: 'Requested quantity must be positive',
      },
    },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'COMPLETED'],
      default: 'PENDING',
    },
    donorResponse: {
      type: String,
      enum: ['pending', 'accepted', 'rejected'],
      default: 'pending',
    },
    pickupConfirmedAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
    notes: {
      type: String,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
)

// Indexes for frequent queries
reservationSchema.index({ donation: 1, status: 1 })
reservationSchema.index({ requester: 1, status: 1 })

// Static method to check if donation can be reserved
reservationSchema.statics.canReserve = async function (donationId) {
  const donation = await Donation.findById(donationId)
  return donation && donation.status === 'AVAILABLE'
}

export const Reservation = model('Reservation', reservationSchema)
