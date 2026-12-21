import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'Privacy Policy for Splitsy web and Android app (app.splity.android).',
}

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="space-y-8">
        <div className="space-y-2 border-b pb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Splitsy Legal &amp; Compliance
          </p>
          <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
          <p className="text-sm text-muted-foreground">
            Effective date: December 19, 2026 · App:{' '}
            <strong>Splitsy</strong> (Android package{' '}
            <code>app.splity.android</code>) · Website:{' '}
            <a href="https://splitsy.pethiya.com" className="underline">
              splitsy.pethiya.com
            </a>
          </p>
        </div>

        <section className="space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-xl font-semibold">1. Overview</h2>
          <p>
            Splitsy (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;),
            maintained by Parth Pethia, provides expense-splitting and balance
            tracking across our web application and Android mobile app. This
            Privacy Policy explains what information we collect, how it is used,
            how it is protected, and your rights regarding your data.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-xl font-semibold">2. Information We Collect</h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Account Information:</strong> When you create an account
              or sign in, we collect your email address, display name, and
              authentication session identifiers.
            </li>
            <li>
              <strong>Expenses, Groups &amp; Friends Data:</strong> We store the
              groups you create or join, participant names and optional email
              addresses you enter, expense amounts, titles, categories, dates,
              notes, comments, and settlement records so balances stay synced
              across your devices and group members.
            </li>
            <li>
              <strong>Optional Receipt Images:</strong> If you upload a receipt
              image in the web application, the uploaded image file is stored
              to attach it to the corresponding expense.
            </li>
            <li>
              <strong>Optional Contacts Access (Android):</strong> If you grant
              optional Contacts permission in the Android app, Splitsy reads
              contact names, phone numbers, and email addresses solely to check
              which of your contacts are already on Splitsy and to help you send
              user-initiated email invites. Contact lists are never sold, used
              for advertising, or shared with third parties.
            </li>
            <li>
              <strong>On-Device Preferences (Android):</strong> When you save a
              recipient&apos;s UPI ID inside the Splitsy Android app to prefill
              settle-up links, or select a light/dark theme, those preferences
              are stored locally on your device using Android DataStore (with
              cloud auto-backup disabled) and are not sold or used for
              advertising.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-xl font-semibold">3. How We Use Information</h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              Authenticate your account, verify your email address, and send
              requested magic sign-in links.
            </li>
            <li>
              Calculate group and 1-on-1 balances, simplify debts, and display
              shared activity with your linked friends and group members.
            </li>
            <li>
              Send invitation emails when you explicitly choose to invite a
              friend or group member by email.
            </li>
            <li>
              Launch your chosen external UPI payment app via Android{' '}
              <code>upi://pay</code> intents when you tap Pay via UPI. Splitsy
              never processes payments directly and never collects or sees your
              UPI PIN, bank credentials, or card details.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-xl font-semibold">
            4. Service Providers &amp; Data Sharing
          </h2>
          <p>
            We do <strong>not</strong> sell, rent, or trade your personal
            information, and the Splitsy Android app does not include
            third-party advertising SDKs. We rely only on essential
            infrastructure providers to operate the service:
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Supabase:</strong> User authentication and managed
              PostgreSQL database hosting.
            </li>
            <li>
              <strong>Vercel:</strong> Application hosting and API delivery for{' '}
              <code>splitsy.pethiya.com</code>.
            </li>
            <li>
              <strong>Resend:</strong> Transactional email delivery for account
              verification, sign-in links, and user-initiated friend/group
              invitations.
            </li>
          </ul>
          <p>
            Shared group expenses and participant names inside a group are
            visible to other authorized members of that group.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-xl font-semibold">5. Data Security</h2>
          <p>
            All communication between the Splitsy Android app, web app, and
            servers is encrypted in transit over HTTPS/TLS. API endpoints
            verify signed authentication tokens and enforce group and
            friendship access checks. Cleartext HTTP traffic and Android
            unencrypted app backups are disabled in production builds.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-xl font-semibold">
            6. Data Retention &amp; Deletion
          </h2>
          <p>
            We retain your account and expense records for as long as your
            account remains active. You may request permanent deletion of your
            account and personal data at any time via our{' '}
            <Link href="/delete-account" className="underline font-medium">
              Account &amp; Data Deletion page
            </Link>{' '}
            or by emailing{' '}
            <a
              href="mailto:parthpethia@gmail.com"
              className="underline font-medium"
            >
              parthpethia@gmail.com
            </a>
            .
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-xl font-semibold">7. Children&apos;s Privacy</h2>
          <p>
            Splitsy is not directed to children under 13 years of age (or the
            applicable minimum age in your jurisdiction), and we do not knowingly
            collect personal information from children.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-xl font-semibold">
            8. Changes &amp; Contact Information
          </h2>
          <p>
            We may update this Privacy Policy periodically and will update the
            effective date above. If you have questions or privacy requests,
            contact Parth Pethia at{' '}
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
          <Link href="/delete-account" className="underline">
            Account &amp; Data Deletion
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
