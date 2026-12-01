import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { admin, balanceOf, closePools, createUser, resetAppData, simAdapter, simDeposit, simNetwork, simToken, usdt, web, worker } from '../helpers/db';
import { one, withTransaction } from '../../src/server/db-core';
import { checkIntegrity } from '../../src/server/ledger/ledger';
import { insertSimTransfer, SimulatedChainAdapter } from '../../src/server/chains/simulated';
import { creditDeposit, ingestNetwork, refreshDeposit } from '../../src/server/deposits/service';
import { createAllocation, postAllocation } from '../../src/server/deposits/allocations';
import { cancelOperatorWithdrawal, postOperatorWithdrawal, recordOperatorWithdrawal } from '../../src/server/treasury/operator-withdrawals';

const GROUP = '0x0000000000000000000000000000000000000a07';
const OWN = '0x9999999999999999999999999999999999999999';
const service = { type: 'service' as const, id: 'test' };
const clean = { unbalancedTokens: [], cacheMismatches: [] };
let tokenId: number;
let contract: string;
let networkId: number;
let adminId: string;

beforeEach(async () => {
  await resetAppData();
  const t = await simToken();
  tokenId = t.id;
  contract = t.contract_address;
  networkId = (await simNetwork()).id;
  await admin.query('update public.treasury_wallets set receives_deposits = true where address = $1', [GROUP]);
  adminId = await createUser();
  await admin.query("insert into public.staff_roles (user_id, role) values ($1, 'admin')", [adminId]);
});
afterAll(closePools);

const staff = () => ({ type: 'staff' as const, id: adminId });

async function tick() {
  const adapter = await simAdapter();
  await ingestNetwork(worker, adapter);
  const ids = (await worker.query("select id from public.deposits where status in ('detected', 'confirming', 'confirmed')")).rows.map((r) => r.id as string);
  for (const id of ids) {
    await withTransaction(worker, (db) => refreshDeposit(db, new SimulatedChainAdapter(adapter.network, db), id));
    await withTransaction(worker, (db) => creditDeposit(db, id));
  }
}

/** A transfer out of the group wallet, mined 5 blocks ago. */
const sendOut = (amount: string, to = OWN) => insertSimTransfer(admin, { networkId, tokenContract: contract, from: GROUP, to, amount: usdt(amount), delayBlocks: -4 });
const record = (txHash: string, reason = 'Test transfer sent back to my own wallet') =>
  withTransaction(web, async (db) => recordOperatorWithdrawal(db, await simAdapter(db), { txHash, reason, staffUserId: adminId, actor: staff() }));
const post = (id: string) => withTransaction(worker, (db) => postOperatorWithdrawal(db, id, service));

describe('operator withdrawals', () => {
  it('books a returned test transfer against the operator float, so the ledger matches the chain', async () => {
    // 12.09 in from the operator's wallet, recorded as operator money; 12 sent back out.
    await simDeposit(GROUP, usdt('12.09'), 5, { from: OWN });
    await tick();
    const d = await one<{ id: string }>(admin, "select id from public.deposits where status = 'under_review'");
    const a = await withTransaction(web, (db) => createAllocation(db, { depositId: d.id, kind: 'operator_float', reason: 'Test transfer of my own money', lines: [], staffUserId: adminId, actor: staff() }));
    expect(await withTransaction(worker, (db) => postAllocation(db, a.id, service))).toBe('posted');
    const out = await sendOut('12');

    const r = await record(out.txHash);
    expect(r.replayed).toBe(false);
    expect(await record(out.txHash)).toEqual({ id: r.id, replayed: true }); // a retry records nothing new
    expect(await post(r.id)).toBe('posted');
    expect(await post(r.id)).toBe('unchanged');

    expect(await balanceOf('treasury_hot', tokenId)).toBe(usdt('0.09'));
    expect(await balanceOf('operator_float', tokenId)).toBe(usdt('0.09'));
    // Amount and destination come from the chain, not from the administrator.
    expect(await one(admin, 'select amount_base::text as amount, destination from public.operator_withdrawals where id = $1', [r.id])).toEqual({ amount: usdt('12').toString(), destination: OWN });
    expect((await admin.query("select count(*)::int as n from public.risk_events where kind = 'admin_operator_withdrawal' and severity = 'high'")).rows[0].n).toBe(1);
    expect(await checkIntegrity(admin)).toEqual(clean);
  });

  it('never books member money out: it waits while the operator float is too low', async () => {
    const alice = await createUser();
    await simDeposit(GROUP, usdt('100'), 5, { from: '0x4444444444444444444444444444444444444444' });
    await tick();
    const d = await one<{ id: string }>(admin, "select id from public.deposits where status = 'under_review'");
    const a = await withTransaction(web, (db) => createAllocation(db, { depositId: d.id, kind: 'assignment', reason: 'Alice paid into the group wallet', lines: [{ userId: alice, amount: '100' }], staffUserId: adminId, actor: staff() }));
    await withTransaction(worker, (db) => postAllocation(db, a.id, service));
    const out = await sendOut('40');
    const r = await record(out.txHash);
    expect(await post(r.id)).toBe('deferred');
    expect(await balanceOf('treasury_hot', tokenId)).toBe(usdt('100'));
    expect(await balanceOf('user_cash', tokenId, alice)).toBe(usdt('100'));
    expect((await one<{ error: string }>(admin, 'select error from public.operator_withdrawals where id = $1', [r.id])).error).toContain('operator float is too low');
    await withTransaction(web, (db) => cancelOperatorWithdrawal(db, { id: r.id, reason: 'Recorded by mistake', actor: staff() }));
    expect(await post(r.id)).toBe('unchanged');
    expect(await checkIntegrity(admin)).toEqual(clean);
  });

  it('refuses transactions that do not move money out of the group wallet', async () => {
    const incoming = await simDeposit(GROUP, usdt('5'), 5);
    await expect(record(incoming.txHash)).rejects.toMatchObject({ code: 'tx_mismatch' });
    await expect(record('0x' + '00'.repeat(32))).rejects.toMatchObject({ code: 'tx_not_found' });
    await expect(record('nope')).rejects.toMatchObject({ code: 'invalid_tx_hash' });
    const out = await sendOut('1');
    await expect(record(out.txHash, 'short')).rejects.toMatchObject({ code: 'reason_required' });
    // Records are immutable apart from their status.
    const r = await record(out.txHash);
    await expect(worker.query("update public.operator_withdrawals set amount_base = 1 where id = $1", [r.id])).rejects.toThrow();
    await expect(admin.query('delete from public.operator_withdrawals where id = $1', [r.id])).rejects.toThrow();
  });
});
