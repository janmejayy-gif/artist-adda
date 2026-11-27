import { useState } from 'react';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { ErrorState, Field, Modal, Select, TextArea, TextInput } from './ui.jsx';

const DEAL_OPTIONS = [
  ['license', 'Licence — right to use the recording'],
  ['distribution', 'Distribution — release and deliver the track'],
  ['collaboration', 'Collaboration — joint release or feature'],
  ['publishing', 'Publishing — composition rights administration'],
];

export function ProposalForm({ open, onClose, submissionId, songTitle, onCreated }) {
  const toast = useToast();
  const [form, setForm] = useState({
    dealType: 'license',
    royaltyPercent: 20,
    advanceAmount: 0,
    currency: 'INR',
    territory: 'Worldwide',
    termMonths: 12,
    exclusivity: false,
    notes: '',
  });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await api.post('/proposals', {
        submissionId,
        ...form,
        royaltyPercent: Number(form.royaltyPercent),
        advanceAmount: Number(form.advanceAmount),
        termMonths: Number(form.termMonths),
      });
      toast.success('Proposal sent', 'The artist has been notified and can accept, decline or counter.');
      onCreated?.(response);
      onClose?.();
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Propose terms${songTitle ? ` — ${songTitle}` : ''}`}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="proposal-form" className="btn btn-primary" disabled={busy}>
            {busy ? 'Sending…' : 'Send proposal'}
          </button>
        </>
      }
    >
      {error ? <ErrorState error={error} /> : null}
      <form id="proposal-form" onSubmit={submit}>
        <Field label="Deal type" htmlFor="dealType">
          <Select
            id="dealType"
            value={form.dealType}
            onChange={(event) => setForm({ ...form, dealType: event.target.value })}
          >
            {DEAL_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-2">
          <Field label="Royalty %" htmlFor="royaltyPercent" hint="Artist share of net receipts.">
            <TextInput
              id="royaltyPercent"
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={form.royaltyPercent}
              onChange={(event) => setForm({ ...form, royaltyPercent: event.target.value })}
            />
          </Field>
          <Field label="Advance" htmlFor="advanceAmount" hint="Recoupable against royalties.">
            <TextInput
              id="advanceAmount"
              type="number"
              min="0"
              step="1000"
              value={form.advanceAmount}
              onChange={(event) => setForm({ ...form, advanceAmount: event.target.value })}
            />
          </Field>
          <Field label="Currency" htmlFor="currency">
            <Select
              id="currency"
              value={form.currency}
              onChange={(event) => setForm({ ...form, currency: event.target.value })}
            >
              <option value="INR">INR</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="GBP">GBP</option>
            </Select>
          </Field>
          <Field label="Term (months)" htmlFor="termMonths">
            <TextInput
              id="termMonths"
              type="number"
              min="0"
              max="600"
              value={form.termMonths}
              onChange={(event) => setForm({ ...form, termMonths: event.target.value })}
            />
          </Field>
        </div>
        <Field label="Territory" htmlFor="territory">
          <TextInput
            id="territory"
            value={form.territory}
            onChange={(event) => setForm({ ...form, territory: event.target.value })}
          />
        </Field>
        <label className="checkbox-row mb-6">
          <input
            type="checkbox"
            checked={form.exclusivity}
            onChange={(event) => setForm({ ...form, exclusivity: event.target.checked })}
          />
          <span>Exclusive within this territory and term.</span>
        </label>
        <Field label="Notes to the artist" htmlFor="notes" optional>
          <TextArea
            id="notes"
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.target.value })}
            placeholder="Release plan, marketing commitment, sync intentions…"
          />
        </Field>
        <p className="field-hint" style={{ marginBottom: 0 }}>
          This proposal records terms only. It never transfers copyright — the artist signs a separate
          agreement to make it effective.
        </p>
      </form>
    </Modal>
  );
}

export default ProposalForm;
