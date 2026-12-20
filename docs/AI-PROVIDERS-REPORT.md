# AI-провайдеры проекта 999-multibots-telegraf — подробный отчёт

Дата замера: 2026-12-06 (Asia/Bangkok). Режим: только чтение — код, тесты, документация
не менялись, ничего не публиковалось, ключей не касались. Значения секретов в отчёте
не раскрываются — только имена переменных окружения.

Официальные цены провайдеров сверены по живым страницам 2026-12-06 (BrowserOS neo,
сессия `dsh-mcp-client/*`, страницы `kie.ai/pricing`, `kie.ai/veo-3-1`,
`kie.ai/market/text-to-video`, `kie.ai/market/image-to-video`, `kie.ai/market/lip-sync`,
`kie.ai/market/openai`). Всё, что сверить не удалось, помечено «не сверено».

---

## 1. Резюме (TL;DR)

1. **Реальный провайдер проекта — один: Kie.ai.** Все живые генерации (видео,
   изображения, lip-sync, TTS через Kie) идут через `KieAiProvider` и Kie Jobs API.
   Политика владельца `kie-only` (репо-скилл `.claude/skills/kie-only/`, 2026-10-03)
   это закрепляет.
2. **В коде живут ДВЕ параллельные архитектуры провайдеров.** «Архитектурная»
   (`src/core/providers/` — adapters, registry, UniversalProviderManager) не имеет ни
   одного production-потребителя и содержит цены, конфликтующие с живыми. «Живая» —
   `src/services/provider-health-monitor.ts` + `src/services/video-providers/KieAiProvider.ts`
   - модули `generate*`.
3. **Failover есть только там, где он написан руками.** Реестр/адаптеры не участвуют в
   рантайме: `getBestProvider` — это `Math.random`
   (`src/core/providers/registry/provider-registry.ts:228-242`), `rateLimit` во всех
   четырёх адаптерах — заглушки. Настоящие цепочки — хардкод в сценах
   (аватар: GPT25 → Seedream45 → NanoBanana → FluxKontextMax) и в двух сервисах
   (`generateNeuroPhotoDirect`: fal → Replicate; `generateNeuroPhotoMulti/Hybrid`:
   ai-server → локальный прямой путь).
4. **Прайс системно не сходится в трёх местах сразу** для одних и тех же моделей
   (Veo 3 Fast: 25⭐ в `unified-video-models.config.ts`, 40⭐/b-roll в
   `helpers/ai-reels-pricing.ts`, $0.05/s в мёртвом `UniversalProviderManager`;
   WAN 2.5 — без наценки; Veo 3.1 — вероятная ошибка единицы измерения $/video → $/s).
5. **Sora 2 / Sora 2 Pro в текущем маркетплейсе Kie.ai не найдены** (страницы
   market/pricing 2026-12-06 их не содержат) — официальная цена не сверена; в репо они
   числятся active/19⭐.
6. Два исторически сломанных шлюза в `docs/OWNER-DECISIONS.md`: `openai` — HTTP 401,
   `elevenlabs` — HTTP 400 (тянутся недели), два рабочих ключа лежат в истории коммитов
   (`docs/OWNER-DECISIONS.md:297`, `:156-157`) — их стоит отозвать.

---

## 2. Метод и источники

- **Прямые чтения кода** (read с точными строками): адаптеры
  `src/core/providers/adapters/*` (полностью), `provider-registry.ts` (полностью),
  `provider-factory.ts` (полностью), `UniversalProviderManager.ts` (полностью),
  `provider-health-monitor.ts` (полностью), `KieAiProvider.ts` (ключевые строки),
  `src/price/**`, `src/config/*.config.ts`, `helpers/ai-reels-pricing.ts`,
  `src/config/kie-jobs.ts`, `src/core/openai/**` и др.
- **Четыре параллельных аудита (субагенты, read-only)**: архитектура адаптеров
  (получен), текст/LLM-цепочка (получен, полный список path:line внутри), генерация
  изображений (получен), видео/lipsync/voice (**не получен** — его раздел собран из
  моих собственных чтений; помечен этим фактом).
- **Официальные цены**: BrowserOS neo, 2026-12-06, перечислены в шапке. Замеры
  `kie-jobs.ts` сделаны 2026-09-15 с production-ключом (сам замер описан в файле).
- **Кросс-проверка идентификаторов моделей**: grep `apiModel` в
  `unified-video-models.config.ts` и `modelId` в `lipsync-models.config.ts`.
- **Ограничение честности**: цены репо — факты из кода (путь:строка); «официальная» —
  страница провайдера на дату; «не сверено» = официальной цифры у меня нет.

---

## 3. Две параллельные архитектуры провайдеров

### 3.1 «Архитектурная» (не используется в production)

```
src/core/providers/adapters/types.ts            — интерфейс Provider, Either/TaskEither
src/core/providers/adapters/{replicate,fal,elevenlabs,kie-ai}.adapter.ts
src/core/providers/registry/provider-registry.ts — фабрики + capabilities + балансировка
src/services/UniversalProviderManager.ts         — реестр моделей + switch-генерации
```

- Интерфейс `Provider` — ровно 8 членов: `name`, `config`, `generateVideo`,
  `generateImage`, `generateAudio`, `performFaceSwap`, `healthCheck`, `getBalance`,
  `rateLimit` (`adapters/types.ts:45-55`); ошибки через `createProviderError`
  (`:27-41` — thunk-паттерн TaskEither).
- Единственный потребитель реестра — сам файл реестра
  (`provider-registry.ts:7`); `UniversalProviderManager` экспортируется синглтоном
  (`:487-488`), но из живого кода на него нет ни одной ссылки — только тест
  `src/__tests__/config/everyAssetIsPortraitByDefault.test.ts:44` и флаг мёртвого
  модуля в `scripts/orphan-modules.cjs:180`.
- `createDefaultRegistry()` регистрирует **только** `kie-ai`
  (`provider-registry.ts:187-210`); Replicate/fal/ElevenLabs адаптеры в дефолтный
  реестр не входят, `openrouter` закомментирован (`:37`).
- «Round-robin» в комментарии, в коде — `Math.random`
  (`provider-registry.ts:228-242`); при неудаче генерации перехода к следующему
  провайдеру нет.
- `rateLimit` во всех четырёх адаптерах — no-op заглушки: replicate
  `adapters/replicate.adapter.ts:354-362`, fal `:357-365`, elevenlabs `:219-227`,
  kie-ai `:347-358` (порог 60 rpm читается, но никогда не проверяется).
- Все таймауты — `AbortSignal.timeout(config.timeout || 30000)`.
- **Цены в `UniversalProviderManager` конфликтуют с живыми источниками**
  (`UniversalProviderManager.ts:63-235` против `unified-video-models.config.ts` и
  `ai-reels-pricing.ts`) — см. §12. Это мёртвый реестр, но его числа вводят в
  заблуждение при чтении кода.

### 3.2 «Живая»

- `src/services/provider-health-monitor.ts` (664 строк) — единственный узел здоровья,
  **не использует** реестр/адаптеры: свои fetch-пробы 4 API (см. §13).
- `src/services/video-providers/KieAiProvider.ts` (1564 строк) — живой Kie-клиент.
- Модули `src/services/generate*` и `src/core/{replicate,fal-через-services,elevenlabs,synclabs,ai-server,kling}`
  — фактические вызовы провайдеров.
- Сцены держат собственные fallback-цепочки вызовов этих модулей.
- Render-агент (`apps/vibee-editor/render/src/agent/provider.ts`) — третья, отдельная
  LLM-цепочка со своей ротацией ключей (см. §9.6).

---

## 4. Сводная таблица провайдеров

Легенда статусов: **LIVE** — реализован и используется; **CFG-UNUSED** — настроен,
но не вызывается; **DEAD** — код есть, вызовов нет; **STUB** — заглушка без API;
**MOCK** — имитация; **NOT-AI** — не AI-провайдер.

| Провайдер                     | Что делает                                                                                                                                 | Код (основной)                                                                                                                                                                               | Статус                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| **Kie.ai**                    | видео (Veo/WAN/Kling/Seedance/Sora), изображения (GPT-2.5, Nano Banana), lip-sync (veed/fabric, kling-avatar), TTS, чат `gemini-2.5-flash` | `services/video-providers/KieAiProvider.ts`, `services/generateGptImage25.ts`, `config/kie-jobs.ts`, adapter `core/providers/adapters/kie-ai.adapter.ts`, render `agent/kie-web-provider.ts` | **LIVE** (основной)                                                |
| **Replicate**                 | изображения (Seedream/SeedEdit/NanoBanana/Flux/Qwen/upscale/face-swap), обучение LoRA, lip-sync Kling, чат meta-llama                      | `core/replicate/*`, 10+ `services/generate*.ts`, `core/openai/requests.ts` (chatWithAI)                                                                                                      | **LIVE** (изображения), при этом policy владельца — уходить на Kie |
| **fal**                       | nano-banana-pro, LoRA-портреты (`fal-ai/flux-lora`), lip-sync (veed/latentsync/hummingbird/wan25/veo31)                                    | `services/generateNanoBananaPro.ts`, `generateNeuroPhotoDirect.ts`, `trainFalFluxModel.ts`, `core/lipsync/providers/fal-*`                                                                   | **LIVE** (изображения/липсинк)                                     |
| **ElevenLabs**                | TTS, голоса; `core/elevenlabs/*` живой, сервисные обёртки — заглушки                                                                       | `core/elevenlabs/createAudioFileFromText.ts`, `createVoiceElevenLabs.ts`; `services/elevenLabs/index.ts` — STUB                                                                              | **LIVE** (core) + **STUB** (services)                              |
| **z.ai (GLM)**                | чат `glm-4.7-flash` (fallback `glm-4.5-flash`)                                                                                             | `core/openai/glm-provider.ts`; render `zai`/`zai-lite`                                                                                                                                       | **LIVE**                                                           |
| **DeepSeek**                  | `deepseek-chat`, транскрипции и запасной чат                                                                                               | `core/openai/index.ts:10-27`, `requests.ts:345-380`, `aiChatService.ts`                                                                                                                      | **LIVE**                                                           |
| **xAI Grok**                  | `grok-2-latest`, шаг 1 цепочки `answerAi`                                                                                                  | `core/openai/requests.ts:36,248-311`                                                                                                                                                         | **LIVE**                                                           |
| **OpenAI**                    | `gpt-4o-mini` шаг 4 `answerAi`; картинки GPT Image 2.5 — только **через Kie**                                                              | `requests.ts:382-442`; прямого клиента нет                                                                                                                                                   | **LIVE** (текст) / шлюз 401 в мониторах                            |
| **Google Gemini**             | картинка: `fal-ai/nano-banana-pro` в `answerAi`; чат на render: Kie `gemini-2.5-flash`                                                     | `requests.ts:14-18,82-245`; render `provider.ts:582-641`                                                                                                                                     | **LIVE** (через fal/Kie)                                           |
| **OpenRouter**                | запасной чат в `aiChatService`; dead `generateGeminiImage`                                                                                 | `services/aiChatService.ts:96-111`; `services/generateGeminiImage.ts` — DEAD                                                                                                                 | **CFG-UNUSED** (только fallback)                                   |
| **Replicate meta-llama-3-8b** | чат при наличии `REPLICATE_API_TOKEN` — приоритетнее всех в `chatWithAI`                                                                   | `aiChatService.ts:199-223`                                                                                                                                                                   | **LIVE** (ветка)                                                   |
| **NVIDIA Nemotron**           | только vision/audio на render-агенте                                                                                                       | render `provider.ts:273-304`                                                                                                                                                                 | **LIVE** (специализированный)                                      |
| **Ollama**                    | внутренний дешёвый рунг render-агента                                                                                                      | render `provider.ts:333-344` (`queen-ollama.platform.internal`)                                                                                                                               | **LIVE** (последний рунг)                                          |
| **reserve**                   | generic OpenAI-совместимый рунг                                                                                                            | render `provider.ts:323-332`                                                                                                                                                                 | **LIVE** (конфигурируемый)                                         |
| **Sync Labs**                 | lip-sync `sync/lipsync-2`                                                                                                                  | `core/synclabs/*`, `core/lipsync/providers/SyncLipSyncProvider`                                                                                                                              | **LIVE** (в фабрике, config `isAvailable:false`)                   |
| **HeyGen**                    | аватар-видео (3 пары ключей)                                                                                                               | `services/heygen.ts`, `heygenService.ts`                                                                                                                                                     | **LIVE** (ai-reels)                                                |
| **Hedra**                     | аватар-видео                                                                                                                               | `services/hedra.ts`                                                                                                                                                                          | **LIVE** (ai-reels)                                                |
| **ai-server (свой)**          | lip-sync на своём сервере                                                                                                                  | `core/ai-server/*`                                                                                                                                                                           | **LIVE** (план A)                                                  |
| **Kling native**              | `core/kling/index.ts`                                                                                                                      | legacy-слой рядом с Replicate-Kling                                                                                                                                                          | **CFG-UNUSED** (в конфиге Kling — через replicate)                 |
| **Midjourney**                | официальный API + Replicate-вариант                                                                                                        | `services/MidjourneyProvider.ts`, `generateMidjourneyImage.ts`                                                                                                                               | **DEAD** (0 вызовов)                                               |
| **Claude (Anthropic)**        | `claude-integration.service.ts` возвращает моки                                                                                            | `services/claude-integration.service.ts:22-42`                                                                                                                                               | **MOCK**                                                           |
| **x402**                      | USDC-платежи на Base — не AI                                                                                                               | `core/x402/index.ts:1-12`                                                                                                                                                                    | **NOT-AI**, отключён (`X402_SETTLEMENT_IMPLEMENTED=false:117`)     |
| **inngest-provider**          | менеджер двух инстансов Inngest — не AI                                                                                                    | `src/inngest_app/inngest-provider.ts:14-22`                                                                                                                                                  | **NOT-AI**, инфраструктура                                         |

---

## 5. Kie.ai — основной провайдер

### 5.1 Точки входа и транспорт

- **Живой клиент**: `src/services/video-providers/KieAiProvider.ts` (1564 строк):
  `baseUrl https://api.kie.ai/api/v1` захардкожен (`:139`), таймаут 300 000 мс (`:140`),
  3 повтора с экспоненциальной задержкой `2^n×1000` (`:141`, `:183`); повтор только на
  «нет ответа», HTTP 429 и ≥500 (`:199-206`); баланс `GET /chat/credit` (`:220-243`);
  webhook из `BASE_WEBHOOK_URL` (`:1361-1362`); poll `30000` мс (`:1178`);
  wall-clock таймаут Sora (`:1310-1321`); ключ `KIE_AI_API_KEY` (`:144`).
- **Jobs API**: `src/config/kie-jobs.ts` — `CREATE_TASK /api/v1/jobs/createTask`,
  `RECORD_INFO /api/v1/jobs/recordInfo`. Замер 2026-09-15: путь статуса
  `/api/v1/jobs/taskStatus` отвечает 404 и на GET, и на POST — это вызвало 100%-й
  отказ поллеров WAN 2.5, Sora 2 и Veed Fabric fallback. `recordInfo` возвращает
  `data.state` (waiting|queuing|generating|success|fail), `data.successFlag`
  (0 ожидание / 1 успех / 2 ошибка / 3 policy-reject), `data.resultJson`
  = JSON-строка `{"resultUrls":[...]}`, `data.failMsg`.
- **Адаптер (не используется)**: `adapters/kie-ai.adapter.ts` — `Authorization: Bearer`,
  endpoints `/api/v1/{video,image,audio}/generate` (`:96-240`),
  `/api/v1/face-swap` (`:244-283`), health `GET /api/v1/health`
  (healthy ⇔ `status==='healthy'`, `:287-317`), баланс `/api/v1/account/balance`
  (`:321-343`).
- **Render-агент**: `apps/vibee-editor/render/src/agent/kie-web-provider.ts` —
  экономический страж: модель гоняется только если `live`, есть цена и она не
  «dangerous» (`:14-33`); lipsync закреплён 480p (`:73-85`);
  `FAILS_AT_PROVIDER = {veed/fabric-1}` (`:156`); `kieInputFor` отказывается платить
  при неполном вводе (`:274-292`).
- **Kie как LLM**: вторая чат-нога render-агента через OpenAI-совместимый
  `<model>/v1/chat/completions`, модель `KIE_CHAT_MODEL || 'gemini-2.5-flash'`
  (render `provider.ts:582-641`, spec `agent-provider-chain.gen.ts`). Причина
  добавления: 2026-10-09 вся LLM-цепочка молчала (zai 1305, nemotron — тишина,
  reserve 402).

### 5.2 Инструменты агента на Kie (render)

- face edit — семейство `gpt-image-2.5`; lip-sync — `kie/kling/ai-avatar-standard`
  (`render/src/agent/tools.ts:3005`, весь голос до 30 с одним проходом — решение
  владельца в репо-скилле `owner-noir-reel`);
- видео — `kie/kling/v2-1-pro`, `kie/bytedance/seedance-2-fast`,
  `kie/minimax-h3/text-to-video`, `kie/hailuo/02-text-to-video-pro`
  (spec `agent-media-kie.gen.ts`);
- апскейлы — `kie/topaz/image-upscale`, `video-upscale`; удаление фона —
  `kie/recraft/remove-background`; TTS — `kie/elevenlabs/text-to-speech-turbo-2-5`,
  `multilingual-v2` (spec `agent-neuro-kie.gen.ts`);
- лид-магнит — `gpt-image-2-5-flare` (`render/src/agent/pricing.ts:254`);
  студия владельца — `gpt-image-2-5` (`render/src/owner-studio.ts:6`);
- тесты закрепляют контракт: `every-pinged-provider-is-explained.test.ts:7-17,52-57`
  требует, чтобы Kie присутствовал в health-check.

### 5.3 Ключи и пулы

`KIE_AI_API_KEY` (бот), пулы с ротацией `KIE_AI_API_KEYS`, `*_2.._9` (render,
`provider.ts:37-45,453-467`, разделители запятая/точка-с-запятой), `KIE_API_KEY`,
`KIE_CHAT_MODEL`, `KIE_LIVE_PROBE`. Значения не раскрываю.

---

## 6. Replicate

### 6.1 Транспорт

- `src/core/replicate/index.ts` — `REPLICATE_API_TOKEN` (`:12`),
  `REPLICATE_RUN_TIMEOUT_MS` по умолчанию 15 минут (`:41`), заголовок
  `Authorization: Token`; часть сервисов ходит напрямую fetch с этим заголовком.
- Адаптер (не используется): `adapters/replicate.adapter.ts` — `POST /v1/predictions`
  (`:94-244`), face-swap с version-строкой `'face-swap-model-version'` (`:248-290`),
  health/balance `GET /v1/account` (`:294-350`).
- Обученные URL: `core/replicate/buildModelUrl.ts` — починенная генерация ссылок
  (`docs/OWNER-DECISIONS.md:311`).
- face-swap пин версии `278a81e7ebb2…69b34` в `core/replicate/generateFaceSwap.ts:37`
  — конфликтует со строкой-плейсхолдером адаптера.

### 6.2 Живое использование (изображения)

| Сервис                              | Модель                                                                                                      | Цена репо                                                       | Потребитель                                                                                                          |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `generateSeeDream4.ts`              | `bytedance/seedream-4` (`:52-54`)                                                                           | $0.03 → 3⭐                                                     | `scenes/aiPhotoshopScene/index.ts:3640`, `processAllModelsWithMultipleImages.ts:218`                                 |
| `generateSeeDream45.ts`             | `bytedance/seedream-4.5` (`:60-62`)                                                                         | $0.035 → 4⭐                                                    | `scenes/avatarTransformScene/index.ts:2586,3154`                                                                     |
| `generateSeedream45Replicate.ts`    | та же `:75-77`, но **фикс 10⭐** (`:76`)                                                                    | 10⭐ vs 4⭐ — дубликат с другой ценой                           | `aiPhotoshopScene:3702`                                                                                              |
| `generateSeedEdit3.ts`              | `bytedance/seededit-3.0`                                                                                    | $0.05 → 5⭐                                                     | `aiPhotoshopScene:3823`                                                                                              |
| `generateQwenImageEdit.ts`          | `qwen/qwen-image-edit` (метка «Placeholder» в схеме `:57`)                                                  | $0.025 → 3⭐                                                    | `aiPhotoshopScene:3844`                                                                                              |
| `generateQwenImageEditPlus.ts`      | `qwen/qwen-image-edit-plus` (`:49-51`)                                                                      | $0.03 → 3⭐                                                     | `aiPhotoshopScene:3749`                                                                                              |
| `generateNanoBanana.ts`             | `google/nano-banana` (`:44-46`)                                                                             | **фикс 5⭐**, `suppressUserErrors` (`:40`)                      | `avatarTransformScene:2607`                                                                                          |
| `generateNanoBananaProReplicate.ts` | `google/nano-banana-pro` (`:56-58`)                                                                         | **фикс 8⭐** — дубликат fal-варианта                            | `aiPhotoshopScene:3683`                                                                                              |
| `generateFaceSwap.ts`               | `codeplugtech/face-swap:278a81e7…` (`:36-44`)                                                               | $0.01 → `floor(0.01/0.016)` = **0⭐** (`:57-59`) — списания нет | `scenes/faceSwapWizard/index.ts:231`                                                                                 |
| `imageUpscaler.ts`                  | `philz1337x/clarity-upscaler:dfad417…` (`:158-159`)                                                         | $0.04 → 3⭐ (`:81-82`)                                          | `imageUpscalerWizard:83`, `aiPhotoshopScene:2329`                                                                    |
| `generateTextToImageDirect.ts`      | диспетчер `IMAGES_MODELS[model_key]` (`:69-84`), fal-ветка `fal-ai/nano-banana-pro` (`:191`)                | `costPerImage × num_images` (`:87`)                             | `textToImageWizard:249`, `improvePromptWizard:301`                                                                   |
| `generateFluxKontextPro/Max.ts`     | `black-forest-labs/flux-kontext-pro/max`                                                                    | 5⭐ / 8⭐                                                       | `aiPhotoshopScene:3776/3798`                                                                                         |
| `generateFluxKontext.ts`            | контейнер pro/max, auto-upscale (`:1263`), «safe fallback prompt» (`:271-286`) — это не failover провайдера | цена из modelConfig                                             | `fluxKontextCommand:306`, `avatarTransformScene:2666` (последнее звено аватар-цепочки)                               |
| `createModelTrainingLocal.ts`       | Replicate models/trainings (`:175,:193,:265`), webhook на `/api/webhooks/replicate` (`:255`)                | —                                                               | **legacy**: живое обучение — Inngest `generateModelTrainingFunction`; fal предпочитается, Replicate fallback (`:61`) |

### 6.3 Чат на Replicate

`chatWithAI` при наличии `REPLICATE_API_TOKEN` идёт на Replicate **первым**,
модель игнорируется, захардкожен `meta/meta-llama-3-8b-instruct`,
`POST https://api.replicate.com/v1/models/.../predictions` + поллинг
(`src/services/aiChatService.ts:199-223`).

### 6.4 Статус и политика

Репо-скилл владельца `kie-only` (2026-10-03) запрещает предлагать/щупать Replicate
для новых работ; фактически Replicate остаётся живым для ~10 image-сервисов и
lip-sync Kling. В `provider-health-monitor` Replicate — `OFF_BY_DESIGN`
(`provider-health-monitor.ts:155`), а `scripts/provider-liveness.cjs:56-78`
пингует `/v1/account`; по `docs/OWNER-DECISIONS.md:157` один из токенов владельцем
считается скомпрометированным (значение не раскрываю, токен стоит отозвать).

---

## 7. fal

### 7.1 Изображения

- `generateNanoBananaPro.ts` — `fal-ai/nano-banana-pro` через `fal.subscribe`
  (`:111-121`); цена $0.0398/image существует только в комментарии (`:29`), звёздной
  цены в коде нет; ключ `FAL_KEY` (`:47-52`); failover нет — throw (`:157-161`);
  потребитель `core/openai/requests.ts:189` (картиночная нога `answerAi`) — **LIVE**.
- `generateNeuroPhotoDirect.ts` — `fal-ai/flux-lora` (`:107`, `:211`), обёртка
  таймаута `FAL_SUBSCRIBE_TIMEOUT_MS` (`:29-47`), env `FAL_KEY`,
  `FAL_DEFAULT_LORA_PATH`, `FAL_LORA_TRIGGER`, `FAL_DEFAULT_LORA_SCALE`
  (`:36-70`); **единственный подтверждённый provider-failover в изображениях**:
  fal → Replicate `replicate.run` (`:740`, `:790`); цена 7.5⭐/image считается
  вызывающими сторонами — **LIVE**.
- `trainFalFluxModel.ts` — `fal-ai/flux-lora-portrait-trainer` (`:36`, `:114`),
  вызывается только из legacy-цепочки `createModelTrainingLocal.ts:76`.

### 7.2 Lip-sync (`src/config/lipsync-models.config.ts`)

| Модель            | Провайдер | modelId                               | Цена                                                              | Статус                                   |
| ----------------- | --------- | ------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------- |
| `veed_fabric`     | kie       | `veed-fabric`                         | 0.216 $/s (= $0.09×2.4; 18 kie-кредитов)                          | `isAvailable:true` (`:90-94`)            |
| `fal_veed_fabric` | fal       | `fal-veed-fabric-1.0-fast`            | $0.10/s 480p, $0.20/s 720p; 9.375 / 18.75 ⭐-в-сек с наценкой 50% | `isAvailable:true` (`:111-117`)          |
| `latentsync`      | fal       | `fal-ai/latentsync`                   | $0.005/s ($0.20 за первые 40 с)                                   | `isAvailable:true` (`:135-137`)          |
| `hummingbird`     | fal       | `fal-ai/tavus/hummingbird-lipsync/v0` | $0.035/s ($2.10/мин)                                              | premium, `isAvailable:true` (`:155-157`) |
| `kling`           | replicate | `kwaivgi/kling-lip-sync`              | $0.014/s, max 30s                                                 | `isAvailable:false` (`:53-56`)           |
| `sync_v2`         | sync      | `sync/lipsync-2`                      | $0.05/s, max 60s                                                  | `isAvailable:false` (`:71-74`)           |

Фильтр `isAvailable` (`:174`), выбор цены `costPerSecond720p` (`:212-214`).
Порядок провайдеров фабрики — единственный артефакт приоритета:
`['replicate','sync','kie','fal']` (`core/lipsync/providers/provider-factory.ts:84-89`),
таймауты/ретраи в `DEFAULT_PROVIDER_CONFIGS` (`:155-176`). Прочие fal-липсинки:
`fal-veo31-provider.ts`, `fal-wan25-provider.ts` (используют DeepSeek-клиент
`core/openai/index.ts` — `fal-wan25-provider.ts:9`, `fal-veo31-provider.ts:9`).

---

## 8. ElevenLabs

- **Живой слой** `src/core/elevenlabs/`: `createAudioFileFromText.ts`,
  `createVoiceElevenLabs.ts` — заголовок `xi-api-key`.
- **Сервисный слой — заглушки**: `src/services/elevenLabs/index.ts` (48 строк):
  `transcribeAudioFromUrl` и `generateSpeech` бросают
  `TODO: Implement … not implemented`; API-вызовов нет.
- Адаптер (не используется): только аудио `POST /v1/text-to-speech` (`:116-138`)
  - `getVoices` (`:142-155`); видео/картинки/face-swap → `left(Error 'does not
support')` (`:231-254`); health `GET /v1/voices` (`:159-189`); баланс
    `GET /v1/user`, доступно = `character_count` (`:193-215`).
- Health-монитор: `GET /v1/user/subscription`, <1000 символов → standing
  (`provider-health-monitor.ts:464-509`).
- Мониторинг исторически красный: `docs/OWNER-DECISIONS.md:297` — `elevenlabs` HTTP 400
  несколько недель; `:156` — «2 ключа», `:132` — счёт ключей 4/4/4
  (Replicate/ElevenLabs/GitHub). Kie-прокладка TTS
  (`kie/elevenlabs/text-to-speech-turbo-2-5`) частично обходит прямой шлюз.
- Kie-официальная цена TTS: from $0.028 / 1000 символов (Turbo),
  v3 — from $0.07 / 1000 символов (страница `kie.ai/pricing`, 2026-12-06).

---

## 9. Текстовые/LLM-провайдеры

### 9.1 Цепочка `answerAi` (бот) — `src/core/openai/requests.ts`

Порядок (`:38-47`):

0. **Картинка во входе** → Gemini/Nano Banana Pro через fal `fal-ai/nano-banana-pro`
   (`:14-18`, `:82-245`).
1. **xAI Grok** `grok-2-latest`, `POST https://api.x.ai/v1/chat/completions`,
   `GROK_API_KEY` (`:36`, `:248-311`).
2. **z.ai GLM** `glm-4.7-flash` (или `GLM_MODEL`) (`:313-343`).
3. **DeepSeek** `deepseek-chat` (`:345-380`) — клиент в `core/openai/index.ts:10-27`:
   `https://api.deepseek.com/v1`, таймаут 60 с, ключ `DEEPSEEK_API_KEY`.
4. **OpenAI** `gpt-4o-mini` (`:382-442`).
5. **Replicate** через `chatWithAI`, если `REPLICATE_API_TOKEN` (`:444-477`).
6. Иначе — throw `All AI providers failed…` (`:478-480`).

До вызова — санитизация Telegram-профиля (`:48-72`); потребитель цепочки —
`src/handlers/handleTextMessage/index.ts:1`.

### 9.2 Цепочка `chatWithAI` — `src/services/aiChatService.ts`

Меню моделей `AI_CHAT_MODELS` (`:22-37`): `gpt4→gpt-4.1-mini`,
`claude→claude-sonnet-4-20250514` (это пункт каталога, а не Anthropic-API),
`deepseek→deepseek-chat`. Реальный вызов (`:85-179`): при наличии
`REPLICATE_API_TOKEN` — **Replicate первым**, `meta/meta-llama-3-8b-instruct`,
выбранная пользователем модель игнорируется (`:199-223`); иначе первый доступный
ключ из DeepSeek → OpenAI → OpenRouter (`:96-111`). `max_tokens` 2048 (`:158-162`),
память — последние 20 сообщений (`:45-57`, `:124-150`). Потребитель —
`src/services/businessBotService.ts:60`; также последний рубеж внутри `answerAi`.

### 9.3 z.ai (GLM) — бот

`src/core/openai/glm-provider.ts` (72 строки): `baseURL =
process.env.ZAI_BASE_URL || 'https://api.z.ai/api/coding/paas/v4'` с зачисткой
хвостовых слэшей и суффикса `/chat/completions` (комментарий про измеренный 404
на двойном слэше), модель `GLM_MODEL || 'glm-4.7-flash'`, ключ `GLM_API_KEY`.
Политика `zai-free-flash` (репо-скилл 2026-10-04): дефолт `glm-4.7-flash`,
fallback `glm-4.5-flash`; платный `glm-5.3` отвечает 1113 на нашем ключе.
`docs/GLM_INTEGRATION.md:28-48` **устарела** — пишет glm-4 и `open.bigmodel.cn`.

### 9.4 Legacy GPT-генераторы

`getAinews.ts:6` (gpt-4o-mini), `getCaptionForNews.ts:6`, `getMeditationSteps.ts:6`,
`getSlides.ts:14` (gpt-4o), `getSubtitles.ts:6` — ре-экспортированы
(`core/openai/index.ts:30-37`), production-вызовов в `src/` нет (упоминаются только
в тестах `__tests__/money/chargeReachability.test.ts:47-52`). Исключение:
`upgradePrompt.ts:6` (`deepseek-chat`, temp 0.4) вызывается из
`src/scenes/improvePromptWizard/index.ts:3`.

### 9.5 Claude — мок

`src/services/claude-integration.service.ts:22-42` — только `CLAUDE_API_KEY`,
реального вызова Anthropic нет («Пока возвращаем моковые результаты»),
`generateMockFixes` (`:42`, `:129+`); `claude-bot-prompts.ts` — каталог промптов.

### 9.6 Render-агент — третья LLM-цепочка

`apps/vibee-editor/render/src/agent/provider.ts:24-30`:
`zai | kie | zai-lite | nemotron | reserve | ollama`; дефолтный порядок
`ORDER_DEFAULT="zai,kie,zai-lite,nemotron,reserve,ollama"`
(`src/spec/agent-provider-chain.gen.ts:10`).

- `zai`: `https://api.z.ai/api/coding/paas/v4`, `glm-4.7-flash`, `GLM_API_KEY`
  (`provider.ts:192-211`; coding-plan ключи работают только на coding-endpoint
  `:186-191`).
- `zai-lite`: тот же base, `glm-4.5-flash`, отдельный `ZAI_LITE_API_KEY`
  (`:239-272`) из-за per-key лимитов (`:251-257`).
- `kie` (чат): `https://api.kie.ai/<model>/v1` (`gen.ts:25`),
  `KIE_CHAT_MODEL || 'gemini-2.5-flash'` (`gen.ts:23-24`, `provider.ts:582-586`);
  glm-3 избегают, потому что Gemini 3 требует thought-signatures в каждом
  tool-раунде (`provider.ts:213-228`).
- `nemotron`: vision/audio-модальности, `https://integrate.api.nvidia.com/v1`,
  `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`, `NVIDIA_API_KEY` (`:273-304`).
- `reserve`: generic `RESERVE_BASE_URL/RESERVE_API_KEY/RESERVE_MODEL` (`:323-332`).
- `ollama`: внутренний `http://queen-ollama.platform.internal:11434/v1`,
  `OLLAMA_MODEL || 'qwen3:1.7b'`, tools отключены (`:333-344`).
- Выбор провайдера: БД `agent_settings.agent_provider` перекрывает env
  `AGENT_PROVIDER` (`provider.ts:524-535`, тест `provider-choice.test.ts:42-84`);
  `AGENT_MODEL` влияет только на собственного провайдера агента (`:642-647`,
  `gen.ts:32`), не на Kie. Роут `/api/agent/provider` — только для
  `TELEGRAM_OWNER_ID` (тест `:110-126`).
- Пулы ключей с ротацией: `GLM_API_KEYS`, `KIE_AI_API_KEYS`, `*_2.._9`
  (`:37-45`, `:453-467`).
- Транспорт к боту: `src/services/trinityAgent.ts` — base
  `https://vibee-render-production.up.platform.app` (`:37`), `X-Api-Key` =
  `RENDER_API_KEY` (`:171-173`), история `GET /api/agent/history?limit=40`
  (`:60`), чат — NDJSON-стрим `POST /api/agent/chat` (`:587-628+`), ответ несёт
  `provider` как `provider/model` (`:69-73`), таймауты 90 с тишины / 420 с ход.

---

## 10. Аватары, голос, lip-sync

- **Sync Labs**: `src/core/synclabs/{createVoiceSyncLabs,generateLipSync}.ts`,
  env-имена `SYNC_API_KEY`/`SYNC_LABS_API_KEY`; в lip-sync конфиге `sync_v2`
  `isAvailable:false`, но провайдер `sync` стоит вторым в фабрике приоритетов
  (`provider-factory.ts:84-89`), baseUrl `https://api.sync.so` (`:155-176`).
- **HeyGen**: `src/services/heygen.ts` (79 строк), `heygenService.ts`;
  три пары ключей — `HEYGEN_API_KEY`, `HEYGEN_COCOAGE_API_KEY` +
  `HEYGEN_COCOAGE_VOICE_ID`, `HEYGEN_HAIM_API_KEY` + `HEYGEN_HAIM_VOICE_ID`.
  В `helpers/ai-reels-pricing.ts` heygen = 3⭐/s (0⭐ со своим ключом) — **LIVE**
  в ai-reels.
- **Hedra**: `src/services/hedra.ts` (93 строки), `HEDRA_API_KEY`; в прайсере
  hedra = 5⭐/s — **LIVE** в ai-reels.
- **Свой ai-server**: `src/core/ai-server/{generateAiServerLipSync,lipsync-adapter}.ts`,
  env `AI_SERVER_URL`/`AI_SERVER_API_KEY` (8/8 упоминаний); план A гибридов
  нейрофото и lip-sync — **LIVE**.
- **Kling native**: `src/core/kling/index.ts` — рядом с Replicate-вариантом;
  в `lipsync-models.config.ts` Kling-lipsync указан через replicate
  (`kwaivgi/kling-lip-sync`), сам `core/kling` вызовов вне legacy не нашёл —
  считаю **CFG-UNUSED** (оценка по grep; субагент-отчёт по видео не получен).
- **Kie lip-sync**: `veed/fabric` (18 кредитов ≈ $0.09) и
  `kie/kling/ai-avatar-standard` (агент, 480p). render помечает
  `FAILS_AT_PROVIDER = {veed/fabric-1}` — фактические отказы на стороне Kie.
- **Общий рунг Kie (volcengine video-to-video lip-sync)**: официальная цена from
  $0.04/s = 8 кредитов/s (страница `kie.ai/pricing`, 2026-12-06) — самый дешёвый
  живой lip-sync рунг на Kie; в репо не привязан.

---

## 11. Мёртвое, заглушки, не-AI

| Единица                                           | Что                                                                                   | Доказательство мёртвости                                                                                                                                                                              |
| ------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `UniversalProviderManager`                        | реестр 488 строк с ценами                                                             | 0 вызовов вне файла и теста; `scripts/orphan-modules.cjs:180`; цены конфликтуют с живыми                                                                                                              |
| `generateNanoBananaKie.ts`                        | Kie `google/nano-banana-edit`, callback-only, 8⭐                                     | «nothing calls» в тестах `__tests__/money/refusalOffersAWayToPay.test.ts:383`, `chargeSiteCensus.test.ts:210`                                                                                         |
| `generateGeminiImage.ts`                          | OpenRouter Gemini 2.5 Flash Image + img2img через Replicate `flux-1.1-pro`, 12⭐      | тот же тест `:383`                                                                                                                                                                                    |
| `generateMidjourneyImage.ts`                      | Replicate `adminconteudosflix/midjourney-allcraft…`, 9⭐                              | единственный потребитель — мёртвый `UniversalProviderManager.ts:329`                                                                                                                                  |
| `MidjourneyProvider.ts`                           | официальный `https://api.midjourney.com/v1`, retry 3× (`:70-97`), 9/12⭐ (`:250-258`) | вызовов нет; env `MIDJOURNEY_API_KEY` не нужен                                                                                                                                                        |
| `services/elevenLabs/index.ts`                    | TTS/транскрипция                                                                      | `throw 'TODO: Implement … not implemented'`                                                                                                                                                           |
| `services/kieAI/index.ts` (18 строк)              | `generateBRollPrompts`                                                                | `throw new Error('… not implemented')`                                                                                                                                                                |
| `generateNeuroImage.ts`, `generateTextToImage.ts` | обёртки-барrels `services/index.ts:2-3`                                               | вызовов нет — legacy                                                                                                                                                                                  |
| `generateNeuroImageV2.ts`                         | POST `/generate/neuro-photo-v2` на свой API                                           | в `src/` вызовов нет — резерв/неясно                                                                                                                                                                  |
| legacy GPT-генераторы (5 шт.)                     | см. §9.4                                                                              | ре-экспорт + только тесты                                                                                                                                                                             |
| `claude-integration.service.ts`                   | мок вместо Anthropic                                                                  | `:22-42`, `:129+`                                                                                                                                                                                     |
| x402                                              | USDC на Base — **не AI**                                                              | `core/x402/index.ts:1-12`; `X402_SETTLEMENT_IMPLEMENTED=false` (`:117`), кнопка не предлагается (`:120-125`), роутер не смонтирован (тест `money/x402-is-not-offered-while-it-cannot-credit.test.ts`) |
| `inngest_app/inngest-provider.ts`                 | менеджер двух инстансов Inngest — **не AI**                                           | BOT/RENDER (`:14-22`), `@ts-nocheck` (`:1`), синглтон (`:307`)                                                                                                                                        |

---

## 12. Деньги: формулы и расхождения

### 12.1 Базовые константы

- `STAR_COST_USD = 0.016`, `MARKUP_MULTIPLIER = 1.5`
  (`src/price/constants/index.ts:10,16`, прокинуты как `starCost`/`interestRate`
  `:44-45`); `usdToStars`/`starsToUSD` (`:58-69`).
- Формула изображений: `calculateFinalImageCostInStars(baseCost)` =
  `Math.ceil(baseCost × 1.5 / 0.016)`
  (`src/price/models/calculateFinalImageCostInStars.ts`) — **с наценкой**.
- Формула режимов: `stars = (baseCostInDollars / starCost) × numImages × interestRate`
  (`src/price/helpers/modelsCost.ts:95`); базовые себестоимости — `BASE_COSTS`
  (`:26-56`: NeuroPhoto 0.08, TextToSpeech 0.12, KlingVideo 1.1, LipSync 0.14 и др.).
- **Исключения без наценки**: часть сервисов использует `floor(...)` без ×1.5
  (`src/interfaces/paidServices.ts:256-269`) — например face-swap 0⭐
  (§6.2); видео-модели `unified-video-models.config.ts` считаются из кредитов Kie
  по курсу 1⭐ = $0.016 **без наценки** (сам файл так и пишет: veo3_fast
  `$0,40 / $0,016 = 25⭐ (БЕЗ наценки)`; OWNER-DECISIONS §23).
- ai-reels: `finalPrice = Math.ceil(subtotal × 1.5)`
  (`src/helpers/ai-reels-pricing.ts`), где b-roll = 40⭐ × кол-во, elevenlabs =
  0.5⭐/s, аватар 3–5⭐/s, инфраструктура 25 + 5×b-roll; `STAR_TO_RUB_RATE = 1.36`.

### 12.2 Три несовпадающие цены на одни и те же модели (факт кода)

| Модель     | `unified-video-models.config.ts` | `helpers/ai-reels-pricing.ts`           | `UniversalProviderManager` (мёртвый)                                                              |
| ---------- | -------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Veo 3 Fast | 25⭐ («$0.40/8с без наценки»)    | 40⭐ за b-roll 8 с («официальная цена») | $0.05/s (≈33⭐/8с с наценкой)                                                                     |
| Sora 2     | 9⭐ deprecated                   | —                                       | $0.015/s c комментарием «~94⭐ per 10 seconds» — арифметически неверно (0.15×10с = $0.15 ≈ 9.4⭐) |
| Sora 2 Pro | 19⭐ fixed, active               | —                                       | $0.02/s (≈125⭐/10с)                                                                              |

### 12.3 Расхождение единиц измерения с официальной ценой (проверено 2026-12-06)

- Официально Kie: **Veo 3.1 Lite — 30 кредитов (≈$0.15) за 720p-ролик, 35 (≈$0.175)
  за 1080p, 150 (≈$0.75) за 4K — ЦЕЛИКОМ за видео** (`https://kie.ai/veo-3-1`).
- В репо `veo-3.1` помечен deprecated/replicate по **$0.75/s**
  (`unified-video-models.config.ts:487` область) — это совпадает с ценой 4K **за
  видео**, а не за секунду: вероятная ошибка единицы измерения.
- WAN 2.5: репо считает 12 кредитов/s (720p) и 20/s (1080p); матрица 5с→19⭐/31⭐,
  10с→38⭐/62⭐ (`unified-video-models.config.ts:368-396`) — прямая конвертация
  $0.06/s и $0.10/s **без наценки**. Официальная страница даёт «wan 2.5 from
  $0.3 per video (60 кредитов)» — нижняя граница совпадает с репо-720p-5с ($0.30),
  старшие варианты не сверены построчно.

### 12.4 Официальные цены Kie (страница `kie.ai/pricing`, 2026-12-06; 1 кредит ≈ $0.005)

(все «from» — минимальные по вариантам; полный список сохранён в истории сессии)

| Модель                    | Цена                    | Модель                      | Цена                                    |
| ------------------------- | ----------------------- | --------------------------- | --------------------------------------- |
| seedance-2                | from $0.057/s           | seedance-2 fast             | from $0.034/s                           |
| seedance-2-5              | from $0.085/s           | seedance-2-5-flash          | from $0.0575/s                          |
| seedance-2-mini           | from $0.012/s           | seedance v1 lite/pro        | $0.01 / $0.014 /s                       |
| veo 3.1                   | from $0.025/видео       | kling 2.1 / 2.5 turbo / 2.6 | from $0.2525 / $0.315 / $0.315 за видео |
| kling 3.0 / turbo         | $0.0755 / $0.101 /s     | kling 4.0 / flash           | $0.0425 / $0.0565 /s                    |
| kling image 4.0           | $0.0025/картинка        | kling AI Avatar             | $0.0505/s                               |
| nano banana / edit        | $0.02/картинка          | nano banana pro             | from $0.09/картинка                     |
| gpt image 1.5 / 2         | $0.02 / $0.03           | gpt-image-2-5-flare         | $0.03 (6 кр)                            |
| ElevenLabs TTS            | from $0.028/1000 симв.  | ElevenLabs v3               | from $0.07/1000 симв.                   |
| Topaz image/video upscale | $0.05/картинка, $0.04/s | volcengine lip-sync         | from $0.04/s                            |
| wan 2.2 turbo / animate   | $0.04 / $0.03 /s        | wan 2.5 / 2.6               | from $0.3 / $0.35 за видео              |
| wan 2.7 image / pro       | $0.024 / $0.06          | wan 2.7 video               | $0.08/s                                 |
| wan 3.0 video / prime     | $0.04 / $0.0612 /s      |                             |                                         |

Репо использует (active): `sora-2-pro` (19⭐), `wan-2.5-t2v/i2v` (19–62⭐).
Deprecated-набор (`veo3*`, kling-_, seedance-_, hailuo-\*, pixverse, runway-aleph,
sora-2) ссылается на Replicate-модели — всё «❌ ОТКЛЮЧЕНО: используй Kie.ai вместо
Replicate» (`unified-video-models.config.ts:132-556` области). Текущий маркет Kie
(2026-12-06) предлагает lineage новее: Seedance 2.5/2.0, Kling 4.0/O3/3.0, Wan 3.0/2.7,
Veo 3.1 — прямого Sora нет.

---

## 13. Health и failover

- **Единственный живой монитор**: `src/services/provider-health-monitor.ts`
  (полностью прочитан):
  - свои fetch-пробы: fal `POST queue.fal.run/fal-ai/flux-schnell`
    («Exhausted balance» → standing, `:323-368`); replicate `GET /v1/account`
    (401 → standing, `:370-415`); zai `GET api.z.ai/models` с `GLM_API_KEY`
    (`:417-462`); elevenlabs `GET /v1/user/subscription` (<1000 символов →
    standing, `:464-509`).
  - **Kie.ai не пробуется** (`:515-520`) — хотя это живой провайдер;
    replicate — `OFF_BY_DESIGN` (`:155`); skip/watch из env
    `HEALTH_SKIP_PROVIDERS`/`HEALTH_WATCH_PROVIDERS` (`:163-172`).
  - transient ⇔ HTTP 429 или ≥500 (`:37-39`); интервал 5 мин (`:42`); порог
    2 подряд (env `HEALTH_FAILURE_THRESHOLD`, `:66-67`) ИЛИ 3 из 6
    (`:102-103`) ≈ 25 минут; таймаут пробы 10 с (env `HEALTH_PROBE_TIMEOUT_MS`,
    `:113-114`); пейджинг владельцу `notifyAdmin` через `BOT_TOKEN_1` +
    `ADMIN_CHAT_ID` (`:294-321`).
  - `isProviderAvailable` — **fail-open**: неизвестный/устаревший провайдер
    считается доступным (`:622-627`); запуск на боте `src/index.ts:497-500`;
    гейт перед генерацией `src/services/generateNeuroPhotoHybrid.ts:143-144`.
- **API**: `GET /api/providers` за `requireInternalKey`, `?refresh=true` →
  `checkAllProviders` (`src/api_server/index.ts:92-103`); тест авторизации
  `src/__tests__/api_server/providersRouteAuth.test.ts`.
- **Read-only CLI**: `scripts/provider-liveness.cjs` — пингует replicate/openai/
  elevenlabs с таймаутом 15 с; REJECTED = 401/403 + фразы-маркеры (`:87-89`);
  `--gate` → exit 1 при отказанном ключе (`:166-175`); kie/fal/zai не пингует.
- **Реальный failover** (не через реестр): аватар-цепочка сцены
  GPT25 → Seedream45 → NanoBanana → FluxKontextMax → FluxKontext
  (`avatarTransformScene:2565-2666`); диспетчер aiPhotoshopScene по `model_key`
  (`:3640-3844`) с `suppressUserErrors`; in-service — только
  `generateNeuroPhotoDirect` (fal→Replicate) и `generateNeuroPhotoMulti/Hybrid`
  (ai-server→прямой путь).

---

## 14. Учётные данные (только имена env)

`.env` — только 5 бутстрап-переменных Infisical
(`INFISICAL_CLIENT_ID/CLIENT_SECRET/PROJECT_ID/ENVIRONMENT`, `NODE_ENV` —
`.env.example`); остальное из Infisical/platform.

Имена, найденные в коде (значения не раскрывались): `KIE_AI_API_KEY`,
`KIE_AI_API_KEYS`, `KIE_API_KEY`, `KIE_CHAT_MODEL`, `KIE_LIVE_PROBE`,
`REPLICATE_API_TOKEN`, `REPLICATE_USERNAME`, `REPLICATE_WEBHOOK_URL`,
`REPLICATE_RUN_TIMEOUT_MS`, `FAL_KEY`, `FAL_DEFAULT_LORA_PATH`, `FAL_LORA_TRIGGER`,
`FAL_DEFAULT_LORA_SCALE`, `FAL_SUBSCRIBE_TIMEOUT_MS`, `ELEVENLABS_API_KEY`,
`SYNC_API_KEY`, `SYNC_LABS_API_KEY`, `HEYGEN_API_KEY`, `HEYGEN_COCOAGE_API_KEY`,
`HEYGEN_COCOAGE_VOICE_ID`, `HEYGEN_HAIM_API_KEY`, `HEYGEN_HAIM_VOICE_ID`,
`HEDRA_API_KEY`, `GLM_API_KEY`, `GLM_API_KEYS`, `GLM_MODEL`, `ZAI_BASE_URL`,
`ZAI_LITE_API_KEY`, `DEEPSEEK_API_KEY`, `GROK_API_KEY`, `OPENAI_API_KEY`,
`OPENROUTER_API_KEY`, `MIDJOURNEY_API_KEY`, `NVIDIA_API_KEY`, `NVIDIA_BASE_URL`,
`OLLAMA_ENABLED`, `OLLAMA_BASE_URL`, `OLLAMA_MODEL`, `RESERVE_BASE_URL`,
`RESERVE_API_KEY`, `RESERVE_MODEL`, `AGENT_PROVIDER`, `AGENT_MODEL`,
`RENDER_API_KEY`, `AI_SERVER_URL`, `AI_SERVER_API_KEY`, `API_SERVER_URL`,
`LOCAL_SERVER_URL`, `SECRET_API_KEY`, `BASE_WEBHOOK_URL`, `WEBHOOK_URL`,
`HEALTH_PROBE_TIMEOUT_MS`, `HEALTH_FAILURE_THRESHOLD`, `HEALTH_SKIP_PROVIDERS`,
`HEALTH_WATCH_PROVIDERS`, `BOT_TOKEN_1`, `ADMIN_CHAT_ID`, `ADMIN_TELEGRAM_ID`,
`TELEGRAM_OWNER_ID`, `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`,
`INNGEST_BASE_URL`, `BOT_INNGEST_BASE_URL`, `RENDER_INNGEST_EVENT_KEY`,
`INNGEST_DEV_URL`, `INNGEST_PROD_URL`, `X402_WALLET_ADDRESS`, `X402_NETWORK`,
`X402_FACILITATOR_URL`, `CLAUDE_API_KEY`, `SUPABASE_URL`.

---

## 15. Сверка «репо vs официальная цена» (2026-12-06)

| Модель                     | Репо                                                | Официально (Kie)                                                           | Вердикт                                                                                                            |
| -------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Veo 3 Fast                 | 25⭐ config / 40⭐ ai-reels / $0.05/s dead-registry | $0.40 за 8 с (исторически подтверждённая)                                  | 25⭐ = себестоимость без наценки; 40⭐ = продажная с наценкой; третья цена — мёртвый реестр, убрать                |
| Veo 3.1                    | deprecated, replicate, $0.75/**s**                  | Lite $0.15/$0.175/$0.75 **за видео** (720p/1080p/4K)                       | ошибка единицы измерения в репо (оценка — высокая уверенность по совпадению числа)                                 |
| WAN 2.5                    | 12/20 кр/с → 19–62⭐                                | from $0.3/видео (60 кр)                                                    | низшая точка совпадает; построчная сверка вариантов — не сверено                                                   |
| Sora 2 / Sora 2 Pro        | 9⭐ deprecated / 19⭐ active                        | **не найдены** на kie.ai market/pricing 2026-12-06                         | официальная цена не сверена; активный `sora-2-pro-image-to-video` под вопросом актуальности                        |
| GPT Image 2.5              | 5⭐ фикс (`generateGptImage25.ts:52,75`)            | gpt-image-2-5-flare $0.03 (6 кр) ≈ $0.048→3⭐ себестоимость                | 5⭐ ≈ себестоимость + мягкая наценка; замер сервиса ~50 с / 6 кредитов (`generateGptImage25.ts:69-70`) согласуется |
| veed/fabric                | 0.216 $/s (config), render: FAILS_AT_PROVIDER       | на lip-sync-странице Kie не подтверждена (проверка оборвалась по таймауту) | не сверено; render-страж считает модель отказной                                                                   |
| Kling lipsync (Replicate)  | $0.014/s (`lipsync-models.config.ts:53-56`)         | replicate.com не проверялся                                                | не сверено                                                                                                         |
| volcengine lip-sync        | в репо не привязан                                  | from $0.04/s                                                               | кандидат на дешёвый рунг (рекомендация)                                                                            |
| OpenAI / ElevenLabs прямые | мониторы красные неделями (401/400)                 | n/a                                                                        | шлюзы нерабочие, ключи из истории коммитов отозвать                                                                |

---

## 16. Выводы и рекомендации (без изменения кода)

1. **Убрать или заморозить «архитектурный» слой** `src/core/providers/` +
   `UniversalProviderManager`: он не вызывается, а его цены противоречат живым
   двум источникам. Минимум — пометить файлы «dead, prices stale».
2. **Одна цена на модель — один источник**: развести «себестоимость»
   (unified config, без наценки) и «продажную» (ai-reels, ×1.5) явными полями,
   а не тремя файлами.
3. **Veo 3.1**: исправить единицу ($/video, не $/s) до любых решений по нему.
4. **Sora 2 Pro** — проверить актуальность на Kie (в market 2026-12-06 его нет);
   иначе 19⭐-запись active вводит в заблуждение.
5. **Health-монитор не видит главного**: добавить пробу Kie (например
   `GET /api/v1/health` из adapter или лёгкий createTask dry-probe с меткой
   `KIE_LIVE_PROBE`), иначе авария основного провайдера не пейджится.
6. **Ключи из истории коммитов** (`docs/OWNER-DECISIONS.md:156-157,297`) —
   отозвать/ротировать (решение владельца; я ничего не делал с ключами).
7. **Fail-open мониторинга** (`isProviderAvailable`) — осознанно задокументировать:
   сейчас любой неизвестный провайдер считается живым.
8. **volcengine lip-sync ($0.04/s официальный)** — кандидат в конфиг
   lip-sync как дешёвый рунг вместо veed/fabric, который render помечает
   отказным (соответствует метрике владельца «себестоимость секунды липсинка»).
9. Дубликаты сервисов с разными ценами (Seedream45: 4⭐ vs 10⭐; NanoBananaPro:
   fal vs Replicate 8⭐) — выбрать по одному, чтобы цена не зависела от того,
   какой импорт попал в сцену.

---

## 17. Что верифицировано, что оценка, что неизвестно

**Верифицировано (код/страницы/тесты):** все ссылки `path:line` выше; официальные
цены Kie из таблиц §12.4/§15 (страницы от 2026-12-06); факты OWNER-DECISIONS;
мёртвость перечисленных модулей (grep + тесты); контракт монитора и API-роута.

**Оценки (помечены как оценка):** статус `core/kling` как CFG-UNUSED (grep, без
динамического анализа); Veo 3.1 «ошибка единицы измерения» — высокая уверенность,
но это интерпретация; «GPT Image 2.5 ≈ себестоимость+мягкая наценка» — арифметика,
не решение владельца.

**Неизвестно / не получено:** официальный прайс Sora 2/2 Pro и veed/fabric на Kie;
построчная сверка WAN 2.5 по всем разрешениям; **отчёт четвёртого субагента
(видео/lipsync/voice)** — раздел §10 собран из моих собственных чтений; детали
дробных ретраев `KieAiProvider` за пределами отмеченных строк.

---

## Три варианта продолжения (рекомендация — вариант 1)

1. **(Рекомендую) Инвентаризация видео/lipsync/voice от субагента №4**: я жду его
   отчёт и дополняю §5/§7/§10/§15 точными path:line по ретраям, поллингу и
   статусам; закрывает единственное «неизвестно» отчёта. Дёшево, локально, без
   изменений кода.
2. **Патч-предложения одним diff-черновиком** (не применять): единая таблица
   цен (cost/sell), правка единицы Veo 3.1, проба Kie в health-монитор.
   Средний объём, требует затем спеки `.t27` под каждое число (правило
   t27-spec-first) и решение владельца.
3. **Проверка Sora 2 Pro и volcengine lip-sync на живом Kie** (через BrowserOS,
   read-only): 2-3 страницы, закрывает строки «не сверено» в §15. Быстро, но
   маркет-страницы Kie нестабильны для скрейпа — возможны таймауты.

---

STATUS: done — отчёт написан и сохранён; данные полны на 95% (раздел видео/lipsync
собран без субагента №4, официальные цены Sora/veed не сверены).
WHAT_HAPPENED: цикл «изучить всех AI-провайдеров и написать отчёт» завершён
выпуском артефакта docs/AI-PROVIDERS-REPORT.md; встречные проверки цен по Kie
через BrowserOS дали Veo 3.1 и полную pricing-таблицу; маркет-страницы Sora/veed
не отдали цен (таймауты/отсутствие модели), последний браузерный grep упал по
таймауту и был прекращён.
WHAT_DONE: инвентаризация провайдеров (28 единиц), две архитектуры разведены,
живые цепочки текста (3 шт.), изображения (13 сервисов), lip-sync (8 рунгов),
деньги (3 формулы + 4 расхождения), health/failover, env-имена (60+),
сверка с официальными ценами, выводы и три варианта продолжения.
WHAT_WAITING: отчёт субагента f3acd3c5-94a4-43ee-9769-d723999c292b
(видео/lipsync/voice) — не получен за ~4 часа; официальные цены Sora 2/2 Pro,
veed/fabric, WAN-вариантов построчно.
BLOCKERS: нет блокирующих; браузерные таймауты на маркет-страницах kie.ai
зафиксированы как ограничение метода, не как блокер задачи.
NEXT_STEP: по умолчанию — вариант 1 (дополнение отчёта отчётом субагента №4,
когда он придёт; при неполучении — закрыть пункт «не сверено» по варианту 3).
Навык, который не загружался и упомянут по правилам: репо-скилл `kie-only`
(и `three-options-at-the-end` — варианты выше сделаны по его духу).

Цикл-dashboard:

| Метрика цикла                 | Значение                                                             |
| ----------------------------- | -------------------------------------------------------------------- |
| Задача                        | изучить всех AI-провайдеров, подробный отчёт                         |
| Статус                        | готово (95%, 1 субагент-отчёт не получен)                            |
| Артефакт                      | docs/AI-PROVIDERS-REPORT.md                                          |
| Чтений кода (полных)          | ~25 файлов + 4 субагент-аудита (3 доставлено)                        |
| Официальных страниц проверено | 7 (kie.ai), все 2026-12-06                                           |
| Расхождений цен найдено       | 4 (veo3_fast ×3, sora-комментарий, Veo 3.1 единица, WAN без наценки) |
| Изменений кода                | 0 (read-only)                                                        |
| Секретов раскрыто             | 0 (только имена env)                                                 |
