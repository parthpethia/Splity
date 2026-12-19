import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms of Service for Splitsy web and Android applications.',
}

export default function TermsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="space-y-8">
        <div className="space-y-2 border-b pb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Splitsy Legal &amp; Compliance
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            Terms of Service
          </h1>
          <p className="text-sm text-muted-foreground">
            Effective date: December 19, 2026 · Service:{' '}
            <strong>Splitsy</strong> (<code>splitsy.pethiya.com</code> &amp;{' '}
            <code>app.splity.android</code>)
          </p>
        </div>

        <section className="space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-xl font-semibold">1. Acceptance of Terms</h2>
          <p>
            By accessing or using Splitsy on the web or Android, you agree to be
            bound by these Terms of Service and our{' '}
            <Link href="/privacy" className="underline font-medium">
              Privacy Policy
            </Link>
            .
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-xl font-semibold">2. Expense Tracking Service</h2>
          <p>
            Splitsy helps friends, households, and groups record shared expenses
            and calculate suggested balances. Splitsy is an informational
            ledger tool and is not a bank, wallet, escrow service, or payment
            processor.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-xl font-semibold">
            3. UPI Settlements &amp; Third-Party Apps
          </h2>
          <p>
            When you initiate a UPI settlement from the Android app, Splitsy
            opens your installed third-party UPI app with prefilled payment
            details. You are solely responsible for verifying the recipient&apos;s
            UPI ID and payment amount inside your UPI app before authorizing any
            transfer.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-xl font-semibold">
            4. Accounts &amp; Group Permissions
          </h2>
          <p>
            You are responsible for maintaining the security of your login
            credentials and only inviting people you know with accurate email
            addresses. Group creators/admins control group membership, currency,
            and group settings.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-xl font-semibold">
            5. Availability &amp; Liability
          </h2>
          <p>
            Splitsy is provided on an &ldquo;as is&rdquo; and &ldquo;as
            available&rdquo; basis without warranties of any kind. To the fullest
            extent permitted by law, Parth Pethia and Splitsy are not liable for
            disputes between group members, inaccurate user entries, or failed
            third-party payment transfers.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-xl font-semibold">6. Contact</h2>
          <p>
            Questions regarding these Terms can be sent to{' '}
            <a
              href="mailto:parthpethia@gmail.com"
              className="underline font-medium"
            >
              parthpethia@gmail.com
            </a>
            .
          </p>
        </section>

        <div className="flex flex-wrap gap-4 border-t pt-6 text-sm">
          <Link href="/privacy" className="underline">
            Privacy Policy
          </Link>
          <Link href="/delete-account" className="underline">
            Account &amp; Data Deletion
          </Link>
          <Link href="/" className="underline">
            Back to Splitsy
          </Link>
        </div>
      </div>
    </main>
  )
}
