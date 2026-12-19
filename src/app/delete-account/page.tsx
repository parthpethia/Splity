import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Account & Data Deletion',
  description:
    'How to request deletion of your Splitsy account and associated data.',
}

export default function DeleteAccountPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="space-y-8">
        <div className="space-y-2 border-b pb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Splitsy Data Safety
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            Account &amp; Data Deletion
          </h1>
          <p className="text-sm text-muted-foreground">
            App: <strong>Splitsy</strong> (<code>app.splity.android</code>) ·
            Developer: Parth Pethia
          </p>
        </div>

        <section className="space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-xl font-semibold">
            How to Request Account Deletion
          </h2>
          <p>
            You can request permanent deletion of your Splitsy account and
            personal information without needing to open or reinstall the app:
          </p>
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              Send an email from your registered Splitsy email address to{' '}
              <a
                href="mailto:parthpethia@gmail.com?subject=Splitsy%20Account%20Deletion%20Request&body=Please%20permanently%20delete%20my%20Splitsy%20account%20and%20associated%20personal%20data.%0A%0ARegistered%20email%3A%20"
                className="underline font-medium"
              >
                parthpethia@gmail.com
              </a>{' '}
              with the subject line{' '}
              <code>Splitsy Account Deletion Request</code>.
            </li>
            <li>
              Include the email address registered on your Splitsy account so we
              can verify ownership before removing your account.
            </li>
            <li>
              Verified deletion requests are processed within{' '}
              <strong>7 business days</strong>.
            </li>
          </ol>

          <div className="pt-2">
            <a
              href="mailto:parthpethia@gmail.com?subject=Splitsy%20Account%20Deletion%20Request&body=Please%20permanently%20delete%20my%20Splitsy%20account%20and%20associated%20personal%20data.%0A%0ARegistered%20email%3A%20"
              className="inline-flex items-center justify-center rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 transition-colors"
            >
              Request Account Deletion via Email
            </a>
          </div>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-xl font-semibold">
            What Data Is Deleted vs. Retained
          </h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Permanently Deleted:</strong> Your authentication
              credentials, profile record (name and email), session tokens,
              friend directory links, dashboard memberships, and 1-on-1 direct
              expense groups where you are a participant (when requested).
            </li>
            <li>
              <strong>Multi-Member Shared Groups:</strong> Your user account ID
              and email address are unlinked and removed from shared group
              participant records. Expense amounts entered inside active groups
              shared with other members may retain anonymized display labels so
              other members&apos; settlement histories remain accurate unless all
              group members request group deletion.
            </li>
            <li>
              <strong>On-Device Data (Android):</strong> Saved UPI IDs and local
              theme/session preferences stored on your phone are cleared when
              you sign out or uninstall the Splitsy app.
            </li>
          </ul>
        </section>

        <div className="flex flex-wrap gap-4 border-t pt-6 text-sm">
          <Link href="/privacy" className="underline">
            Privacy Policy
          </Link>
          <Link href="/terms" className="underline">
            Terms of Service
          </Link>
          <Link href="/" className="underline">
            Back to Splitsy
          </Link>
        </div>
      </div>
    </main>
  )
}
