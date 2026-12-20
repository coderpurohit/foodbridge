import mongoose from 'mongoose';
import { Report } from '../models/Report.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createReport = asyncHandler(async (req, res) => {
  const { reportedType, reportedId, reason, description } = req.body;

  const report = await Report.create({
    reporter: req.user._id,
    reportedType,
    reportedId,
    reason,
    description: description || '',
  });

  const populated = await Report.findById(report._id).populate('reporter', 'name email role');
  res.status(201).json({ report: populated });
});

export const listReports = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (req.user.role !== 'admin') {
    filter.reporter = req.user._id;
  }

  const reports = await Report.find(filter)
    .populate('reporter', 'name email role')
    .populate('resolvedBy', 'name email')
    .sort({ createdAt: -1 });

  res.json({ reports });
});

export const resolveReport = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw new AppError('Invalid report ID.', 400);
  }

  const { status, resolutionNotes } = req.body;
  const report = await Report.findByIdAndUpdate(
    req.params.id,
    {
      status,
      resolutionNotes: resolutionNotes || '',
      resolvedBy: req.user._id,
      resolvedAt: new Date(),
    },
    { new: true, runValidators: true }
  )
    .populate('reporter', 'name email role')
    .populate('resolvedBy', 'name email');

  if (!report) throw new AppError('Report not found.', 404);
  res.json({ report });
});
