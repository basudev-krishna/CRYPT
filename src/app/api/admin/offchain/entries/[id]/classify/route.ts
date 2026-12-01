import { z } from 'zod';
import { requestActor, requirePermission } from '@/server/http/auth';
import { body, json, route } from '@/server/http/api';
import { withWebTransaction } from '@/server/db';
import { classifyEntry } from '@/server/offchain/holdings';
import { enqueue } from '@/server/jobs/web-queue';

const schema = z.object({ purpose: z.enum(['deposit', 'correction']) });

/** Say once whether an earlier balance edit was a deposit or a correction. */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const staff = await requirePermission('offchain.record');
  const { purpose } = await body(req, schema);
  const entryId = z.string().regex(/^\d{1,18}$/).parse(params.id);
  const actor = await requestActor(staff, 'staff');
  const r = await withWebTransaction((db) => classifyEntry(db, { entryId, purpose, staffUserId: staff.id, actor }));
  await enqueue('referral.rewards', {}, 'referral-rewards').catch(() => null);
  return json(r, { status: r.replayed ? 200 : 201 });
});
