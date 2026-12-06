import { z } from 'zod';
import { requestActor, requireUser } from '@/server/http/auth';
import { body, idempotencyKey, json, rateLimit, route } from '@/server/http/api';
import { webDb, workerDb } from '@/server/db';
import { withdrawCompoundingPosition } from '@/server/returns/transfers';

const schema = z.object({
  subscriptionId: z.uuid(),
});

export const POST = route(async (req) => {
  const user = await requireUser();
  await rateLimit(`user:${user.id}:compounding-withdraw`, 300, 20);
  const { subscriptionId } = await body(req, schema);
  const key = idempotencyKey(req);
  const actor = await requestActor(user);
  const result = await withdrawCompoundingPosition(webDb(), workerDb(), {
    userId: user.id,
    subscriptionId,
    idempotencyKey: key,
    actor,
  });
  return json(result);
});
