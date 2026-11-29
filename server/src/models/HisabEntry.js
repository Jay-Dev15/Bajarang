import mongoose from 'mongoose';

// The family members who keep accounts with each other.
// Must match OPERATORS in client/src/utils/constants.js.
export const PEOPLE = ['નારણભાઈ', 'વલ્લભભાઈ', 'જયદીપ'];

/**
 * One line in the family hisab.
 *
 * kind 'due':     `from` has to TAKE `amount` from `to`   ("from ને to પાસેથી ₹X લેવાના")
 * kind 'payment': `from` RECEIVED `amount` from `to`      ("from ને to પાસેથી ₹X મળ્યા")
 *
 * A due makes `to` owe `from` more; a payment makes `to` owe `from` less.
 * Entries are never removed: deleting sets deletedAt / deletedBy, and deleted
 * entries are left out of the calculation.
 */
const hisabEntrySchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['due', 'payment'], required: true },
    from: { type: String, enum: PEOPLE, required: true },
    to: { type: String, enum: PEOPLE, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    note: { type: String, trim: true, maxlength: 120, default: '' },
    // Soft delete: the entry stays visible in the list but no longer counts.
    deletedAt: { type: Date, default: null },
    deletedBy: { type: String, enum: [...PEOPLE, ''], default: '' },
  },
  { timestamps: true }
);

hisabEntrySchema.index({ createdAt: -1 });

export default mongoose.model('HisabEntry', hisabEntrySchema);
