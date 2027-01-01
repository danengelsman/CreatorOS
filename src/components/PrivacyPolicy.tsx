import React from 'react';
import { motion } from 'motion/react';
import { Shield, ArrowLeft } from '@phosphor-icons/react';

export default function PrivacyPolicy({ onBack }: { onBack: () => void }) {
  return (
    <div className="min-h-screen bg-[var(--bg-primary)] p-6 md:p-12 pb-20">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-3xl mx-auto bg-[var(--bg-secondary)] ios-card p-8 md:p-12 shadow-xl border border-[var(--separator)]"
      >
        <div
          onClick={onBack}
          role="button"
          className="flex items-center gap-2 text-[var(--label-secondary)] hover:text-[var(--label-primary)] mb-8 font-bold text-sm transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          Back to App
        </div>

        <div className="flex items-center gap-4 mb-8">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center"
            style={{
              background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
              color: 'var(--accent)',
            }}
          >
            <Shield className="w-6 h-6" strokeWidth={1.5} />
          </div>
          <h1 className="font-serif text-[36px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
            Privacy Policy
          </h1>
        </div>

        <div className="prose max-w-none space-y-6 text-[var(--label-secondary)] leading-relaxed font-medium">
          <p className="text-[var(--label-primary)] font-bold">Effective Date: December 25, 2026</p>

          <p>
            This Privacy Policy explains how Bravlo collects, uses, stores, and protects your
            information when you use our web application and connect third-party creator accounts.
          </p>

          <section className="space-y-4">
            <h2 className="font-serif text-[24px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
              1. Information We Collect
            </h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong className="text-[var(--label-primary)]">Account Information:</strong> When
                you sign up via email/password or Google Sign-In (Firebase Authentication), we
                collect your email address, display name, and optional profile photo.
              </li>
              <li>
                <strong className="text-[var(--label-primary)]">Workspace Content:</strong> We store
                the brand profiles, video ideas, scripts, storyboards, and generated video clips you
                create inside your account (in Google Cloud Firestore and Firebase Storage) so they
                persist across sessions.
              </li>
              <li>
                <strong className="text-[var(--label-primary)]">iPhone uploads.</strong> When you
                confirm an upload, Bravlo saves a separate copy of the selected photo or video in
                Firebase Storage under your account. Videos may include audio and location details.
                In Video Studio, open iPhone uploads to review or delete the online copy. Removing
                that copy leaves files on your phone and previous downloads unchanged. Linking a
                script does not upload your media.
              </li>
              <li>
                <strong className="text-[var(--label-primary)]">AI Processing Inputs:</strong> When
                you explicitly invoke an AI writing, planning, image, or video generation tool, the
                text or media prompt for that action is sent to our AI providers (Google Gemini API
                for text/images/analysis, and Replicate for per-scene video rendering and MP4
                assembly) solely to return your requested output. We do not use your workspace
                content or connected account data to train or improve generalized AI or
                machine-learning models.
              </li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="font-serif text-[24px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
              2. YouTube API Services and Google User Data
            </h2>
            <p>
              Bravlo uses YouTube API Services when you choose to connect your YouTube channel. By
              connecting your YouTube channel, you acknowledge that Google&apos;s handling of your
              data is governed by the{' '}
              <a
                href="http://www.google.com/policies/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--accent)] font-bold underline"
              >
                Google Privacy Policy
              </a>
              .
            </p>
            <p>
              Connecting YouTube is optional and strictly{' '}
              <strong className="text-[var(--label-primary)]">read-only</strong>. We request only
              the minimum Google OAuth scopes needed to display your channel performance to you
              inside your workspace:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <code className="text-xs">https://www.googleapis.com/auth/youtube.readonly</code> —
                used solely to read your channel&apos;s aggregate statistics (subscriber count,
                total view count, and video count) and public metadata (titles and durations) for
                published videos you link in your workspace.
              </li>
              <li>
                <code className="text-xs">
                  https://www.googleapis.com/auth/yt-analytics.readonly
                </code>{' '}
                — used solely to read your last-28-days YouTube Analytics metrics (views, watch
                time, subscribers gained, and average view duration) and display them to you on your
                Metrics and Home screens.
              </li>
              <li>
                <code className="text-xs">https://www.googleapis.com/auth/userinfo.profile</code> —
                used solely to display which Google/YouTube profile is connected in your account
                settings.
              </li>
            </ul>
            <p>
              Bravlo never uploads, edits, or deletes videos on your channel and never modifies your
              YouTube account. We do not store your Google password; OAuth access and refresh tokens
              are encrypted at rest using AES-256-GCM before being stored in our server-only
              database collection.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-serif text-[24px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
              3. Google API Services User Data Policy (Limited Use)
            </h2>
            <p>
              Bravlo&apos;s use and transfer to any other app of information received from Google
              APIs will adhere to the{' '}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--accent)] font-bold underline"
              >
                Google API Services User Data Policy
              </a>
              , including the Limited Use requirements.
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                We use Google and YouTube user data exclusively to provide user-facing analytics and
                progress tracking directly to the authenticated owner of that channel.
              </li>
              <li>
                We never sell, rent, or trade Google or YouTube user data to any third party, and we
                never use it for advertising, creditworthiness, or data-brokerage purposes.
              </li>
              <li>
                We never transfer Google or YouTube user data to generalized AI/ML models for model
                training or fine-tuning.
              </li>
              <li>
                Humans do not read your Google user data unless you explicitly give affirmative
                consent for a specific support request, or as strictly required for security or
                legal compliance.
              </li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="font-serif text-[24px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
              4. Revoking Access, Data Retention, and Deletion
            </h2>
            <p>
              Replacing a generated scene or final video can leave earlier versions in storage to
              protect your work if saving fails. Deleting an iPhone upload does not remove separate
              generated videos.
            </p>
            <p>
              We retain your account data and encrypted OAuth credentials only while your account
              remains active or until you disconnect the integration or request deletion.
            </p>
            <p>
              In addition to our normal account deletion process, you can revoke Bravlo&apos;s
              access to your Google and YouTube data at any time through the Google security
              settings page at{' '}
              <a
                href="https://security.google.com/settings/security/permissions"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--accent)] font-bold underline"
              >
                https://security.google.com/settings/security/permissions
              </a>
              .
            </p>
            <p>
              To request full deletion of your Bravlo account, workspace projects, and stored
              integration records, email us directly at{' '}
              <a
                href="mailto:danengelsman@gmail.com?subject=Bravlo%20Data%20Deletion%20Request"
                className="text-[var(--accent)] font-bold underline"
              >
                danengelsman@gmail.com
              </a>{' '}
              and we will delete your stored data promptly.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-serif text-[24px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
              5. Your Rights and Contact Us
            </h2>
            <p>
              Depending on your location, you may have rights to access, export, correct, or delete
              your personal data. If you have any questions about this Privacy Policy or our Google
              API data practices, contact us at{' '}
              <a
                href="mailto:danengelsman@gmail.com?subject=Bravlo%20Privacy%20Question"
                className="text-[var(--accent)] font-bold underline"
              >
                danengelsman@gmail.com
              </a>
              .
            </p>
          </section>
        </div>
      </motion.div>
    </div>
  );
}
