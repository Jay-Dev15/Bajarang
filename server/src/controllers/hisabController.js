import HisabEntry, { PEOPLE } from '../models/HisabEntry.js';
import { ok, badRequest, notFound, ApiError } from '../utils/ApiError.js';
import { assertObjectId, cleanString } from '../utils/validate.js';
import { computeHisab } from '../utils/hisab.js';

const ENTRY_NOT_FOUND = 'આ એન્ટ્રી મળી નથી.';
const RECENT_LIMIT = 200;
const MAX_AMOUNT = 10_000_000;

/** Full hisab state: who pays whom, each person's position, and recent entries. */
async function hisabState() {
  const [totals, entries, totalEntries] = await Promise.all([
    // Sums per (kind, from, to) of entries that are not deleted.
    HisabEntry.aggregate([
      { $match: { deletedAt: null } },
      { $group: { _id: { kind: '$kind', from: '$from', to: '$to' }, amount: { $sum: '$amount' } } },
    ]),
    HisabEntry.find({}, { __v: 0, updatedAt: 0 }).sort({ createdAt: -1 }).limit(RECENT_LIMIT).lean(),
    HisabEntry.estimatedDocumentCount(),
  ]);
  const { settlements, balances } = computeHisab(
    PEOPLE,
    totals.map((t) => ({ ...t._id, amount: t.amount }))
  );
  return { people: PEOPLE, settlements, balances, entries, totalEntries };
}

function readEntry(body = {}) {
  const fields = {};
  const kind = body.kind === 'payment' ? 'payment' : 'due';
  if (!PEOPLE.includes(body.from)) fields.from = 'કોને લેવાના છે તે પસંદ કરો.';
  if (!PEOPLE.includes(body.to)) fields.to = 'કોની પાસેથી તે પસંદ કરો.';
  if (!fields.from && !fields.to && body.from === body.to) fields.to = 'બંને નામ એક જ ન હોઈ શકે.';

  const amount = Math.round(Number(body.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) fields.amount = 'રકમ લખો.';
  else if (amount > MAX_AMOUNT) fields.amount = 'રકમ ઘણી મોટી છે.';

  if (Object.keys(fields).length) throw badRequest('ફોર્મમાં કેટલીક માહિતી સુધારો.', fields);
  return { kind, from: body.from, to: body.to, amount, note: cleanString(body.note, 120) };
}

// GET /api/hisab
export async function getHisab(_req, res) {
  ok(res, await hisabState());
}

// POST /api/hisab/entries { kind: 'due' | 'payment', from, to, amount, note? }
export async function createEntry(req, res) {
  await HisabEntry.create(readEntry(req.body));
  ok(res, await hisabState(), 201);
}

// DELETE /api/hisab/entries/:id { deletedBy }
// Soft delete: the entry stays in the list (marked deleted) and stops counting.
export async function deleteEntry(req, res) {
  assertObjectId(req.params.id, ENTRY_NOT_FOUND);
  const deletedBy = req.body?.deletedBy;
  if (!PEOPLE.includes(deletedBy)) {
    throw badRequest('કોણ કાઢી રહ્યું છે તે પસંદ કરો.', { deletedBy: 'કોણ કાઢી રહ્યું છે તે પસંદ કરો.' });
  }
  const entry = await HisabEntry.findById(req.params.id);
  if (!entry) throw notFound(ENTRY_NOT_FOUND);
  if (entry.deletedAt) throw new ApiError(409, 'આ એન્ટ્રી પહેલેથી કાઢી નાખેલી છે.', { code: 'ALREADY_DELETED' });
  entry.deletedAt = new Date();
  entry.deletedBy = deletedBy;
  await entry.save();
  ok(res, await hisabState());
}
