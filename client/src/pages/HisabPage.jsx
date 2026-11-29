import { useState } from 'react';
import { Plus, Trash2, CheckCircle2, HandCoins } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import Button from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { TextField } from '../components/ui/Field';
import { ErrorState } from '../components/ui/States';
import { RowsSkeleton, StatsSkeleton } from '../components/ui/Skeleton';
import { hisabApi } from '../services/api';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { formatPrice, timeAgo } from '../utils/format';
import { OPERATORS } from '../utils/constants';
import { useLiveData } from '../hooks/useLiveData';

const EMPTY = { people: OPERATORS, settlements: [], balances: [], entries: [], totalEntries: 0 };

/** The family hisab: saved copy first, kept fresh (see useLiveData). */
function useHisab() {
  const { data, setData, status, error, refresh } = useLiveData('hisab', hisabApi.get, EMPTY);
  return { ...data, status, error, refresh, setData };
}

/** "નારણભાઈને જયદીપ પાસેથી" — who takes from whom. */
const takesFrom = (from, to) => `${from}ને ${to} પાસેથી`;

function PersonPicker({ label, people, value, onChange, disabled, error }) {
  return (
    <fieldset>
      <legend className="mb-2 text-[14px] font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {people.map((name) => {
          const on = value === name;
          return (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={disabled === name}
              onClick={() => onChange(name)}
              className={`h-10 rounded-[10px] border px-4 text-[14px] font-medium transition-colors disabled:opacity-35 ${
                on ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-surface text-ink hover:bg-surface-2'
              }`}
            >
              {name}
            </button>
          );
        })}
      </div>
      {error && <p className="mt-1.5 text-[13px] text-danger">{error}</p>}
    </fieldset>
  );
}

/**
 * Add an entry. `initial` is { kind, from, to, amount } (a payment opened from
 * the settle-up list) or { kind: 'due' } for a new dues entry; null = closed.
 */
function EntryModal({ initial, people, defaultFrom, onClose, onSave }) {
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [lastInitial, setLastInitial] = useState(null);
  if (initial !== lastInitial) {
    setLastInitial(initial);
    setErrors({});
    if (initial) {
      const from = initial.from || defaultFrom || '';
      setForm({ kind: initial.kind, from, to: initial.to || '', amount: initial.amount ? String(initial.amount) : '', note: '' });
    }
  }
  if (!initial || !form) return null;

  const payment = form.kind === 'payment';
  const set = (key, value) => {
    setForm((f) => ({ ...f, [key]: value, ...(key === 'from' && f.to === value && { to: '' }) }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const amount = Number(form.amount);
    const next = {};
    if (!form.from) next.from = 'નામ પસંદ કરો.';
    if (!form.to) next.to = 'નામ પસંદ કરો.';
    if (!form.amount || !Number.isFinite(amount) || amount <= 0) next.amount = 'રકમ લખો.';
    if (Object.keys(next).length) return setErrors(next);
    setSaving(true);
    const result = await onSave({ ...form, amount });
    setSaving(false);
    if (result === true) onClose();
    else if (result) setErrors(result);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={payment ? 'ચૂકવણી નોંધો' : 'નવી એન્ટ્રી'}
      footer={
        <>
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            રદ કરો
          </Button>
          <Button type="submit" form="hisab-entry-form" className="flex-1" loading={saving}>
            સાચવો
          </Button>
        </>
      }
    >
      <form id="hisab-entry-form" onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <div className="flex rounded-[var(--radius-control)] border border-line-strong bg-surface p-1" role="group" aria-label="એન્ટ્રીનો પ્રકાર">
          {[
            ['due', 'લેવાના છે'],
            ['payment', 'પૈસા મળ્યા'],
          ].map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              aria-pressed={form.kind === kind}
              onClick={() => set('kind', kind)}
              className={`h-9 flex-1 rounded-lg text-[14px] font-medium transition-colors ${
                form.kind === kind ? 'bg-brand-soft text-brand-text' : 'text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <PersonPicker
          label={payment ? 'કોને પૈસા મળ્યા?' : 'કોને લેવાના છે?'}
          people={people}
          value={form.from}
          onChange={(v) => set('from', v)}
          error={errors.from}
        />
        <PersonPicker
          label={payment ? 'કોણે આપ્યા?' : 'કોની પાસેથી?'}
          people={people}
          value={form.to}
          onChange={(v) => set('to', v)}
          disabled={form.from}
          error={errors.to}
        />
        <TextField
          label="રકમ (₹)"
          value={form.amount}
          onChange={(e) => set('amount', e.target.value.replace(/[^\d.]/g, ''))}
          error={errors.amount}
          inputMode="decimal"
          placeholder="0"
          className="num text-[18px] font-semibold"
        />
        <TextField
          label="નોંધ"
          optional
          value={form.note}
          onChange={(e) => set('note', e.target.value)}
          maxLength={120}
          placeholder={payment ? 'જેમ કે: રોકડા આપ્યા' : 'જેમ કે: દૂધના પૈસા'}
        />
        {form.from && form.to && Number(form.amount) > 0 && (
          <p className="rounded-lg bg-surface-2 px-3 py-2 text-[14px]">
            {takesFrom(form.from, form.to)} <span className="num font-bold">{formatPrice(Number(form.amount))}</span>{' '}
            {payment ? 'મળ્યા' : 'લેવાના'}
          </p>
        )}
      </form>
    </Modal>
  );
}

/** Soft-delete confirmation: asks who is deleting, since everyone shares one login. */
function DeleteModal({ entry, people, defaultName, onClose, onConfirm }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [lastEntry, setLastEntry] = useState(null);
  if (entry !== lastEntry) {
    setLastEntry(entry);
    setName(defaultName || '');
    setError('');
  }
  if (!entry) return null;

  const confirm = async () => {
    if (!name) return setError('નામ પસંદ કરો.');
    setBusy(true);
    const done = await onConfirm(entry, name);
    setBusy(false);
    if (done) onClose();
  };

  return (
    <Modal
      open
      onClose={() => !busy && onClose()}
      title="એન્ટ્રી કાઢી નાખવી છે?"
      footer={
        <>
          <Button variant="secondary" className="flex-1" onClick={onClose} disabled={busy}>
            રદ કરો
          </Button>
          <Button variant="danger" className="flex-1" onClick={confirm} loading={busy}>
            કાઢી નાખો
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-[15px]">
          “{takesFrom(entry.from, entry.to)} <span className="num font-bold">{formatPrice(entry.amount)}</span>{' '}
          {entry.kind === 'payment' ? 'મળ્યા' : 'લેવાના'}” હિસાબમાંથી નીકળી જશે. યાદીમાં કોણે કાઢી તે સાથે દેખાતી રહેશે.
        </p>
        <PersonPicker
          label="કોણ કાઢી રહ્યું છે?"
          people={people}
          value={name}
          onChange={(v) => {
            setName(v);
            setError('');
          }}
          error={error}
        />
      </div>
    </Modal>
  );
}

function BalanceTiles({ balances }) {
  return (
    <div className="grid grid-cols-3 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line">
      {balances.map(({ person, amount }) => (
        <div key={person} className="bg-surface px-2 py-3 text-center">
          <p className="truncate text-[13px] font-semibold">{person}</p>
          <p className={`num mt-0.5 text-[18px] font-bold ${amount > 0 ? 'text-ok' : amount < 0 ? 'text-danger' : 'text-muted'}`}>
            {formatPrice(Math.abs(amount))}
          </p>
          <p className="text-[12px] text-muted">{amount > 0 ? 'લેવાના' : amount < 0 ? 'આપવાના' : 'સરભર'}</p>
        </div>
      ))}
    </div>
  );
}

export default function HisabPage() {
  const { people, settlements, balances, entries, totalEntries, status, error, refresh, setData } = useHisab();
  const { operator, update: updateSettings } = useSettings();
  const toast = useToast();
  const [modal, setModal] = useState(null);
  const [confirmEntry, setConfirmEntry] = useState(null);

  const saveEntry = async (entry) => {
    try {
      setData(await hisabApi.addEntry(entry));
      if (entry.kind === 'due' && entry.from !== operator) updateSettings({ operator: entry.from });
      toast.success(entry.kind === 'payment' ? 'ચૂકવણી નોંધાઈ' : 'એન્ટ્રી ઉમેરાઈ');
      return true;
    } catch (err) {
      if (err.fields) return err.fields;
      toast.error(err.message);
      return false;
    }
  };

  const deleteEntry = async (entry, deletedBy) => {
    try {
      setData(await hisabApi.deleteEntry(entry._id, deletedBy));
      if (deletedBy !== operator) updateSettings({ operator: deletedBy });
      toast.success('એન્ટ્રી કાઢી નાખી');
      return true;
    } catch (err) {
      toast.error(err.message);
      if (err.code === 'ALREADY_DELETED') refresh();
      return false;
    }
  };

  return (
    <>
      <PageHeader
        title="હિસાબ"
        subtitle="ત્રણેય વચ્ચેની લેવડ-દેવડ"
        actions={
          <Button icon={Plus} onClick={() => setModal({ kind: 'due' })}>
            નવી એન્ટ્રી
          </Button>
        }
      />

      {status === 'loading' && (
        <div className="flex flex-col gap-4">
          <StatsSkeleton />
          <RowsSkeleton rows={4} label="હિસાબ લોડ થઈ રહ્યો છે" />
        </div>
      )}
      {status === 'error' && <ErrorState message={error?.message} onRetry={refresh} />}

      {status === 'ready' && (
        <div className="flex flex-col gap-5">
          {error && (
            <p className="rounded-lg bg-warn-soft px-3 py-2 text-[13px] text-warn" role="status">
              {error.message} દેખાતો હિસાબ જૂનો હોઈ શકે છે.{' '}
              <button type="button" onClick={refresh} className="font-semibold underline">
                ફરી પ્રયાસ કરો
              </button>
            </p>
          )}

          <section>
            <h2 className="mb-2 text-[16px] font-semibold">કોને કોની પાસેથી લેવાના</h2>
            {settlements.length === 0 ? (
              <div className="flex items-center gap-2 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3.5 text-[15px] font-medium text-ok">
                <CheckCircle2 className="size-5" />
                બધો હિસાબ સરભર છે
              </div>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
                {settlements.map((s) => (
                  <li key={`${s.from}-${s.to}`} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] text-muted">{takesFrom(s.from, s.to)}</p>
                      <p className="num text-[20px] font-bold text-ink">{formatPrice(s.amount)}</p>
                    </div>
                    <Button variant="soft" size="sm" icon={HandCoins} onClick={() => setModal({ kind: 'payment', ...s })}>
                      ચૂકવાયા
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {balances.length > 0 && <BalanceTiles balances={balances} />}

          <section>
            <h2 className="mb-2 text-[16px] font-semibold">
              બધી એન્ટ્રી {totalEntries > 0 && <span className="num text-[13px] font-normal text-muted">({totalEntries})</span>}
            </h2>
            {entries.length === 0 ? (
              <p className="rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3.5 text-[14px] text-muted">
                હજી કોઈ એન્ટ્રી નથી. ઉપર “નવી એન્ટ્રી” દબાવો.
              </p>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
                {entries.map((e) => {
                  const deleted = Boolean(e.deletedAt);
                  return (
                    <li key={e._id} className={`flex items-center gap-2 px-4 py-2.5 ${deleted ? 'bg-surface-2/60' : ''}`}>
                      {/* Deleted entries stay listed, faded, and no longer count in the hisab. */}
                      <div className={`min-w-0 flex-1 ${deleted ? 'opacity-60' : ''}`}>
                        <p className={`text-[14px] leading-snug ${deleted ? 'line-through decoration-1' : ''}`}>
                          {takesFrom(e.from, e.to)} <span className="num font-bold">{formatPrice(e.amount)}</span>{' '}
                          {e.kind === 'payment' ? (
                            <span className={`font-semibold ${deleted ? '' : 'text-ok'}`}>મળ્યા</span>
                          ) : (
                            'લેવાના'
                          )}
                        </p>
                        <p className="truncate text-[12px] text-subtle">
                          {timeAgo(e.createdAt)}
                          {e.note && ` · ${e.note}`}
                        </p>
                        {deleted && (
                          <p className="truncate text-[12px] font-medium text-danger">
                            {e.deletedBy} એ કાઢી નાખી · {timeAgo(e.deletedAt)}
                          </p>
                        )}
                      </div>
                      {!deleted && (
                        <button
                          type="button"
                          onClick={() => setConfirmEntry(e)}
                          aria-label="એન્ટ્રી કાઢી નાખો"
                          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
                        >
                          <Trash2 className="size-[15px]" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {totalEntries > entries.length && (
              <p className="mt-2 text-center text-[12px] text-subtle">
                છેલ્લી <span className="num">{entries.length}</span> એન્ટ્રી બતાવી છે. હિસાબ બધી એન્ટ્રી પરથી ગણાય છે.
              </p>
            )}
          </section>
        </div>
      )}

      <EntryModal initial={modal} people={people} defaultFrom={operator} onClose={() => setModal(null)} onSave={saveEntry} />
      <DeleteModal
        entry={confirmEntry}
        people={people}
        defaultName={operator}
        onClose={() => setConfirmEntry(null)}
        onConfirm={deleteEntry}
      />
    </>
  );
}
