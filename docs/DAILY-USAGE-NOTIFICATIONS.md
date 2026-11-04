# Daily electricity push notifications

Implemented locally on 4 November 2026. Not deployed, migrated to a hosted
database, built into a release, or verified on a phone.

Profile → Påmindelser → Dagligt elforbrug opts the current phone in. The prompt
explains that the date and kWh appear on the lock screen. A single confirmed E17
consumption meter is required; multiple-meter households receive an explicit
message rather than an arbitrary meter selection. Permission alone does not
opt a person in. Web shows that this is a mobile feature.

The server polls Eloverblik independently of the app using the household's
existing third-party authorization. It fetches seven days of Actual readings,
finds the latest complete Danish calendar day, and sends its date and kWh via
Expo push. For example: “Den 2. november 2026 brugte du 12,35 kWh.” Delayed data
is never described as yesterday. Incomplete/missing/invalid readings are not
zero. Complete zero usage is valid. DST days have their actual 23/25 hours.
The first poll after opting in may report the newest available complete day;
historical backfills do not produce a flood of alerts.

Four separate daily Vercel cron entries call the existing usage handler at
08:00, 12:00, 16:00 and 20:00 UTC. These are 09/13/17/21 in Danish winter time
and 10/14/18/22 in summer. Hobby scheduling may run within the configured hour.
This is polling, not an Eloverblik arrival webhook. The app need not be open.
No new serverless function is added. Each run considers the 20 least recently
checked subscriptions, with a runtime budget and per-run household/meter cache.
At higher volume, measure backlog and move to a paginated queue/more frequent
worker before promising every-device processing on every scheduled check.

## Storage and delivery guarantees

Migration `202611040001_daily_usage_notifications.sql` adds server-only
subscriptions and a delivery journal. It stores push tokens, user/session/home,
the authorized meter and grant, dates and push ticket/status metadata. It does
not persist readings or totals and does not alter energy-vault encryption.
The message's date and kWh pass through Expo and Apple/Google push services;
this is an explicit optional disclosure, not encrypted vault transport.

The worker checks household membership and the current grant before fetching.
An atomic SQL claim rechecks membership, grant, enabled state and the live
Supabase session before reserving a newer date. The delivery key prevents
overlapping jobs from sending the same date twice for a subscription. Successful
registration refreshes preserve the cursor. There is deliberately no automatic
retry after an ambiguous push timeout: a crash after reserving can lose one
alert, but will not create duplicate alerts. Expo/APNs/FCM may themselves deliver
more than once; this is not an exactly-once delivery guarantee.

Push receipts are checked on subsequent runs. Invalid device tokens disable the
subscription. “Accepted” means Expo accepted the message; “delivered” means the
receipt reports handoff to APNs/FCM, not proof of display. Runtime aggregate
counts distinguish checked, accepted and failed. No readings, tokens, IDs or
provider errors are logged by this worker.

Logout and household changes revoke the device subscription before proceeding;
failed revocation retains the token for retry. Native registration and revoke
operations are serialized. Foreground reconciliation refreshes an existing
opt-in and revokes it if notification permission was removed. Account/session/
household deletion cascades to subscriptions and delivery metadata. Removed
membership or a changed provider grant disables a subscription at the next poll.
Messages already handed to the push service cannot be recalled on logout.

## Activation still required

1. Review and apply the additive migration in the explicitly selected dev
   project, then verify the authenticated endpoint and scheduled worker there.
   Follow `ENVIRONMENTS.md`; no hosted migration was applied during this task.
2. Configure native push credentials. Android currently has no Firebase
   `google-services.json`/Google Services Gradle wiring. Supply the correct
   package's Firebase config privately, configure `android.googleServicesFile`
   and regenerate/verify the native Google Services wiring for the release.
   Upload its FCM v1 credential to the matching EAS project. iOS needs the
   matching APNs key and push entitlement/provisioning. Keep Firebase analytics
   and automatic messaging initialization disabled; token registration is an
   explicit opt-in operation. Never commit service-account credentials.
3. Verify the EAS project ID already present in app config. If Expo push access
   token protection is enabled, set server-only `EXPO_ACCESS_TOKEN`. The existing
   `CRON_SECRET` must be configured. Do not put these secrets in public variables.
4. Obtain production migration/deployment approval as required by
   `ENVIRONMENTS.md`, deploy only reviewed source, and verify cron/auth guards.
   Rollback: disable the four new cron jobs and revert the feature deployment;
   keep the additive tables. Existing five cron jobs remain unchanged.
5. Build/install the client and opt in on real iOS/Android devices. Verify with
   the app closed, a delayed complete day, repeat polling, notification tap to
   El, logout, lost household access and invalid tokens. No push was sent to a
   real device during development.

## Local verification

- `node scripts/test-daily-usage-notifications.mjs`: daily coverage/DST, source
  parsing, auth, opt-in, membership, duplicate jobs, timeout and receipt cleanup.
- `node scripts/test-daily-usage-push-client.mjs`: actual bundled client with
  synthetic native I/O; permission, owner changes and logout/revoke races.
- `node scripts/test-daily-usage-sql.mjs <pglite/dist/index.js>`: real isolated
  PostgreSQL engine, migration, role restrictions, atomic date claims, revoked
  grants/sessions and cascade cleanup. No hosted Supabase behavior is claimed.
- TypeScript and the profile browser preview at 320/390 pixels.

References: [Expo push setup](https://docs.expo.dev/push-notifications/push-notifications-setup/),
[sending and receipts](https://docs.expo.dev/push-notifications/sending-notifications/),
[Vercel cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing).
