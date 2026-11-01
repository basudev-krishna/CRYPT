/**
 * Query string carried between sign-in and sign-up, so a referral or invite
 * link that lands on sign-in still fills in the referral id and email when
 * the visitor goes on to register. Values are trimmed to the form limits.
 */
export function authLinkQuery(p: { ref?: string; email?: string; new?: boolean }): string {
  const q = new URLSearchParams();
  if (p.new) q.set('new', '1');
  if (p.ref) q.set('ref', p.ref.slice(0, 12));
  if (p.email) q.set('email', p.email.slice(0, 254));
  const s = q.toString();
  return s ? `?${s}` : '';
}
