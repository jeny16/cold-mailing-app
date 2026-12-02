import mongoose from 'mongoose';

/** A payment received for freelance work (INR). One row per payment. */
const incomeSchema = new mongoose.Schema(
  {
    project: { type: String, required: true, trim: true, maxlength: 200, index: true },
    client: { type: String, trim: true, default: '', maxlength: 160 },
    amount: { type: Number, required: true, min: 0 },
    // Optional: some historical payments have no known date.
    receivedAt: { type: Date, default: null, index: true },
    // Free-text date when only part of it is known (e.g. "24 May", year unknown)
    dateNote: { type: String, trim: true, default: '', maxlength: 80 },
    notes: { type: String, default: '', maxlength: 2000 },
    // Idempotency key for imported rows
    sourceKey: { type: String, default: undefined },
  },
  { timestamps: true }
);
incomeSchema.index({ sourceKey: 1 }, { unique: true, sparse: true });

export const IncomeEntry = mongoose.model('IncomeEntry', incomeSchema);

