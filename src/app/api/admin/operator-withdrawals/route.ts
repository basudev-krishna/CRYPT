import { z } from 'zod';
import { requestActor, requirePermission } from '@/server/http/auth';
import { body, json, route } from '@/server/http/api';
import { withWebTransaction } from '@/server/db';
import { adapterForNetwork } from '@/server/web';
import { cancelOperatorWithdrawal, recordOperatorWithdrawal } from '@/server/treasury/operator-withdrawals';
import { enqueue } from '@/server/jobs/web-queue';

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('record'), networkId: z.number().int().positive(), txHash: z.string().trim().max(80), reason: z.string().trim().min(10).max(1000) }),
  z.object({ action: z.literal('cancel'), id: z.uuid(), reason: z.string().trim().min(10).max(1000) }),
]);

/** Record operator money sent out of the group wallet (verified on chain), or cancel a pending record. The worker posts it. */
export const POST = route(async (req) => {
  const staff = await requirePermission('balance.adjust');
  const input = await body(req, schema);
  const actor = await requestActor(staff, 'staff');
  if (input.action === 'cancel') {
    await withWebTransaction((db) => cancelOperatorWithdrawal(db, { id: input.id, reason: input.reason, actor }));
    return json({ ok: true });
  }
  const { id } = await withWebTransaction(async (db) => {
    const adapter = await adapterForNetwork(input.networkId, db);
    return recordOperatorWithdrawal(db, adapter, { txHash: input.txHash, reason: input.reason, staffUserId: staff.id, actor });
  });
  // The scheduler also picks up pending records, so a failed enqueue only delays it.
  await enqueue('operator_withdrawal.post', { id }, `operator-withdrawal:${id}`).catch(() => null);
  return json({ id }, { status: 201 });
});
