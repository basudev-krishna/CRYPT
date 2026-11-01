import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card } from '@/components/ui/primitives';
import { RegisterForm } from '@/components/app/auth-forms';
import { authLinkQuery } from '@/lib/auth-links';

export const metadata: Metadata = { title: 'Create account' };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ email?: string; ref?: string; new?: string }> }) {
  const { email, ref, new: fresh } = await searchParams;
  // Most visitors already have an account (the administrator opens them), so every link lands on
  // sign-in first; its "Register now" comes back here with new=1, keeping the referral id and email.
  if (fresh !== '1') redirect(`/login${authLinkQuery({ ref, email })}`);
  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <p className="mb-6 mt-1 text-sm text-fg-muted">Enter the referral id of the person who invited you, then choose your team position.</p>
      <RegisterForm email={email?.slice(0, 254) ?? ''} referralCode={ref?.slice(0, 12) ?? ''} />
      <p className="mt-6 text-center text-sm text-fg-muted">
        Already have an account? <Link href={`/login${authLinkQuery({ ref, email })}`} className="font-medium text-accent hover:underline">Sign in</Link>
      </p>
    </Card>
  );
}
