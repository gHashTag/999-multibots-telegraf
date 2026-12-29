G=dict(
primary='kit-primary script-generate-btn generate-btn send-btn conv-rail__new script-output-cta script-copy-all-btn script-template-save-btn result-publish-btn ai-assembly__button remote-browser__cta type-sheet__btn--go asked-permission__yes desks__run agent-card__yes agent-cards__all send-card__send agent-skills-add__button voice-overlay__action--primary profile-page__error-home profile-edit__save soul-editor__save profile-skills__save profile-files__cta empty-state__action follow-button tg-code__go profile-pending__approve pair-with-app__action confirm-btn agent-card__cta crm-client__duet-go',
quiet='kit-quiet script-action-btn script-history-toggle script-clear-btn script-templates-toggle script-broll-copy result-action-btn result-add-btn result-remove-btn audio-source-btn clear-audio-btn chat-conv-btn chat-reset chat-tokens chat-topup__pack message-action suggestion-btn agent-templates__btn photo-actions__btn agent-card__no send-card__cancel remote-browser__secondary remote-browser__danger remote-browser__journal-toggle asked-permission__no desks__go type-sheet__btn tab-strip__new tab-strip__confirm-close tab-strip__confirm-keep feed-refresh feed-load-more feed-error__retry cancel-btn remix-close-btn profile-header__edit-btn profile-edit__cancel profile-edit__add-link profile-skills__add profile-skills__install profile-plan__reel profile-topup__pack profile-topup__other soul-card__edit soul-card__more soul-editor__template profile-templates__social-action profile-templates__load-more profile-templates__confirm-delete connect-tg__off connect-tg__qr tg-code__back tg-code__open-chat tg-code__change tg-code__resend tg-code__use-qr tg-qr__back admin-badge__act voice-overlay__action client-picker__more lang-toggle agent-cards__more harness-callout__cta agent-card__cta--preview connection-btn',
round='kit-round attach-btn voice-btn script-voice-btn voice-overlay__icon profile-cover__edit type-sheet__eye',
chip='kit-chip script-chip form-chip sort-btn script-platform-tab broll-prompt-queue__item client-helper__chip voice-mode social-links__item',
field='kit-field script-textarea script-select script-voiceover-edit script-template-input form-input form-select form-textarea chat-input conv-rail__search conv-row__rename client-picker__search agent-skills-add__input import-logins__paste type-sheet__input soul-editor__area profile-skills__input profile-skills__textarea tg-code__input',
choice='kit-choice model-btn script-history-item script-template-load profile-templates__group-head',
card='kit-card script-tips script-shortcuts-hint script-output-section script-output-block script-templates-panel broll-prompt-queue message-content chat-assets__card soul-card profile-topup hive-account-entry agent-card harness-callout profile-files__card profile-skills__item profile-plan__item profile-blog__item user-card remote-browser__note remote-browser__empty desks site-rules import-logins feed-error',
)
D={a:a.split() for a in()}
sel=lambda r,suf='':',\n'.join(f':is(#kit, body) .{c}{suf}' for c in G[r].split())
def many(r,sufs): return ',\n'.join(f':is(#kit, body) .{c}{s}' for s in sufs for c in G[r].split())
css=f'''/*
 * THE CONTROLS OF THE T27 UI KIT. One look for every button, chip, field, card
 * and tab of the app; the numbers are packages/vibee-atoms/src/spec/
 * kit-controls.t27, and kit-controls.test.ts holds this file to them.
 *
 *   primary  solid metal pill, black letters: the one thing to do here
 *   quiet    an outline pill: everything else that can be pressed
 *   round    a pressed icon with no word
 *   chip     a small pill; the chosen one is solid metal
 *   field    where a person types or picks
 *   choice   a card that is an answer: name, a line under it
 *   card     what holds words; a hairline, never a box in a box
 *
 * A screen keeps its own stylesheet for places and sizes. How a control looks
 * is said here only: a new button joins a list below instead of being drawn
 * again. `:is(#kit, body)` outweighs a screen's stylesheet whatever chunk it
 * arrives in, without !important.
 */
:root {{
  --kit-surface: #0a0a0a;
  --kit-field: #111111;
  --kit-line: #333333;
  --kit-hair: rgba(255, 255, 255, 0.1);
  --kit-muted: #a6a6a6;
  --kit-dust: #b0b0b0;
  --kit-metal: #f8f8f8;
  --kit-touch: 44px;
  --kit-pill: 999px;
  --kit-card: 16px;
  --kit-field-radius: 14px;
  --kit-mono: 'JetBrains Mono', ui-monospace, Menlo, monospace;
}}

/* ---- primary ------------------------------------------------------------- */
{sel('primary')} {{
  color: #000;
  font-family: inherit;
  font-weight: 600;
  text-decoration: none;
  text-shadow: none;
  letter-spacing: 0;
  text-transform: none;
  background: var(--kit-metal);
  border: 1px solid var(--kit-metal);
  border-radius: var(--kit-pill);
  box-shadow: none;
}}

{many('primary',[':hover:not(:disabled)'])} {{
  color: #000;
  background: #fff;
  border-color: #fff;
  filter: none;
}}

{many('primary',[':disabled',"[aria-disabled='true']"])} {{
  color: #888;
  background: #1a1a1a;
  border-color: #1a1a1a;
  opacity: 1;
}}

/* ---- quiet --------------------------------------------------------------- */
{sel('quiet')} {{
  color: var(--kit-metal);
  font-family: inherit;
  font-weight: 500;
  text-decoration: none;
  text-shadow: none;
  letter-spacing: 0;
  text-transform: none;
  background: transparent;
  border: 1px solid var(--kit-line);
  border-radius: var(--kit-pill);
  box-shadow: none;
}}

{many('quiet',[':hover:not(:disabled)'])} {{
  color: #fff;
  background: rgba(255, 255, 255, 0.06);
  border-color: #888;
  filter: none;
}}

{many('quiet',[':disabled'])} {{
  color: #888;
  border-color: #222;
  opacity: 1;
}}

:is(#kit, body) .script-action-btn.primary {{
  color: #000;
  background: var(--kit-metal);
  border-color: var(--kit-metal);
}}

:is(#kit, body) .send-btn.send-btn--stop {{
  color: var(--kit-metal);
  background: transparent;
  border-color: #888;
}}

/* The one button of a form is as tall as a finger. */
:is(#kit, body) .script-generate-btn,
:is(#kit, body) .generate-btn,
:is(#kit, body) .conv-rail__new,
:is(#kit, body) .send-btn,
:is(#kit, body) .remote-browser__cta,
:is(#kit, body) .feed-error__retry {{
  height: auto;
  min-height: var(--kit-touch);
  padding: 10px 20px;
  font-size: 16px;
}}

/* ---- round --------------------------------------------------------------- */
{sel('round')} {{
  display: inline-grid;
  place-items: center;
  color: var(--kit-metal);
  background: transparent;
  border: 1px solid var(--kit-line);
  border-radius: 50%;
  box-shadow: none;
}}

{many('round',[':hover:not(:disabled)'])} {{
  background: rgba(255, 255, 255, 0.06);
  border-color: #888;
}}

:is(#kit, body) .attach-btn,
:is(#kit, body) .voice-btn {{
  flex: none;
  width: var(--kit-touch);
  min-width: var(--kit-touch);
  height: var(--kit-touch);
  padding: 0;
}}

:is(#kit, body) .script-voice-btn.listening {{
  color: #000;
  background: var(--kit-metal);
}}

/* ---- chip ---------------------------------------------------------------- */
{sel('chip')} {{
  min-height: 36px;
  height: auto;
  padding: 6px 14px;
  color: var(--kit-muted);
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.3;
  background: transparent;
  border: 1px solid var(--kit-line);
  border-radius: var(--kit-pill);
  box-shadow: none;
}}

{many('chip',[':hover'])} {{
  color: #fff;
  background: rgba(255, 255, 255, 0.06);
  border-color: #888;
}}

{many('chip',['.active','.is-active',"[aria-pressed='true']"])} {{
  color: #000;
  font-weight: 600;
  background: var(--kit-metal);
  border-color: var(--kit-metal);
}}

:is(#kit, body) .script-chips,
:is(#kit, body) .form-chips {{
  gap: 8px;
}}

@media (pointer: coarse), (max-width: 768px) {{
  {sel('chip').replace(chr(10),chr(10)+'  ')} {{
    min-height: var(--kit-touch);
  }}
}}

/* A kit button made of nothing but its role. */
.kit-primary,
.kit-quiet {{
  display: inline-flex;
  gap: 8px;
  align-items: center;
  justify-content: center;
  min-height: var(--kit-touch);
  height: auto;
  padding: 10px 20px;
  font-size: 16px;
  cursor: pointer;
}}

.kit-round {{
  flex: none;
  width: var(--kit-touch);
  min-width: var(--kit-touch);
  height: var(--kit-touch);
  padding: 0;
  cursor: pointer;
}}

.kit-chip {{
  cursor: pointer;
}}

.kit-chips {{
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}}

/* ---- field --------------------------------------------------------------- */
{sel('field')} {{
  color: var(--kit-metal);
  font-family: inherit;
  font-size: 16px;
  line-height: 1.45;
  background-color: var(--kit-field);
  border: 1px solid var(--kit-line);
  border-radius: var(--kit-field-radius);
  box-shadow: none;
}}

{many('field',['::placeholder'])} {{
  color: #888;
  opacity: 1;
}}

{many('field',[':focus'])} {{
  background-color: var(--kit-field);
  border-color: var(--kit-metal);
  outline: none;
  box-shadow: none;
}}

:is(#kit, body) .form-range {{
  color: var(--kit-metal);
  border-color: var(--kit-line);
}}

:is(#kit, body) .script-textarea,
:is(#kit, body) .form-textarea {{
  padding: 14px 16px;
}}

:is(#kit, body) .script-select,
:is(#kit, body) .form-select,
:is(#kit, body) .form-input {{
  min-height: var(--kit-touch);
  height: auto;
  padding: 10px 16px;
}}

:is(#kit, body) .conv-rail__search,
:is(#kit, body) .client-picker__search {{
  min-height: var(--kit-touch);
  border-radius: var(--kit-pill);
  padding-inline: 16px;
}}

:is(#kit, body) .chat-input {{
  min-height: var(--kit-touch);
  border-radius: 22px;
  padding: 10px 18px;
}}

/* The words over a field: the kit's mono caption. */
:is(#kit, body) .script-field > label,
:is(#kit, body) .form-group > label {{
  color: var(--kit-muted);
  font-family: var(--kit-mono);
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}}

/* ---- choice -------------------------------------------------------------- */
{sel('choice')} {{
  color: var(--kit-metal);
  background: transparent;
  border: 1px solid var(--kit-line);
  border-radius: var(--kit-card);
  box-shadow: none;
}}

{many('choice',[':hover'])} {{
  background: rgba(255, 255, 255, 0.04);
  border-color: #888;
}}

:is(#kit, body) .model-btn {{
  padding: 12px 16px;
}}

:is(#kit, body) .model-btn .model-name {{
  color: var(--kit-metal);
  font-size: 15px;
}}

:is(#kit, body) .model-btn .model-desc {{
  color: var(--kit-muted);
  font-size: 13px;
}}

:is(#kit, body) .model-btn.active {{
  background: rgba(255, 255, 255, 0.06);
  border-color: var(--kit-metal);
  box-shadow: inset 0 0 0 1px var(--kit-metal);
}}

/* ---- card ---------------------------------------------------------------- */
{sel('card')} {{
  background: rgba(10, 10, 10, 0.82);
  border: 1px solid var(--kit-hair);
  border-radius: var(--kit-card);
  box-shadow: none;
}}

/* A person's own words are the brighter ones. */
:is(#kit, body) .message.user .message-content {{
  background: #1a1a1a;
}}

/* ---- tabs: a line of metal over the open one, no box --------------------- */
:is(#kit, body) .ai-pipeline__item,
:is(#kit, body) .profile-tabs__tab {{
  position: relative;
  color: var(--kit-muted);
  background: transparent;
  border-color: transparent;
  border-radius: 0;
  box-shadow: none;
}}

:is(#kit, body) .ai-pipeline__item.is-active,
:is(#kit, body) .profile-tabs__tab.profile-tabs__tab--active {{
  color: var(--kit-metal);
  background: transparent;
  border-color: transparent;
}}

:is(#kit, body) .ai-pipeline__item.is-active::after,
:is(#kit, body) .profile-tabs__tab.profile-tabs__tab--active::after {{
  content: '';
  position: absolute;
  right: 22%;
  bottom: 0;
  left: 22%;
  height: 2px;
  background: linear-gradient(90deg, #555, #f8f8f8 50%, #555);
}}

:is(#kit, body) .ai-pipeline__item .ai-pipeline__label {{
  font-size: 13px;
}}

@media (max-width: 768px) {{
  :is(#kit, body) .ai-pipeline__item .ai-pipeline__label {{
    font-size: 11px;
    letter-spacing: -0.02em;
  }}
}}

/* The app's own top line speaks the same way. */
:is(#kit, body) .header .header-tab {{
  position: relative;
  background: transparent;
  border-color: transparent;
}}

:is(#kit, body) .header .header-tab.active::after {{
  content: '';
  position: absolute;
  right: 20%;
  bottom: -4px;
  left: 20%;
  height: 2px;
  background: linear-gradient(90deg, #555, #f8f8f8 50%, #555);
}}

/* On a phone the balance stands in the profile, not beside the picture. */
@media (max-width: 640px) {{
  :is(#kit, body) .header .quota-display {{
    display: none;
  }}
}}

/* ---- nothing here yet ---------------------------------------------------- */
.kit-empty {{
  display: flex;
  flex-direction: column;
  gap: 20px;
  align-items: center;
  justify-content: center;
  min-height: 46vh;
  padding: 24px;
  color: var(--kit-muted);
  font-size: 17px;
  line-height: 1.5;
  text-align: center;
  text-wrap: balance;
}}

.kit-empty > p {{
  max-width: 420px;
  margin: 0;
}}

/* ---- the sky behind the tabs: panels let it through ---------------------- */
:is(#kit, body) .kit-sky.chat-page,
:is(#kit, body) .kit-sky.generate-page,
:is(#kit, body) .kit-sky.script-page,
:is(#kit, body) .kit-sky.agents-page,
:is(#kit, body) .kit-sky.profile-page,
:is(#kit, body) .kit-sky.remote-browser {{
  background-color: #000;
}}

:is(#kit, body) .kit-sky :is(.generate-sidebar, .generate-content, .script-panel, .script-output, .script-main, .conv-rail, .results-gallery, .chat-messages, .chat-input-area, .chat-toolbar) {{
  background-color: transparent;
}}
'''
open('src/components/Kit/controls.css','w').write(css)
