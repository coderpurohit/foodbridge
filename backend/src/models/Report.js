import mongoose, { Schema, model } from 'mongoose';

const reportSchema = new Schema(
  {
    reporter: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reporter reference is required'],
    },
    reportedType: {
      type: String,
      enum: ['donation', 'user'],
      required: [true, 'Reported type is required'],
    },
    reportedId: {
      type: Schema.Types.ObjectId,
      required: [true, 'Reported ID is required'],
    },
    reason: {
      type: String,
      enum: ['expired', 'contaminated', 'incorrect-info', 'spam', 'other'],
      required: [true, 'Reason is required'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    status: {
      type: String,
      enum: ['PENDING', 'REVIEWED', 'RESOLVED', 'DISMISSED'],
      default: 'PENDING',
    },
    resolvedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    resolvedAt: {
      type: Date,
    },
    resolutionNotes: {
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
reportSchema.index({ reportedId: 1, status: 1 })
reportSchema.index({ reportedType: 1, status: 1 })

export const Report = model('Report', reportSchema)