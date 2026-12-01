'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiPost } from '@/lib/api-client';
import { formatUnits, parseUnits } from '@/lib/money';
import { Button, Field, Input, Notice, Select, Textarea } from '@/components/ui/primitives';

export interface MemberOption {
  userId: string;
  label: string;
}

/**
 * Allocate an unattributed group-wallet receipt: to one member (assignment),
 * split across several (distribution), or to the operator's referral reward
 * fund. Amounts must add up exactly to the receipt; the server checks this again.
 */
type AllocationKind = 'assignment' | 'distribution' | 'referral_fund' | 'operator_float' | 'business_revenue';
const isTopUp = (k: AllocationKind) => k === 'referral_fund' || k === 'operator_float' || k === 'business_revenue';

export function AllocationForm({ depositId, amountBase, decimals, members }: { depositId: string; amountBase: string; decimals: number; members: MemberOption[] }) {
  const router = useRouter();
  const total = formatUnits(BigInt(amountBase), decimals);
  const [kind, setKind] = useState<AllocationKind>('assignment');
  const [lines, setLines] = useState([{ userId: members[0]?.userId ?? '', amount: total }]);
  const [reason, setReason] = useState('');
  const [revenue, setRevenue] = useState({ businessLine: '', periodStart: '', periodEnd: '', evidenceReference: '' });
  const revenueReady =
    revenue.businessLine.trim().length >= 3 && revenue.periodStart !== '' && revenue.periodEnd >= revenue.periodStart && revenue.evidenceReference.trim().length >= 5;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  let sum: bigint | null = 0n;
  try {
    for (const l of lines) sum += parseUnits(l.amount || '0', decimals);
  } catch {
    sum = null;
  }
  const remaining = isTopUp(kind) ? 0n : sum === null ? null : BigInt(amountBase) - sum;

  const setLine = (i: number, patch: Partial<{ userId: string; amount: string }>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  async function submit() {
    const prompt =
      kind === 'assignment'
        ? 'Credit this deposit to the selected member?'
        : kind === 'distribution'
          ? `Distribute ${total} across ${lines.length} members?`
          : kind === 'business_revenue'
            ? `Record ${total} as business revenue for daily returns? Only revenue the business earned, never a participant's capital.`
            : `Add ${total} to the ${kind === 'referral_fund' ? 'referral reward fund' : 'operator float'}? Only send operator money here, never a member's deposit.`;
    if (!window.confirm(prompt)) return;
    setBusy(true);
    setMsg(null);
    const r = await apiPost('/api/admin/allocations', {
      depositId,
      kind,
      reason,
      lines: isTopUp(kind) ? [] : lines,
      ...(kind === 'business_revenue' ? { revenue } : {}),
    });
    setBusy(false);
    if (!r.ok) setMsg({ ok: false, text: r.error ?? 'Failed' });
    else {
      setMsg({ ok: true, text: 'Recorded. It posts within a few seconds.' });
      router.refresh();
    }
  }

  return (
    <div className="space-y-2">
      <Select
        aria-label="Allocation type"
        value={kind}
        onChange={(e) => {
          const k = e.target.value as AllocationKind;
          setKind(k);
          if (k === 'assignment') setLines((ls) => [{ userId: ls[0]?.userId ?? '', amount: total }]);
        }}
      >
        <option value="assignment">Assign to one member</option>
        <option value="distribution">Distribute across members</option>
        <option value="referral_fund">Operator top-up of the referral reward fund</option>
        <option value="operator_float">Operator top-up of the float (for manual adjustments)</option>
        <option value="business_revenue">Business revenue (funds daily returns)</option>
      </Select>
      {kind === 'business_revenue' ? (
        <div className="grid gap-2 sm:grid-cols-2">
          <Input aria-label="Business line" placeholder="Business line (e.g. trading desk A)" value={revenue.businessLine} onChange={(e) => setRevenue((r) => ({ ...r, businessLine: e.target.value }))} className="sm:col-span-2" />
          <Input aria-label="Revenue period start" type="date" value={revenue.periodStart} onChange={(e) => setRevenue((r) => ({ ...r, periodStart: e.target.value }))} />
          <Input aria-label="Revenue period end" type="date" value={revenue.periodEnd} onChange={(e) => setRevenue((r) => ({ ...r, periodEnd: e.target.value }))} />
          <Input aria-label="Evidence reference" placeholder="Evidence (invoice, statement or contract reference)" value={revenue.evidenceReference} onChange={(e) => setRevenue((r) => ({ ...r, evidenceReference: e.target.value }))} className="sm:col-span-2" />
        </div>
      ) : null}
      {!isTopUp(kind) && lines.map((l, i) => (
        <div key={i} className="flex gap-2">
          <Select aria-label="Member" value={l.userId} onChange={(e) => setLine(i, { userId: e.target.value })} className="min-w-0 flex-1">
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.label}
              </option>
            ))}
          </Select>
          <Input aria-label="Amount" value={l.amount} onChange={(e) => setLine(i, { amount: e.target.value })} inputMode="decimal" className="w-28" readOnly={kind === 'assignment'} />
          {kind === 'distribution' && lines.length > 1 ? (
            <Button variant="ghost" className="h-9 px-2 text-xs" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} aria-label="Remove line">
              ✕
            </Button>
          ) : null}
        </div>
      ))}
      {kind === 'distribution' ? (
        <div className="flex items-center justify-between text-xs">
          <Button variant="secondary" className="h-8 px-3 text-xs" onClick={() => setLines((ls) => [...ls, { userId: members[0]?.userId ?? '', amount: '0' }])}>
            Add member
          </Button>
          <span className={remaining === 0n ? 'text-gain' : 'text-loss'}>
            {remaining === null ? 'Invalid amount' : remaining === 0n ? 'Adds up exactly' : `Remaining: ${formatUnits(remaining, decimals)}`}
          </span>
        </div>
      ) : null}
      <Field label={isTopUp(kind) ? 'Reason (e.g. who sent it and why)' : 'Reason (shown to the member)'} htmlFor={`reason-${depositId}`}>
        <Textarea id={`reason-${depositId}`} value={reason} onChange={(e) => setReason(e.target.value)} rows={2} />
      </Field>
      <Button className="h-8 px-3 text-xs" disabled={busy || reason.trim().length < 10 || remaining !== 0n || (!isTopUp(kind) && members.length === 0) || (kind === 'business_revenue' && !revenueReady)} onClick={submit}>
        {busy ? '…' : kind === 'assignment' ? 'Assign' : kind === 'distribution' ? 'Distribute' : kind === 'business_revenue' ? 'Record revenue' : 'Add to operator account'}
      </Button>
      {msg ? <Notice tone={msg.ok ? 'success' : 'danger'}>{msg.text}</Notice> : null}
    </div>
  );
}

/** Record operator money sent out of the group wallet (a test returned, float moved elsewhere) from its tx hash. */
export function OperatorWithdrawalForm({ networks }: { networks: { id: number; name: string }[] }) {
  const router = useRouter();
  const [networkId, setNetworkId] = useState(networks[0]?.id ?? 0);
  const [txHash, setTxHash] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function submit() {
    setBusy(true);
    setMsg(null);
    const r = await apiPost('/api/admin/operator-withdrawals', { action: 'record', networkId, txHash, reason });
    setBusy(false);
    if (!r.ok) setMsg({ ok: false, text: r.error ?? 'Failed' });
    else {
      setMsg({ ok: true, text: 'Verified on chain. It is booked against your operator float.' });
      setTxHash('');
      setReason('');
      router.refresh();
    }
  }
  return (
    <div className="space-y-2">
      {networks.length > 1 ? (
        <select aria-label="Network" className="h-9 rounded-xl border border-line bg-white px-2 text-sm" value={networkId} onChange={(e) => setNetworkId(Number(e.target.value))}>
          {networks.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
        </select>
      ) : null}
      <Input aria-label="Transaction hash" value={txHash} onChange={(e) => setTxHash(e.target.value)} placeholder="0x… hash of the transfer out of the group wallet" spellCheck={false} className="font-mono text-xs" />
      <Textarea aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder="e.g. Test transfer of 12 USDT sent back to my own wallet" />
      <Button className="h-8 px-3 text-xs" disabled={busy || reason.trim().length < 10 || !/^0x[0-9a-fA-F]{64}$/.test(txHash.trim())} onClick={submit}>
        {busy ? '…' : 'Record operator withdrawal'}
      </Button>
      {msg ? <Notice tone={msg.ok ? 'success' : 'danger'}>{msg.text}</Notice> : null}
    </div>
  );
}

/** Record the hash of a payout sent from the group wallet, or decline to send it. */
export function ManualPayoutForm({ withdrawalId }: { withdrawalId: string }) {
  const router = useRouter();
  const [txHash, setTxHash] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function send(action: 'record' | 'cancel') {
    if (action === 'cancel' && !window.confirm('Decline this payout? The member’s funds are released back to their balance.')) return;
    setBusy(true);
    setMsg(null);
    const r = await apiPost(`/api/admin/withdrawals/${withdrawalId}/manual-payout`, action === 'record' ? { action, txHash, note } : { action, note });
    setBusy(false);
    if (!r.ok) setMsg({ ok: false, text: r.error ?? 'Failed' });
    else {
      setMsg({ ok: true, text: action === 'record' ? 'Verified on chain. It settles once confirmed.' : 'Declined.' });
      router.refresh();
    }
  }

  return (
    <div className="space-y-2">
      <Input aria-label="Transaction hash" value={txHash} onChange={(e) => setTxHash(e.target.value)} placeholder="0x… tx hash after it is mined" spellCheck={false} className="font-mono text-xs" />
      <Textarea aria-label="Note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Note (at least 10 characters)" />
      <div className="flex gap-2">
        <Button className="h-8 px-3 text-xs" disabled={busy || note.trim().length < 10 || !/^0x[0-9a-fA-F]{64}$/.test(txHash.trim())} onClick={() => send('record')}>
          Record payout
        </Button>
        <Button variant="danger" className="h-8 px-3 text-xs" disabled={busy || note.trim().length < 10} onClick={() => send('cancel')}>
          Decline
        </Button>
      </div>
      {msg ? <Notice tone={msg.ok ? 'success' : 'danger'}>{msg.text}</Notice> : null}
    </div>
  );
}
