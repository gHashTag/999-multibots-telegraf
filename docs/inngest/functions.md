<!-- GENERATED FILE — do not edit. Source: src/inngest_app/functions.manifest.json -->
<!-- Regenerate: bun run scripts/inngest/gen-functions-doc.ts -->

# Inngest functions

App id: `telegram-bot-client` · slug format: `${app.id}-${function.id}` · manifest v1

Served functions: **31** · code-only/unregistered: **19**

Every served function listens to its canonical event **and** its legacy event,
so existing senders keep working. New code must send the canonical name
(`INNGEST_EVENTS` in `src/inngest_app/client.ts`).

Live status: `GET /api/inngest/functions/status` (read-only, 30 s cache) or the
MCP tools `inngest_health`, `inngest_functions`, `inngest_failed_runs`.

## Served functions (control = spec+code)

| id                                 | trigger                                                                           | retries         | onFailure      | guard             | side effects                                       | file                                               |
| ---------------------------------- | --------------------------------------------------------------------------------- | --------------- | -------------- | ----------------- | -------------------------------------------------- | -------------------------------------------------- |
| `reels-ai-generate`                | `reels/ai.generate` <br>legacy: `ai-reels/generate`                               | 2               | admin-telegram | validate-input    | paid-api, messages-user                            | `existing/generateAIReelsFunction.ts`              |
| `reels-ai-callback`                | `reels/ai.callback` <br>legacy: `ai-reels-callback`                               | 3               | admin-telegram | extract-job-id    | paid-api, messages-user                            | `ai-reels-callback.ts`                             |
| `reels-loop-generate`              | `reels/loop.generate` <br>legacy: `reels/generate-advanced-loop`                  | 2               | admin-telegram | min-images        | paid-api, messages-user                            | `existing/generateAdvancedLoopingVideoFunction.ts` |
| `training-model-start`             | `training/model.start` <br>legacy: `model/training.start`                         | 0               | admin-telegram | validate-steps    | charges-balance, paid-api, messages-user, db-write | `existing/generateModelTrainingFunction.ts`        |
| `training-model-complete`          | `training/model.complete` <br>legacy: `model/training.completed`                  | 2               | admin-telegram | unknown           | charges-balance, paid-api, messages-user, db-write | `existing/handleModelTrainingCompleted.ts`         |
| `training-stuck-check`             | cron `*/30 * * * *` (UTC)                                                         | SDK default (4) | admin-telegram | none              | charges-balance, paid-api, messages-user, db-write | `training/checkStuckTrainings.ts`                  |
| `render-job-watchdog`              | cron `*/10 * * * *` (UTC)                                                         | 2               | admin-telegram | none              | messages-user, messages-admin                      | `render/renderJobWatchdog.ts`                      |
| `morph-images-generate`            | `morph/images.generate` <br>legacy: `morph/images.requested`                      | 3               | admin-telegram | check-user-exists | paid-api, messages-user                            | `training/morphImages.ts`                          |
| `render-job-run`                   | `render/job.run` <br>legacy: `render`                                             | 3               | admin-telegram | zod-schema        | paid-api, external-webhook, db-write               | `render/render.ts`                                 |
| `render-riddle-run`                | `render/riddle.run` <br>legacy: `render-riddle`                                   | 3               | admin-telegram | zod-schema        | paid-api, external-webhook, db-write               | `render/renderRiddle.ts`                           |
| `payment-ai-server-process`        | `payment/ai-server.process` <br>legacy: `payment/process-ai-server`               | 3               | admin-telegram | amount-match      | db-write, messages-user                            | `payments/paymentProcessing.ts`                    |
| `broadcast-message-send`           | `broadcast/message.send` <br>legacy: `broadcast/send-message`                     | 3               | admin-telegram | validate-input    | messages-user                                      | `broadcast/broadcastMessage.ts`                    |
| `instagram-top-content-extract`    | `instagram/top-content.extract` <br>legacy: `instagram/extract-top`               | SDK default (4) | log            | zod-schema        | db-write                                           | `content/extractTopContent.ts`                     |
| `content-scripts-generate`         | `content/scripts.generate` <br>legacy: `instagram/generate-scripts`               | SDK default (4) | admin-telegram | zod-schema        | paid-api, db-write                                 | `content/generateContentScripts.ts`                |
| `content-detailed-script-generate` | `content/detailed-script.generate` <br>legacy: `content/generate-detailed-script` | SDK default (4) | admin-telegram | zod-schema        | paid-api, db-write                                 | `content/generateDetailedScript.ts`                |
| `content-scenario-clips-generate`  | `content/scenario-clips.generate` <br>legacy: `content/generate-scenario-clips`   | SDK default (4) | admin-telegram | zod-schema        | paid-api, db-write                                 | `content/generateScenarioClips.ts`                 |
| `monitoring-error-report`          | `monitoring/error.report` <br>legacy: `app/error.critical`                        | 1               | admin-telegram | none              | paid-api, messages-admin                           | `monitoring/criticalErrorMonitor.ts`               |
| `monitoring-health-check`          | cron `*/30 * * * *` (UTC)                                                         | 2               | log            | none              | messages-admin                                     | `monitoring/criticalErrorMonitor.ts`               |
| `monitoring-logs-analyze`          | cron `0 10 * * *` (UTC)                                                           | 2               | admin-telegram | none              | messages-admin                                     | `monitoring/logMonitor.ts`                         |
| `monitoring-logs-trigger`          | `monitoring/logs.trigger` <br>legacy: `logs/monitor.trigger`                      | 1               | admin-telegram | none              | messages-admin                                     | `monitoring/logMonitor.ts`                         |
| `analytics-sales-advise`           | cron `0 9 * * *` (UTC)                                                            | 1               | admin-telegram | none              | messages-owners, messages-admin                    | `analytics/dailySalesAdvisor.ts`                   |
| `analytics-skills-detect`          | cron `0 10 * * *` (UTC)                                                           | 1               | log            | none              | messages-admin, db-write                           | `analytics/skillDetector.ts`                       |
| `client-telemetry-daily`           | cron `0 7 * * *` (UTC)                                                            | 0               | admin-telegram | safe-mode         | messages-owners, db-write                          | `analytics/clientTelemetryDaily.ts`                |
| `club-invoice-abandoned-watch`     | cron `20 * * * *` (UTC)                                                           | 0               | admin-telegram | safe-mode         | db-read, db-write                                  | `analytics/clubInvoiceAbandonedWatch.ts`           |
| `webhook-generation-validate`      | `webhook/generation.validate` <br>legacy: `video/generation-validate-webhook`     | 1               | admin-telegram | unknown           | db-write                                           | `webhookHealthGuard.ts`                            |
| `welcome-avatar-generate`          | `welcome/avatar.generate` <br>legacy: `user/welcome.avatar.generate`              | 2               | admin-telegram | unknown           | paid-api, messages-user                            | `welcomeAvatarGeneration.ts`                       |
| `crm-proactive-sweep`              | cron `*/30 * * * *` (UTC)                                                         | 0               | admin-telegram | none              | messages-user, paid-api, db-write                  | `crm/crmProactiveSweep.ts`                         |
| `mail-push-sweep`                  | cron `*/5 * * * *` (UTC)                                                          | 0               | admin-telegram | none              | messages-user, paid-api, db-write                  | `mail/mailPushSweep.ts`                            |
| `mail-push-heartbeat`              | cron `17 9 * * *` (UTC)                                                           | 0               | admin-telegram | none              | —                                                  | `mail/mailPushHeartbeat.ts`                        |
| `ton-pending-watch`                | cron `0 * * * *` (UTC)                                                            | 0               | admin-telegram | none              | db-read, paid-api                                  | `money/tonPendingWatch.ts`                         |
| `robokassa-unclaimed-watch`        | cron `20 7 * * *` (UTC)                                                           | 0               | admin-telegram | none              | db-read, paid-api                                  | `money/robokassaUnclaimedWatch.ts`                 |

## Code-only / unregistered (never served)

| id                              | file                                      | why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `neuro-image-generate`          | `generation/neuroImageGeneration.ts`      | file corrected: 'src/inngest_app/functions/neuroImageGeneration.ts' -> 'src/inngest_app/functions/generation/neuroImageGeneration.ts'; steps re-extracted from code: ['get-bot', 'check-user', 'get-user-gender', 'update-level', 'calculate-total-cost', 'process-payment', 'get-aspect-ratio', 'generate-image-${i}', 'notify-image-${i}', 'deduct-balance-final', 'final-notification'] -> ['get-bot', 'check-user', 'get-user-gender', 'update-level', 'calculate-total-cost', 'process-payment', 'get-aspect-ratio', 'generate-image-${i}', 'notify-image-${i}', 'final-notification']; withdrawn from registerFunctions 2026-09-17: no producer sends neuro/image.generate or neuro/photo.generate (scripts/orphan-events.cjs); charge before generation, no refund in onFailure, no inv_id. Re-register as reserve -> generate -> commit with inv_id = event.id and a real producer. |
| `training-model-v2-start`       | `training/modelTrainingV2.ts`             | file corrected: '(empty)' -> 'src/inngest_app/functions/training/modelTrainingV2.ts'; steps re-extracted from code: [] -> ['check-user-exists', 'update-user-level', 'get-bot', 'check-balance', 'encode-zip', 'create-training', 'save-training-to-db', 'notify-user', 'deduct-balance', 'refund-balance', 'handle-error']; on_failure: log -> admin-telegram (onFailure handler added in this PR); withdrawn from registerFunctions 2026-09-17: get-bot serializes the Telegraf instance (token) into a step output; DB write after the paid call; no BFL completion handler. Re-register after all three are fixed and a safe probe passes.                                                                                                                                                                                                                                              |
| `render-avatar-video-run`       | `render/renderAvatarVideo.ts`             | withdrawn from registerFunctions 2026-09-17: hedra/heygen/kieAI/elevenLabs services are stubs, a run would report a video never rendered. Re-register when the providers are real.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `instagram-reels-analyze`       | `content/analyzeCompetitorReels.ts`       | on_failure: log -> admin-telegram (onFailure handler added in this PR); withdrawn from registerFunctions 2026-09-17: saveReelsAnalysis (src/core/instagram/index.ts) is a stub reporting saved: N, while RapidAPI is paid up to 12 times per event. Re-register once the write is real and RapidAPI errors are classified.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `instagram-competitors-find`    | `content/findCompetitors.ts`              | on_failure: log -> admin-telegram (onFailure handler added in this PR); withdrawn from registerFunctions 2026-09-17: saveCompetitors (src/core/instagram/index.ts) is a stub reporting saved: N, while RapidAPI is paid. Re-register once the write is real and RapidAPI errors are classified.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `test-simple`                   | `__dev__/testSimpleFunction.ts`           | demo function; moved to functions/**dev**; served only by dev/test apps (prod-app.ts, test-app.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `test-simple-message`           | `__dev__/testSimpleMessageFunction.ts`    | demo function; moved to functions/**dev**; served only by dev/test apps                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `test-advanced-loop`            | `__dev__/testAdvancedLoopFunction.ts`     | demo function; moved to functions/**dev**; served only by dev/test apps                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `kie-ai-webhook-manual-check`   | `kieAiWebhookMonitor.ts`                  | KieAI webhook monitor never wired into registerFunctions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `voice-training-start`          | `training/voiceTrainingRVC.ts`            | RVC voice training never wired; charges balance — must not be registered silently                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `voice-training-completed`      | `training/voiceTrainingRVC.ts`            | RVC voice training completion never wired                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `webhook-health-check`          | `webhookHealthGuard.ts`                   | not exported from registerFunctions; only validateWebhookBeforeGeneration is served                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `periodic-webhook-health-check` | `webhookHealthGuard.ts`                   | cron 0 \* \* \* \*; not served                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `morph-images`                  | `morphImages.ts`                          | duplicate of training/morphImages.ts (served copy is morph-images-generate)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `neuro-image-generation`        | `neuroImageGeneration.ts`                 | duplicate of generation/neuroImageGeneration.ts (served copy is neuro-image-generate)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `model-training`                | `training/generateModelTraining.ts`       | duplicate/legacy of existing/generateModelTrainingFunction.ts (served copy is training-model-start)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `instagram-scraper-v2`          | `instagram/instagramScraper-v2.ts`        | import commented out in registerFunctions (broken imports)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `create-instagram-user`         | `instagram/instagramScraper-v2.ts`        | import commented out in registerFunctions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `instagram-reels-test`          | `instagram/instagramScraper-v2-simple.ts` | import commented out in registerFunctions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

## Function cards

### reels-ai-generate

- **Slug:** `telegram-bot-client-reels-ai-generate`
- **Legacy id:** `ai-reels-generation`
- **Control:** `spec+code`
- **Domain:** reels
- **Trigger:** `reels/ai.generate`; legacy: `ai-reels/generate`
- **Source:** `src/inngest_app/functions/existing/generateAIReelsFunction.ts` → `generateAIReelsFunction`
- **Retries:** 2
- **onFailure:** admin-telegram
- **Guard:** validate-input
- **Side effects:** `paid-api`, `messages-user`
- **Steps:** `validate-input` → `generate-lipsync-video` → `generate-wan25-video` → `merge-videos` → `notify-telegram`
- **Probe 2026-09-09:** safe=yes, result=skipped, deployed=yes; probe suite expects: FAILED-at-guard
- **Notes:**
  - steps re-extracted from code: ['generate-lipsync-video', 'generate-wan25-video', 'merge-videos', 'notify-telegram'] -> ['validate-input', 'generate-lipsync-video', 'generate-wan25-video', 'merge-videos', 'notify-telegram']
  - on_failure: log -> admin-telegram (onFailure handler added in this PR)
  - guard: none -> validate-input (step added in this PR)
  - probe 2026-09-10: validate-input rejects {} before the paid lipsync/wan25 steps; safe mode would stop there anyway

### reels-ai-callback

- **Slug:** `telegram-bot-client-reels-ai-callback`
- **Legacy id:** `ai-reels-callback`
- **Control:** `spec+code`
- **Domain:** reels
- **Trigger:** `reels/ai.callback`; legacy: `ai-reels-callback`
- **Source:** `src/inngest_app/functions/ai-reels-callback.ts` → `aiReelsCallbackFunction`
- **Retries:** 3
- **onFailure:** admin-telegram
- **Guard:** extract-job-id
- **Side effects:** `paid-api`, `messages-user`
- **Steps:** `send-completed-video` → `send-failed-message` → `send-processing-update`
- **Probe 2026-09-09:** safe=yes, result=FAILED-at-guard, deployed=yes; probe suite expects: FAILED-at-guard

### reels-loop-generate

- **Slug:** `telegram-bot-client-reels-loop-generate`
- **Legacy id:** `generate-advanced-looping-video`
- **Control:** `spec+code`
- **Domain:** reels
- **Trigger:** `reels/loop.generate`; legacy: `reels/generate-advanced-loop`
- **Source:** `src/inngest_app/functions/existing/generateAdvancedLoopingVideoFunction.ts` → `generateAdvancedLoopingVideoFunction`
- **Retries:** 2
- **onFailure:** admin-telegram
- **Guard:** min-images
- **Side effects:** `paid-api`, `messages-user`
- **Steps:** `generate-morphing-clips` → `download-video-clips` → `combine-video-clips` → `add-music` → `send-to-telegram` → `send-to-pulse` → `cleanup`
- **Probe 2026-09-09:** safe=yes, result=FAILED-at-guard, deployed=yes; probe suite expects: FAILED-at-guard
- **Notes:**
  - on_failure: log -> admin-telegram (onFailure handler added in this PR)

### training-model-start

- **Slug:** `telegram-bot-client-training-model-start`
- **Legacy id:** `generate-model-training`
- **Control:** `spec+code`
- **Domain:** training
- **Trigger:** `training/model.start`; legacy: `model/training.start`
- **Source:** `src/inngest_app/functions/existing/generateModelTrainingFunction.ts` → `generateModelTrainingFunction`
- **Retries:** 0
- **onFailure:** admin-telegram
- **Guard:** validate-steps
- **Side effects:** `charges-balance`, `paid-api`, `messages-user`, `db-write`
- **Steps:** `validate-credentials` → `check-duplicates` → `validate-zip-url` → `create-replicate-model` → `save-pending-record` → `create-replicate-training` → `update-training-record` → `notify-user-started`
- **Probe 2026-09-09:** safe=yes, result=FAILED-at-guard, deployed=yes; probe suite expects: FAILED-at-guard
- **Notes:**
  - on_failure: log -> admin-telegram (onFailure handler added in this PR)

### training-model-complete

- **Slug:** `telegram-bot-client-training-model-complete`
- **Legacy id:** `handle-model-training-completed`
- **Control:** `spec+code`
- **Domain:** training
- **Trigger:** `training/model.complete`; legacy: `model/training.completed`
- **Source:** `src/inngest_app/functions/existing/handleModelTrainingCompleted.ts` → `createHandleModelTrainingCompletedFunction(inngestFnClient)`
- **Retries:** 2
- **onFailure:** admin-telegram
- **Guard:** unknown
- **Side effects:** `charges-balance`, `paid-api`, `messages-user`, `db-write`
- **Steps:** `find-training-record` → `update-training-status` → `send-telegram-notification`
- **Probe 2026-09-09:** safe=yes, result=not-deployed, deployed=no; probe suite expects: COMPLETED
- **Notes:**
  - probe 2026-09-10: find-training-record returns found:false for the probe id and the function returns skipped:true without touching balances or users

### training-stuck-check

- **Slug:** `telegram-bot-client-training-stuck-check`
- **Legacy id:** `check-stuck-trainings`
- **Control:** `spec+code`
- **Domain:** training
- **Trigger:** cron `*/30 * * * *` (UTC)
- **Source:** `src/inngest_app/functions/training/checkStuckTrainings.ts` → `checkStuckTrainings`
- **Retries:** SDK default (4)
- **onFailure:** admin-telegram
- **Guard:** none
- **Side effects:** `charges-balance`, `paid-api`, `messages-user`, `db-write`
- **Steps:** `find-stuck-trainings` → `check-replicate-status` → `send-completion-events`
- **Probe 2026-09-09:** safe=yes, result=not-deployed, deployed=no; probe suite expects: COMPLETED
- **Notes:**
  - safe mode: send-completion-events is skipped (fan-out to training-model-complete would message users)
  - probe 2026-09-10: same work as the 30-min cron; send-completion-events is skipped in safe mode
  - Replicate 404 for a training id: the row is retired (status failed, error names training-stuck-check), one warn to admin, no event and no user message; skipped in safe mode. Before: the same 404 was logged every 30 min (rows from 2025-12-02 still alerting 2026-09-10)

### render-job-watchdog

- **Slug:** `telegram-bot-client-render-job-watchdog`
- **Control:** `spec+code`
- **Domain:** render
- **Trigger:** cron `*/10 * * * *` (UTC)
- **Source:** `src/inngest_app/functions/render/renderJobWatchdog.ts` → `renderJobWatchdog`
- **Retries:** 2
- **onFailure:** admin-telegram
- **Guard:** none
- **Side effects:** `messages-user`, `messages-admin`
- **Steps:** `find-stuck-render-jobs` → `notify-stuck-render-jobs`
- **Probe 2026-09-09:** safe=yes, result=not-deployed, deployed=no; probe suite expects: COMPLETED
- **Notes:**
  - #4178: scans videoTaskStore every 10 min; a task undelivered after 30 min gets one user notice + one admin alert per process
  - money contract: the watchdog NEVER refunds -- delivery deletes the store entry, so presence means 'not delivered YET'; a late webhook after a watchdog refund would mint. Refunds stay on definitive failure events (#4176, #4184)

### morph-images-generate

- **Slug:** `telegram-bot-client-morph-images-generate`
- **Legacy id:** `morph-images`
- **Control:** `spec+code`
- **Domain:** morph
- **Trigger:** `morph/images.generate`; legacy: `morph/images.requested`
- **Source:** `src/inngest_app/functions/training/morphImages.ts` → `morphImages`
- **Retries:** 3
- **onFailure:** admin-telegram
- **Guard:** check-user-exists
- **Side effects:** `paid-api`, `messages-user`
- **Steps:** `check-user-exists` → `check-balance` → `notify-start` → `process-all-pairs` → `process-loop-pair` → `concatenate-all-videos` → `cleanup-temp-files` → `deliver-result`
- **Probe 2026-09-09:** safe=yes, result=FAILED-at-guard, deployed=yes; probe suite expects: FAILED-at-guard
- **Notes:**
  - on_failure: log -> admin-telegram (onFailure handler added in this PR)
  - 2026-09-17: side_effects no longer says charges-balance -- the file only reads the balance (getUserBalance in check-balance); nothing deducts it. deliver-result now streams the local file as { source } and rethrows on failure instead of sending the user a server path as a link and returning delivered.

### render-job-run

- **Slug:** `telegram-bot-client-render-job-run`
- **Legacy id:** `render`
- **Control:** `spec+code`
- **Domain:** render
- **Trigger:** `render/job.run`; legacy: `render`
- **Source:** `src/inngest_app/functions/render/render.ts` → `renderFunction`
- **Retries:** 3
- **onFailure:** admin-telegram
- **Guard:** zod-schema
- **Side effects:** `paid-api`, `external-webhook`, `db-write`
- **Steps:** `create-job-folder` → `download-files` → `render` → `upload-to-s3` → `callback`
- **Probe 2026-09-09:** safe=yes, result=FAILED-at-guard, deployed=yes; probe suite expects: FAILED-at-guard
- **Notes:**
  - 2026-09-17: sendCallback rethrows; the callback step is retried and, after retries, the run fails and onFailure tells the admin. Before, the error was swallowed, the step COMPLETED on a dead callback URL and the try/catch around it in render.ts never fired.

### render-riddle-run

- **Slug:** `telegram-bot-client-render-riddle-run`
- **Legacy id:** `render-riddle`
- **Control:** `spec+code`
- **Domain:** render
- **Trigger:** `render/riddle.run`; legacy: `render-riddle`
- **Source:** `src/inngest_app/functions/render/renderRiddle.ts` → `renderRiddleFunction`
- **Retries:** 3
- **onFailure:** admin-telegram
- **Guard:** zod-schema
- **Side effects:** `paid-api`, `external-webhook`, `db-write`
- **Steps:** `preflight-render-capacity` → `load-template-json` → `create-job` → `generate-speech-audio` → `start-avatar-generation` → `wait-avatar-completion` → `extract-avatar-speech-url` → `generate-transcription` → `generate-broll-prompts` → `generate-broll-${index}` → `wait-broll-${index}` → `prepare-template-json` → `trigger-render`
- **Probe 2026-09-09:** safe=yes, result=FAILED-at-guard, deployed=yes; probe suite expects: FAILED-at-guard
- **Notes:**
  - steps re-extracted from code: ['preflight-render-capacity', 'load-template-json', 'create-job', 'generate-speech-audio', 'start-avatar-generation', 'wait-avatar-completion', 'start-avatar-generation', 'wait-avatar-completion', 'extract-avatar-speech-url', 'generate-transcription', 'generate-broll-prompts', 'generate-broll-${index}', 'wait-broll-${index}', 'prepare-template-json', 'trigger-render'] -> ['preflight-render-capacity', 'load-template-json', 'create-job', 'generate-speech-audio', 'start-avatar-generation', 'wait-avatar-completion', 'extract-avatar-speech-url', 'generate-transcription', 'generate-broll-prompts', 'generate-broll-${index}', 'wait-broll-${index}', 'prepare-template-json', 'trigger-render']
  - on_failure: log -> admin-telegram (onFailure handler added in this PR)

### payment-ai-server-process

- **Slug:** `telegram-bot-client-payment-ai-server-process`
- **Legacy id:** `payment-processing-ai-server`
- **Control:** `spec+code`
- **Domain:** payment
- **Trigger:** `payment/ai-server.process`; legacy: `payment/process-ai-server`
- **Source:** `src/inngest_app/functions/payments/paymentProcessing.ts` → `processPayment`
- **Retries:** 3
- **onFailure:** admin-telegram
- **Guard:** amount-match
- **Side effects:** `db-write`, `messages-user`
- **Steps:** `check-subscription-plan` → `check-payment-option` → `get-user-info` → `get-bot-config` → `claim-invoice` → `update-user-balance` → `send-notification`
- **Probe 2026-09-09:** safe=yes, result=COMPLETED, deployed=yes; probe suite expects: COMPLETED
- **Notes:**
  - file corrected: '(empty)' -> 'src/inngest_app/functions/payments/paymentProcessing.ts'
  - steps re-extracted from code: [] -> ['check-subscription-plan', 'check-payment-option', 'get-user-info', 'get-bot-config', 'update-user-balance', 'send-notification']
  - retries: None -> 3 (null = SDK default)
  - on_failure: log -> admin-telegram (onFailure handler added in this PR)
  - 2026-09-17: claim-invoice step before update-user-balance (core/supabase/claimPendingInvoice.ts): the payments_v2 row must exist and its amount must equal the rounded IncSum, else NonRetriableError (admin chat via onFailure, no credit); the PENDING -> COMPLETED flip is a compare-and-set, a lost race or an already COMPLETED row returns {success:true, already_claimed:true} without crediting or notifying. Until then updateUserBalance set COMPLETED by inv_id unconditionally and returned true for zero rows. Spec: t27 specs/functions/payment-ai-server-process.t27

### broadcast-message-send

- **Slug:** `telegram-bot-client-broadcast-message-send`
- **Legacy id:** `broadcast-message`
- **Control:** `spec+code`
- **Domain:** broadcast
- **Trigger:** `broadcast/message.send`; legacy: `broadcast/send-message`
- **Source:** `src/inngest_app/functions/broadcast/broadcastMessage.ts` → `broadcastMessage`
- **Retries:** 3
- **onFailure:** admin-telegram
- **Guard:** validate-input
- **Side effects:** `messages-user`
- **Steps:** `validate-input` → `check-permissions` → `fetch-users` → `send-messages` → `analyze-results`
- **Probe 2026-09-09:** safe=yes, result=FAILED-at-guard, deployed=yes; probe suite expects: FAILED-at-guard
- **Notes:**
  - file corrected: '(empty)' -> 'src/inngest_app/functions/broadcast/broadcastMessage.ts'
  - steps re-extracted from code: [] -> ['validate-input', 'check-permissions', 'fetch-users', 'send-messages', 'analyze-results']
  - retries: None -> 3 (null = SDK default)
  - on_failure: log -> admin-telegram (onFailure handler added in this PR)

### instagram-top-content-extract

- **Slug:** `telegram-bot-client-instagram-top-content-extract`
- **Legacy id:** `extract-top-content`
- **Control:** `spec+code`
- **Domain:** instagram
- **Trigger:** `instagram/top-content.extract`; legacy: `instagram/extract-top`
- **Source:** `src/inngest_app/functions/content/extractTopContent.ts` → `extractTopContent`
- **Retries:** SDK default (4)
- **onFailure:** log
- **Guard:** zod-schema
- **Side effects:** `db-write`
- **Steps:** `query-top-reels` → `process-reels` → `format-report`
- **Probe 2026-09-09:** safe=yes, result=FAILED-at-guard, deployed=yes; probe suite expects: FAILED-at-guard
- **Notes:**
  - side_effects corrected: ['paid-api','db-write'] -> ['db-write'] (function only queries reels_analysis; no external API)

### content-scripts-generate

- **Slug:** `telegram-bot-client-content-scripts-generate`
- **Legacy id:** `generate-content-scripts`
- **Control:** `spec+code`
- **Domain:** content
- **Trigger:** `content/scripts.generate`; legacy: `instagram/generate-scripts`
- **Source:** `src/inngest_app/functions/content/generateContentScripts.ts` → `generateContentScripts`
- **Retries:** SDK default (4)
- **onFailure:** admin-telegram
- **Guard:** zod-schema
- **Side effects:** `paid-api`, `db-write`
- **Steps:** `get-reel-data` → `extract-audio` → `transcribe-audio` → `generate-scripts` → `save-scripts`
- **Probe 2026-09-09:** safe=yes, result=FAILED-at-guard, deployed=yes; probe suite expects: FAILED-at-guard
- **Notes:**
  - on_failure: log -> admin-telegram (onFailure handler added in this PR)

### content-detailed-script-generate

- **Slug:** `telegram-bot-client-content-detailed-script-generate`
- **Legacy id:** `generate-detailed-script`
- **Control:** `spec+code`
- **Domain:** content
- **Trigger:** `content/detailed-script.generate`; legacy: `content/generate-detailed-script`
- **Source:** `src/inngest_app/functions/content/generateDetailedScript.ts` → `generateDetailedScript`
- **Retries:** SDK default (4)
- **onFailure:** admin-telegram
- **Guard:** zod-schema
- **Side effects:** `paid-api`, `db-write`
- **Steps:** `create-script-record` → `generate-detailed-scenes` → `save-detailed-script`
- **Probe 2026-09-09:** safe=yes, result=FAILED-at-guard, deployed=yes; probe suite expects: FAILED-at-guard
- **Notes:**
  - on_failure: log -> admin-telegram (onFailure handler added in this PR)

### content-scenario-clips-generate

- **Slug:** `telegram-bot-client-content-scenario-clips-generate`
- **Legacy id:** `generate-scenario-clips`
- **Control:** `spec+code`
- **Domain:** content
- **Trigger:** `content/scenario-clips.generate`; legacy: `content/generate-scenario-clips`
- **Source:** `src/inngest_app/functions/content/generateScenarioClips.ts` → `generateScenarioClips`
- **Retries:** SDK default (4)
- **onFailure:** admin-telegram
- **Guard:** zod-schema
- **Side effects:** `paid-api`, `db-write`
- **Steps:** `create-scenario-record` → `generate-detailed-scenes` → `create-text-reports-archive` → `update-scenario-record`
- **Probe 2026-09-09:** safe=yes, result=FAILED-at-guard, deployed=yes; probe suite expects: FAILED-at-guard
- **Notes:**
  - on_failure: log -> admin-telegram (onFailure handler added in this PR)

### monitoring-error-report

- **Slug:** `telegram-bot-client-monitoring-error-report`
- **Legacy id:** `critical-error-monitor`
- **Control:** `spec+code`
- **Domain:** monitoring
- **Trigger:** `monitoring/error.report`; legacy: `app/error.critical`
- **Source:** `src/inngest_app/functions/monitoring/criticalErrorMonitor.ts` → `criticalErrorMonitor`
- **Retries:** 1
- **onFailure:** admin-telegram
- **Guard:** none
- **Side effects:** `paid-api`, `messages-admin`
- **Steps:** `analyze-error` → `format-message` → `send-notification` → `log-for-analysis`
- **Probe 2026-09-09:** safe=yes, result=COMPLETED, deployed=yes; probe suite expects: COMPLETED
- **Notes:**
  - side_effects: added paid-api (OpenAI analyze-error step); on_failure: log -> admin-telegram (onFailure handler added in this PR)

### monitoring-health-check

- **Slug:** `telegram-bot-client-monitoring-health-check`
- **Legacy id:** `health-check`
- **Control:** `spec+code`
- **Domain:** monitoring
- **Trigger:** cron `*/30 * * * *` (UTC)
- **Source:** `src/inngest_app/functions/monitoring/criticalErrorMonitor.ts` → `healthCheck`
- **Retries:** 2
- **onFailure:** log
- **Guard:** none
- **Side effects:** `messages-admin`
- **Steps:** `check-api-health` → `check-inngest-health` → `notify-unhealthy`
- **Probe 2026-09-09:** safe=yes, result=COMPLETED, deployed=yes; probe suite expects: COMPLETED

### monitoring-logs-analyze

- **Slug:** `telegram-bot-client-monitoring-logs-analyze`
- **Legacy id:** `log-monitor`
- **Control:** `spec+code`
- **Domain:** monitoring
- **Trigger:** cron `0 10 * * *` (UTC)
- **Source:** `src/inngest_app/functions/monitoring/logMonitor.ts` → `logMonitor`
- **Retries:** 2
- **onFailure:** admin-telegram
- **Guard:** none
- **Side effects:** `messages-admin`
- **Steps:** `read-logs` → `summarize-inngest-runs` → `analyze-logs` → `generate-message` → `send-notification`
- **Probe 2026-09-09:** safe=yes, result=COMPLETED, deployed=yes; probe suite expects: COMPLETED
- **Notes:**
  - steps re-extracted from code: ['read-logs', 'analyze-logs', 'generate-message', 'send-notification'] -> ['read-logs', 'summarize-inngest-runs', 'analyze-logs', 'generate-message', 'send-notification']
  - on_failure: log -> admin-telegram (onFailure handler added in this PR)

### monitoring-logs-trigger

- **Slug:** `telegram-bot-client-monitoring-logs-trigger`
- **Legacy id:** `trigger-log-monitor`
- **Control:** `spec+code`
- **Domain:** monitoring
- **Trigger:** `monitoring/logs.trigger`; legacy: `logs/monitor.trigger`
- **Source:** `src/inngest_app/functions/monitoring/logMonitor.ts` → `triggerLogMonitor`
- **Retries:** 1
- **onFailure:** admin-telegram
- **Guard:** none
- **Side effects:** `messages-admin`
- **Steps:** `read-logs` → `summarize-inngest-runs` → `analyze-logs` → `generate-message` → `send-notification`
- **Probe 2026-09-09:** safe=yes, result=COMPLETED, deployed=yes; probe suite expects: COMPLETED
- **Notes:**
  - steps re-extracted from code: ['read-logs', 'analyze-logs', 'generate-message', 'send-notification'] -> ['read-logs', 'summarize-inngest-runs', 'analyze-logs', 'generate-message', 'send-notification']
  - on_failure: log -> admin-telegram (onFailure handler added in this PR)

### analytics-sales-advise

- **Slug:** `telegram-bot-client-analytics-sales-advise`
- **Legacy id:** `daily-sales-advisor`
- **Control:** `spec+code`
- **Domain:** analytics
- **Trigger:** cron `0 9 * * *` (UTC)
- **Source:** `src/inngest_app/functions/analytics/dailySalesAdvisor.ts` → `dailySalesAdvisor`
- **Retries:** 1
- **onFailure:** admin-telegram
- **Guard:** none
- **Side effects:** `messages-owners`, `messages-admin`
- **Steps:** `load-owners` → `load-payments-7d` → `load-payments-1d` → `load-payments-2d` → `report-${ownerId}`
- **Probe 2026-09-09:** safe=yes, result=COMPLETED, deployed=yes; probe suite expects: COMPLETED
- **Notes:**
  - on_failure: log -> admin-telegram (onFailure handler added in this PR)

### analytics-skills-detect

- **Slug:** `telegram-bot-client-analytics-skills-detect`
- **Legacy id:** `skill-detector`
- **Control:** `spec+code`
- **Domain:** analytics
- **Trigger:** cron `0 10 * * *` (UTC)
- **Source:** `src/inngest_app/functions/analytics/skillDetector.ts` → `skillDetector`
- **Retries:** 1
- **onFailure:** log
- **Guard:** none
- **Side effects:** `messages-admin`, `db-write`
- **Steps:** `load-existing-skills` → `detect-${serviceType}` → `notify-admin`
- **Probe 2026-09-09:** safe=yes, result=COMPLETED, deployed=yes; probe suite expects: COMPLETED
- **Notes:**
  - side_effects corrected: ['messages-owners','messages-admin'] -> ['messages-admin','db-write'] (only notify-admin to ADMIN_TELEGRAM_ID; writes skills table)

### client-telemetry-daily

- **Slug:** `telegram-bot-client-client-telemetry-daily`
- **Control:** `spec+code`
- **Domain:** analytics
- **Trigger:** cron `0 7 * * *` (UTC)
- **Source:** `src/inngest_app/functions/analytics/clientTelemetryDaily.ts` → `clientTelemetryDaily`
- **Retries:** 0
- **onFailure:** admin-telegram
- **Guard:** safe-mode
- **Side effects:** `messages-owners`, `db-write`
- **Steps:** `build-report` → `send` → `prune`
- **Probe 2026-09-09:** safe=yes, result=NOT PROBED, deployed=no; probe suite expects: COMPLETED
- **Notes:**
  - Product usage, not money: dailySalesAdvisor reports cash, this reports where clients went and where they stopped.
  - retries 0 on purpose: a retry after a partial send would DM the owner the same report twice.
  - 07:00 UTC = 10:00 Moscow (no DST there).

### club-invoice-abandoned-watch

- **Slug:** `telegram-bot-client-club-invoice-abandoned-watch`
- **Control:** `spec+code`
- **Domain:** analytics
- **Trigger:** cron `20 * * * *` (UTC)
- **Source:** `src/inngest_app/functions/analytics/clubInvoiceAbandonedWatch.ts` → `clubInvoiceAbandonedWatch`
- **Retries:** 0
- **onFailure:** admin-telegram
- **Guard:** safe-mode
- **Side effects:** `db-read`, `db-write`
- **Steps:** `mark`
- **Probe 2026-09-09:** safe=yes, result=not-deployed, deployed=no; probe suite expects: COMPLETED
- **Notes:**
  - 2026-09-22: 8 club invoices, 0 payments, and no record of what happened between. Telegram does not report a closed payment window in a chat, so 'abandoned' is concluded: an invoice older than an hour with no club_paid after it.
  - Writes only user_events (render Postgres), one club_invoice_abandoned row per invoice; a unique index makes 'once' hold across runs.
  - Throws when the table cannot be read, so 'could not look' reaches onFailure instead of printing as 'nobody walked away'.

### webhook-generation-validate

- **Slug:** `telegram-bot-client-webhook-generation-validate`
- **Legacy id:** `validate-webhook-before-generation`
- **Control:** `spec+code`
- **Domain:** webhook
- **Trigger:** `webhook/generation.validate`; legacy: `video/generation-validate-webhook`
- **Source:** `src/inngest_app/functions/webhookHealthGuard.ts` → `validateWebhookBeforeGeneration`
- **Retries:** 1
- **onFailure:** admin-telegram
- **Guard:** unknown
- **Side effects:** `db-write`
- **Steps:** `check-webhook-availability`
- **Probe 2026-09-09:** safe=yes, result=not-deployed, deployed=no; probe suite expects: COMPLETED
- **Notes:**
  - probe 2026-09-10: check-webhook-availability only GETs our own webhook URLs; a FAILED here means the webhooks are unreachable, which is worth knowing

### welcome-avatar-generate

- **Slug:** `telegram-bot-client-welcome-avatar-generate`
- **Legacy id:** `welcome-avatar-generation`
- **Control:** `spec+code`
- **Domain:** welcome
- **Trigger:** `welcome/avatar.generate`; legacy: `user/welcome.avatar.generate`
- **Source:** `src/inngest_app/functions/welcomeAvatarGeneration.ts` → `welcomeAvatarGeneration`
- **Retries:** 2
- **onFailure:** admin-telegram
- **Guard:** unknown
- **Side effects:** `paid-api`, `messages-user`
- **Steps:** `validate-bot` → `select-hero` → `reserve-gift-slot` → `generate-image` → `send-welcome`
- **Probe 2026-09-09:** safe=yes, result=not-deployed, deployed=no; probe suite expects: COMPLETED
- **Notes:**
  - probe 2026-09-10: validate-bot fails for the nonexistent bot and the function returns success:false before reserve-gift-slot

### crm-proactive-sweep

- **Slug:** `telegram-bot-client-crm-proactive-sweep`
- **Control:** `spec+code`
- **Domain:** crm
- **Trigger:** cron `*/30 * * * *` (UTC)
- **Source:** `src/inngest_app/functions/crm/crmProactiveSweep.ts` → `crmProactiveSweep`
- **Retries:** 0
- **onFailure:** admin-telegram
- **Guard:** none
- **Side effects:** `messages-user`, `paid-api`, `db-write`
- **Steps:** `resolve-sellers` → `sweep-${owner}`
- **Probe 2026-09-09:** safe=yes, result=not-deployed, deployed=no; probe suite expects: COMPLETED
- **Notes:**
  - 2026-09-12: the proactive seller sweep (services/crmProactive.ts runProactiveTick) moved from an in-process setInterval to this cron; CRM_SWEEP_DRIVER=timer restores the interval, CRM_PROACTIVE_MINUTES=0 disables both
  - retries 0 and concurrency 1: a tick may push a card to the owner; a retry or an overlap would push a second one
  - safe mode (e2e_test=true probe): skipped entirely, nothing is sent; the run COMPLETES with {skipped:true}
  - no carrier registered (bots not up yet in this process): run returns did=paused, not an error
  - 2026-09-17: three FAILED runs on 2026-09-16 (15 s, 2m02s, 5m00s) all read HTTP 502 before the SDK responded -- the single step.run(sweep) carried every seller in one HTTP request, each seller allowed up to INGEST_TIMEOUT_MS=170 s; the platform edge does not wait that long. Now resolve-sellers is a step and every seller is a sweep-<id> step: one request per seller, finished sellers memoized, the trace names the seller a 502 landed on. Retries stay 0. Spec: t27 specs/functions/crm-proactive-sweep.t27

### mail-push-sweep

- **Slug:** `telegram-bot-client-mail-push-sweep`
- **Control:** `spec+code`
- **Domain:** mail
- **Trigger:** cron `*/5 * * * *` (UTC)
- **Source:** `src/inngest_app/functions/mail/mailPushSweep.ts` → `mailPushSweep`
- **Retries:** 0
- **onFailure:** admin-telegram
- **Guard:** none
- **Side effects:** `messages-user`, `paid-api`, `db-write`
- **Steps:** `sweep`
- **Probe 2026-09-09:** safe=yes, result=not-deployed, deployed=no; probe suite expects: COMPLETED
- **Notes:**
  - 2026-09-29: the owner's mailbox pushed -- every 5 min one POST to the render's mail_push_sweep as the owner over /mcp (the CRM sweep's own door); every new letter reaches his Telegram as a card that already carries a drafted reply, sent only by his tap
  - the whole push lives in the render tool (apps/vibee-editor/render/src/agent/mail-push.ts); this cron is only its heartbeat, with the 90 s step budget imported from crmProactiveSweep: the step reports, the render finishes the sweep regardless
  - retries 0 and concurrency 1 (and a render-side latch): two sweeps would race the one mail_push_state cursor row, and a retry after a partial push pushes the same letters twice
  - safe mode (e2e_test=true probe): skipped entirely, nothing is sent; the run COMPLETES with {skipped:true}
  - spec of record: gHashTag/t27 specs/automation/mail-push.t27 (issue #5152); RUN_LIVE false until a letter is actually carded

### mail-push-heartbeat

- **Slug:** `telegram-bot-client-mail-push-heartbeat`
- **Control:** `spec+code`
- **Domain:** mail
- **Trigger:** cron `17 9 * * *` (UTC)
- **Source:** `src/inngest_app/functions/mail/mailPushHeartbeat.ts` → `mailPushHeartbeat`
- **Retries:** 0
- **onFailure:** admin-telegram
- **Guard:** none
- **Side effects:** —
- **Steps:** `pulse`
- **Probe 2026-09-09:** safe=yes, result=not-deployed, deployed=no; probe suite expects: COMPLETED
- **Notes:**
  - 2026-09-29: the sweep's pulse, asked once a day -- one POST to the render's mail_push_pulse as the owner over /mcp; a cursor older than the spec's 30 min (six missed 5-min ticks) THROWS, and the throw is the alarm: the failure handler writes admin Telegram
  - a failed probe call alarms too: 'cannot prove the sweep lives' is the same silence as a stale cursor; one alarm per outage day, retries 0
  - the judgement lives in the render tool (mail_push_pulse reads mail_push_state.updated_at); this cron only refuses to be quiet
  - safe mode (e2e_test=true probe): skipped entirely; the run COMPLETES with {skipped:true}
  - spec of record: gHashTag/t27 specs/automation/mail-push.t27 v2 (issue #5174): PULSE_CRON 17 9 \* \* \*, PULSE_STALE_MIN 30

### ton-pending-watch

- **Slug:** `telegram-bot-client-ton-pending-watch`
- **Control:** `spec+code`
- **Domain:** money
- **Trigger:** cron `0 * * * *` (UTC)
- **Source:** `src/inngest_app/functions/money/tonPendingWatch.ts` → `tonPendingWatch`
- **Retries:** 0
- **onFailure:** admin-telegram
- **Guard:** none
- **Side effects:** `db-read`, `paid-api`
- **Steps:** `look`
- **Probe 2026-09-09:** safe=yes, result=not-deployed, deployed=no; probe suite expects: COMPLETED
- **Notes:**
  - 2026-09-19: the TON channel credits when the PAYER presses 'check payment'; nothing else ever looks at the chain, so coins can sit against a PENDING row with no watcher. This is that watcher.
  - READS ONLY. It never writes payments_v2: completing a payment moves money, and who is made whole is the owner's decision.
  - matching is findNativePaymentByComment, the scene's own rule -- looser would invent debts, stricter would hide them
  - a failed read of the table returns did='unreadable', never an empty result: a broken database must not look like a healthy channel
  - writes at most one journal line per run, kind payment-unclaimed (allow-listed in the render's note route)
  - onFailure: a watcher that dies quietly would leave the channel looking watched while nothing looks

### robokassa-unclaimed-watch

- **Slug:** `telegram-bot-client-robokassa-unclaimed-watch`
- **Control:** `spec+code`
- **Domain:** money
- **Trigger:** cron `20 7 * * *` (UTC)
- **Source:** `src/inngest_app/functions/money/robokassaUnclaimedWatch.ts` → `robokassaUnclaimedWatch`
- **Retries:** 0
- **onFailure:** admin-telegram
- **Guard:** none
- **Side effects:** `db-read`, `paid-api`
- **Steps:** `ask the provider`
- **Probe 2026-09-09:** safe=yes, result=not-deployed, deployed=no; probe suite expects: COMPLETED
- **Notes:**
  - 2026-09-19: Robokassa confirms by calling our ResultURL; when that call does not arrive the row stays PENDING and nothing ever asks again. A hand-run reconcile that day found five people, 822 stars, never credited.
  - READS ONLY. It never writes payments_v2: who is made whole is the owner's decision.
  - asks only about invoices from the last 30 days, capped at 50: the older backlog is known debt in docs/audit/paid-and-never-credited.md, and re-alarming about it every morning is how an alarm becomes wallpaper
  - without merchant credentials it returns did='cannot ask' and says nothing about money -- reporting 'none unclaimed' would be inventing reassurance
  - classification is shared with scripts/robokassa-reconcile.cjs (core/robokassa/opState.ts): UNKNOWN is never read as 'did not pay'

## Unregistered cards

### neuro-image-generate

- **Slug:** `telegram-bot-client-neuro-image-generate`
- **Legacy id:** `neuro-image-generation`
- **Control:** `code-only/unregistered`
- **Domain:** neuro
- **Trigger:** `neuro/image.generate`; legacy: `neuro/photo.generate`
- **Source:** `src/inngest_app/functions/generation/neuroImageGeneration.ts` → `neuroImageGeneration`
- **Retries:** 3
- **onFailure:** admin-telegram
- **Guard:** check-user
- **Side effects:** `charges-balance`, `paid-api`, `messages-user`, `db-write`
- **Steps:** `get-bot` → `check-user` → `get-user-gender` → `update-level` → `calculate-total-cost` → `process-payment` → `get-aspect-ratio` → `generate-image-${i}` → `notify-image-${i}` → `final-notification`
- **Probe 2026-09-09:** safe=yes, result=FAILED-at-guard, deployed=yes; probe suite expects: FAILED-at-guard
- **Notes:**
  - file corrected: 'src/inngest_app/functions/neuroImageGeneration.ts' -> 'src/inngest_app/functions/generation/neuroImageGeneration.ts'
  - steps re-extracted from code: ['get-bot', 'check-user', 'get-user-gender', 'update-level', 'calculate-total-cost', 'process-payment', 'get-aspect-ratio', 'generate-image-${i}', 'notify-image-${i}', 'deduct-balance-final', 'final-notification'] -> ['get-bot', 'check-user', 'get-user-gender', 'update-level', 'calculate-total-cost', 'process-payment', 'get-aspect-ratio', 'generate-image-${i}', 'notify-image-${i}', 'final-notification']
  - withdrawn from registerFunctions 2026-09-17: no producer sends neuro/image.generate or neuro/photo.generate (scripts/orphan-events.cjs); charge before generation, no refund in onFailure, no inv_id. Re-register as reserve -> generate -> commit with inv_id = event.id and a real producer.

### training-model-v2-start

- **Slug:** `telegram-bot-client-training-model-v2-start`
- **Legacy id:** `model-training-v2`
- **Control:** `code-only/unregistered`
- **Domain:** training
- **Trigger:** `training/model-v2.start`; legacy: `model/training.v2.requested`
- **Source:** `src/inngest_app/functions/training/modelTrainingV2.ts` → `modelTrainingV2`
- **Retries:** SDK default (4)
- **onFailure:** admin-telegram
- **Guard:** check-user-exists
- **Side effects:** `charges-balance`, `paid-api`, `messages-user`, `db-write`
- **Steps:** `check-user-exists` → `update-user-level` → `get-bot` → `check-balance` → `encode-zip` → `create-training` → `save-training-to-db` → `notify-user` → `deduct-balance` → `refund-balance` → `handle-error`
- **Probe 2026-09-09:** safe=yes, result=FAILED-at-guard, deployed=yes; probe suite expects: FAILED-at-guard
- **Notes:**
  - file corrected: '(empty)' -> 'src/inngest_app/functions/training/modelTrainingV2.ts'
  - steps re-extracted from code: [] -> ['check-user-exists', 'update-user-level', 'get-bot', 'check-balance', 'encode-zip', 'create-training', 'save-training-to-db', 'notify-user', 'deduct-balance', 'refund-balance', 'handle-error']
  - on_failure: log -> admin-telegram (onFailure handler added in this PR)
  - withdrawn from registerFunctions 2026-09-17: get-bot serializes the Telegraf instance (token) into a step output; DB write after the paid call; no BFL completion handler. Re-register after all three are fixed and a safe probe passes.

### render-avatar-video-run

- **Slug:** `telegram-bot-client-render-avatar-video-run`
- **Legacy id:** `render-avatar-video`
- **Control:** `code-only/unregistered`
- **Domain:** render
- **Trigger:** `render/avatar-video.run`; legacy: `render/avatar-video`
- **Source:** `src/inngest_app/functions/render/renderAvatarVideo.ts` → `renderAvatarVideoFunction`
- **Retries:** 3
- **onFailure:** admin-telegram
- **Guard:** zod-schema
- **Side effects:** `paid-api`, `external-webhook`, `db-write`
- **Steps:** `create-job` → `generate-speech-audio` → `start-hedra-generation` → `wait-hedra-completion` → `start-heygen-generation` → `wait-heygen-completion` → `generate-transcription` → `generate-broll-prompts` → `generate-brolls-parallel` → `wait-brolls-completion` → `create-job-settings` → `upload-settings-to-s3` → `trigger-render`
- **Probe 2026-09-09:** safe=yes, result=FAILED-at-guard, deployed=yes; probe suite expects: FAILED-at-guard
- **Notes:**
  - withdrawn from registerFunctions 2026-09-17: hedra/heygen/kieAI/elevenLabs services are stubs, a run would report a video never rendered. Re-register when the providers are real.

### instagram-reels-analyze

- **Slug:** `telegram-bot-client-instagram-reels-analyze`
- **Legacy id:** `analyze-competitor-reels`
- **Control:** `code-only/unregistered`
- **Domain:** instagram
- **Trigger:** `instagram/reels.analyze`; legacy: `instagram/analyze-reels`
- **Source:** `src/inngest_app/functions/content/analyzeCompetitorReels.ts` → `analyzeCompetitorReels`
- **Retries:** SDK default (4)
- **onFailure:** admin-telegram
- **Guard:** validate-input
- **Side effects:** `paid-api`, `db-write`
- **Steps:** `validate-input` → `validate-project` → `call-instagram-reels-api` → `filter-reels-by-date` → `calculate-metrics` → `save-to-reels-analysis-table` → `send-telegram-notification`
- **Probe 2026-09-09:** safe=yes, result=FAILED-at-guard, deployed=yes; probe suite expects: FAILED-at-guard
- **Notes:**
  - on_failure: log -> admin-telegram (onFailure handler added in this PR)
  - withdrawn from registerFunctions 2026-09-17: saveReelsAnalysis (src/core/instagram/index.ts) is a stub reporting saved: N, while RapidAPI is paid up to 12 times per event. Re-register once the write is real and RapidAPI errors are classified.

### instagram-competitors-find

- **Slug:** `telegram-bot-client-instagram-competitors-find`
- **Legacy id:** `find-competitors`
- **Control:** `code-only/unregistered`
- **Domain:** instagram
- **Trigger:** `instagram/competitors.find`; legacy: `instagram/find-competitors`
- **Source:** `src/inngest_app/functions/content/findCompetitors.ts` → `findCompetitors`
- **Retries:** SDK default (4)
- **onFailure:** admin-telegram
- **Guard:** validate-input
- **Side effects:** `paid-api`, `db-write`
- **Steps:** `validate-input` → `validate-project` → `call-instagram-api` → `filter-by-followers` → `save-to-competitors-table` → `send-telegram-notification`
- **Probe 2026-09-09:** safe=yes, result=FAILED-at-guard, deployed=yes; probe suite expects: FAILED-at-guard
- **Notes:**
  - on_failure: log -> admin-telegram (onFailure handler added in this PR)
  - withdrawn from registerFunctions 2026-09-17: saveCompetitors (src/core/instagram/index.ts) is a stub reporting saved: N, while RapidAPI is paid. Re-register once the write is real and RapidAPI errors are classified.

### test-simple

- **Slug:** `telegram-bot-client-test-simple`
- **Control:** `code-only/unregistered`
- **Domain:** test
- **Trigger:** `test/simple`
- **Source:** `src/inngest_app/functions/__dev__/testSimpleFunction.ts` → `testSimpleFunction`
- **Retries:** SDK default (4)
- **onFailure:** log
- **Guard:** none
- **Side effects:** —
- **Steps:** —
- **Probe 2026-09-09:** safe=no, result=not-probed, deployed=no; probe suite expects: skip
- **Notes:**
  - demo function; moved to functions/**dev**; served only by dev/test apps (prod-app.ts, test-app.ts)

### test-simple-message

- **Slug:** `telegram-bot-client-test-simple-message`
- **Control:** `code-only/unregistered`
- **Domain:** test
- **Trigger:** `test/simple-message`
- **Source:** `src/inngest_app/functions/__dev__/testSimpleMessageFunction.ts` → `testSimpleMessageFunction`
- **Retries:** SDK default (4)
- **onFailure:** log
- **Guard:** none
- **Side effects:** —
- **Steps:** —
- **Probe 2026-09-09:** safe=no, result=not-probed, deployed=no; probe suite expects: skip
- **Notes:**
  - demo function; moved to functions/**dev**; served only by dev/test apps

### test-advanced-loop

- **Slug:** `telegram-bot-client-test-advanced-loop`
- **Control:** `code-only/unregistered`
- **Domain:** test
- **Trigger:** `test/advanced-loop`
- **Source:** `src/inngest_app/functions/__dev__/testAdvancedLoopFunction.ts` → `testAdvancedLoopFunction`
- **Retries:** SDK default (4)
- **onFailure:** log
- **Guard:** none
- **Side effects:** —
- **Steps:** —
- **Probe 2026-09-09:** safe=no, result=not-probed, deployed=no; probe suite expects: skip
- **Notes:**
  - demo function; moved to functions/**dev**; served only by dev/test apps

### kie-ai-webhook-manual-check

- **Slug:** `telegram-bot-client-kie-ai-webhook-manual-check`
- **Control:** `code-only/unregistered`
- **Domain:** kie
- **Trigger:** `kie-ai/webhook-check-manual`
- **Source:** `src/inngest_app/functions/kieAiWebhookMonitor.ts` → `kieAiWebhookMonitor`
- **Retries:** SDK default (4)
- **onFailure:** log
- **Guard:** none
- **Side effects:** —
- **Steps:** —
- **Probe 2026-09-09:** safe=no, result=not-probed, deployed=no; probe suite expects: skip
- **Notes:**
  - KieAI webhook monitor never wired into registerFunctions

### voice-training-start

- **Slug:** `telegram-bot-client-voice-training-start`
- **Control:** `code-only/unregistered`
- **Domain:** voice
- **Trigger:** `voice/training.start`
- **Source:** `src/inngest_app/functions/training/voiceTrainingRVC.ts` → `voiceTrainingStart`
- **Retries:** SDK default (4)
- **onFailure:** log
- **Guard:** none
- **Side effects:** —
- **Steps:** —
- **Probe 2026-09-09:** safe=no, result=not-probed, deployed=no; probe suite expects: skip
- **Notes:**
  - RVC voice training never wired; charges balance — must not be registered silently

### voice-training-completed

- **Slug:** `telegram-bot-client-voice-training-completed`
- **Control:** `code-only/unregistered`
- **Domain:** voice
- **Trigger:** `voice/training.completed`
- **Source:** `src/inngest_app/functions/training/voiceTrainingRVC.ts` → `voiceTrainingCompleted`
- **Retries:** SDK default (4)
- **onFailure:** log
- **Guard:** none
- **Side effects:** —
- **Steps:** —
- **Probe 2026-09-09:** safe=no, result=not-probed, deployed=no; probe suite expects: skip
- **Notes:**
  - RVC voice training completion never wired

### webhook-health-check

- **Slug:** `telegram-bot-client-webhook-health-check`
- **Control:** `code-only/unregistered`
- **Domain:** webhook
- **Trigger:** `webhook/health-check-requested`
- **Source:** `src/inngest_app/functions/webhookHealthGuard.ts` → `webhookHealthCheck`
- **Retries:** SDK default (4)
- **onFailure:** log
- **Guard:** none
- **Side effects:** —
- **Steps:** —
- **Probe 2026-09-09:** safe=no, result=not-probed, deployed=no; probe suite expects: skip
- **Notes:**
  - not exported from registerFunctions; only validateWebhookBeforeGeneration is served

### periodic-webhook-health-check

- **Slug:** `telegram-bot-client-periodic-webhook-health-check`
- **Control:** `code-only/unregistered`
- **Domain:** periodic
- **Trigger:** cron `0 * * * *` (UTC)
- **Source:** `src/inngest_app/functions/webhookHealthGuard.ts` → `periodicWebhookHealthCheck`
- **Retries:** SDK default (4)
- **onFailure:** log
- **Guard:** none
- **Side effects:** —
- **Steps:** —
- **Probe 2026-09-09:** safe=no, result=not-probed, deployed=no; probe suite expects: skip
- **Notes:**
  - cron 0 \* \* \* \*; not served

### morph-images

- **Slug:** `telegram-bot-client-morph-images`
- **Control:** `code-only/unregistered`
- **Domain:** morph
- **Trigger:** `morph/images.requested`
- **Source:** `src/inngest_app/functions/morphImages.ts` → `morphImages`
- **Retries:** SDK default (4)
- **onFailure:** log
- **Guard:** none
- **Side effects:** —
- **Steps:** —
- **Probe 2026-09-09:** safe=no, result=not-probed, deployed=no; probe suite expects: skip
- **Notes:**
  - duplicate of training/morphImages.ts (served copy is morph-images-generate)

### neuro-image-generation

- **Slug:** `telegram-bot-client-neuro-image-generation`
- **Control:** `code-only/unregistered`
- **Domain:** neuro
- **Trigger:** `neuro/photo.generate`
- **Source:** `src/inngest_app/functions/neuroImageGeneration.ts` → `neuroImageGeneration`
- **Retries:** SDK default (4)
- **onFailure:** log
- **Guard:** none
- **Side effects:** —
- **Steps:** —
- **Probe 2026-09-09:** safe=no, result=not-probed, deployed=no; probe suite expects: skip
- **Notes:**
  - duplicate of generation/neuroImageGeneration.ts (served copy is neuro-image-generate)

### model-training

- **Slug:** `telegram-bot-client-model-training`
- **Control:** `code-only/unregistered`
- **Domain:** model
- **Trigger:** `model/training.start`
- **Source:** `src/inngest_app/functions/training/generateModelTraining.ts` → `generateModelTraining`
- **Retries:** SDK default (4)
- **onFailure:** log
- **Guard:** none
- **Side effects:** —
- **Steps:** —
- **Probe 2026-09-09:** safe=no, result=not-probed, deployed=no; probe suite expects: skip
- **Notes:**
  - duplicate/legacy of existing/generateModelTrainingFunction.ts (served copy is training-model-start)

### instagram-scraper-v2

- **Slug:** `telegram-bot-client-instagram-scraper-v2`
- **Control:** `code-only/unregistered`
- **Domain:** instagram
- **Trigger:** `instagram/scraper-v2`
- **Source:** `src/inngest_app/functions/instagram/instagramScraper-v2.ts` → `instagramScraperV2`
- **Retries:** SDK default (4)
- **onFailure:** log
- **Guard:** none
- **Side effects:** —
- **Steps:** —
- **Probe 2026-09-09:** safe=no, result=not-probed, deployed=no; probe suite expects: skip
- **Notes:**
  - import commented out in registerFunctions (broken imports)

### create-instagram-user

- **Slug:** `telegram-bot-client-create-instagram-user`
- **Control:** `code-only/unregistered`
- **Domain:** create
- **Trigger:** `instagram/create-user`
- **Source:** `src/inngest_app/functions/instagram/instagramScraper-v2.ts` → `createInstagramUser`
- **Retries:** SDK default (4)
- **onFailure:** log
- **Guard:** none
- **Side effects:** —
- **Steps:** —
- **Probe 2026-09-09:** safe=no, result=not-probed, deployed=no; probe suite expects: skip
- **Notes:**
  - import commented out in registerFunctions

### instagram-reels-test

- **Slug:** `telegram-bot-client-instagram-reels-test`
- **Control:** `code-only/unregistered`
- **Domain:** instagram
- **Trigger:** `instagram/test-reels`
- **Source:** `src/inngest_app/functions/instagram/instagramScraper-v2-simple.ts` → `instagramReelsTest`
- **Retries:** SDK default (4)
- **onFailure:** log
- **Guard:** none
- **Side effects:** —
- **Steps:** —
- **Probe 2026-09-09:** safe=no, result=not-probed, deployed=no; probe suite expects: skip
- **Notes:**
  - import commented out in registerFunctions
