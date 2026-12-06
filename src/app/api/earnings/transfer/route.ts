import { z } from 'zod';
import { requestActor, requireUser } from '@/server/http/auth';
import { body, idempotencyKey, json, rateLimit, route } from '@/server/http/api';
import { webDb, workerDb } from '@/server/db';
import { transferEarnings } from '@/server/returns/transfers';

const schema = z.object({
  source: z.enum(['daily_roi', 'matching_bonus']),
  destination: z.enum(['compounding', 'withdrawal']),
  amount: z.string().trim().max(40).optional(),
  tokenId: z.number().int().positive().optional(),
  durationDays: z.number().int().optional(),
});

export const POST = route(async (req) => {
  const user = await requireUser();
  await rateLimit(`user:${user.id}:earnings-transfer`, 300, 20);
  const input = await body(req, schema);
  const key = idempotencyKey(req);
  const actor = await requestActor(user);
  const result = await transferEarnings(webDb(), workerDb(), {
    userId: user.id,
    source: input.source,
    destination: input.destination,
    amount: input.amount,
    tokenId: input.tokenId,
    durationDays: input.durationDays,
    idempotencyKey: key,
    actor,
  });
  return json(result, { status: 201 });
});
