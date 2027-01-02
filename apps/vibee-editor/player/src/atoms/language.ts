// ===============================
// Language Atoms - i18n with Jotai
// ===============================

import { atom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import { STORAGE_KEYS } from '@vibee/atoms'
import { IS_EMBED, embedLang } from '@/lib/embed'

export type Language = 'ru' | 'en'

export interface Translations {
  [key: string]: string
}

// ===============================
// Translations
// ===============================

const en: Translations = {
  'hiveAccount.title': 'My keys',
  'hiveAccount.short': 'My keys',
  'hiveAccount.back': 'Back to the game',
  'hiveAccount.lead':
    'Your own model provider keys. Your agent answers your chat on them first.',
  'hiveAccount.refresh': 'Refresh',
  'hiveAccount.loading': 'Loading your keys…',
  'hiveAccount.signin': 'Sign in',
  'hiveAccount.retry': 'Try again',
  'hiveAccount.working': 'One moment…',
  'hiveAccount.saved': 'Key saved. The result of its check is shown beside it.',
  'hiveAccount.checked': 'Check finished.',
  'hiveAccount.updated': 'Key updated.',
  'hiveAccount.deleted': 'Key deleted.',
  'hiveAccount.keys': 'Saved keys',
  'hiveAccount.usedFor':
    'Used for chat only: your own messages to the agent. Pictures, video, voice, business chats and automatic rounds run on our keys and cost tokens as before. If your key does not answer, the common models do.',
  'hiveAccount.empty': 'No keys yet. Add one below.',
  'hiveAccount.enabled': 'On',
  'hiveAccount.disabled': 'Off',
  'hiveAccount.check': 'Check',
  'hiveAccount.enable': 'Turn on',
  'hiveAccount.disable': 'Turn off',
  'hiveAccount.delete': 'Delete',
  'hiveAccount.deleteSure': 'Delete for good',
  'hiveAccount.add': 'Add or replace a key',
  'hiveAccount.secretNote':
    'One key per provider: saving again replaces it. The key is stored encrypted and never shown again, only its last 4 characters. Use a key with a spending limit.',
  'hiveAccount.provider': 'Provider',
  'hiveAccount.secret': 'API key',
  'hiveAccount.save': 'Save key',
  'hiveAccount.state.unchecked': 'Not checked',
  'hiveAccount.state.ok': 'Works',
  'hiveAccount.state.refused': 'The provider refused the key',
  'hiveAccount.state.unreachable': 'The provider did not answer',
  'hiveAccount.error.signin': 'Sign in to manage your own keys.',
  'hiveAccount.error.gone': 'This key is no longer saved. Refresh the list.',
  'hiveAccount.error.unreadable':
    'This key can no longer be read. Enter it again.',
  'hiveAccount.error.setup':
    'Key storage is not set up on the server. Nothing was saved.',
  'hiveAccount.error.input':
    'The key was not saved. Check the provider and the key, then enter it again.',
  'hiveAccount.error.network':
    'The service did not answer. Refresh the list before trying again.',

  // ── Remote browser ────────────────────────────────────────────────────────
  'nav.browser': 'Browser',
  'browser.title': 'My browser',
  'browser.agentWorking':
    'An agent is working here. Touch the screen to take over.',
  'browser.youDrive': 'You are driving. The agent is waiting.',
  'browser.handBack': 'Let the agent continue',
  'browser.takeTheWheel': 'Take the wheel',
  'browser.type.open': '⌨ Type text',
  'browser.sheet.label': 'Browser controls',
  'chat.cards.label': 'What the agent proposes',
  'chat.cards.approve': '✓ Approve',
  'chat.cards.decline': 'Decline',
  'chat.cards.approved': '✓ Approved',
  'chat.cards.declined': 'Declined',
  'chat.cards.skipped': 'Not chosen',
  'chat.cards.approveAll': 'Approve all · {n}',
  'browser.choice.title': 'The agent needs your decision',
  'browser.choice.actionTitle': 'The agent needs your hand',
  'browser.choice.actionHint': 'Do it in the window above, then press Done.',
  'browser.choice.done': '✓ Done',
  'browser.choice.cannot': 'Cannot',
  'browser.keys.label': 'Keys for the page',
  'browser.tabs.label': 'Open tabs',
  'browser.tabs.new': 'New tab',
  'browser.tabs.close': 'Close tab {title}',
  'browser.tabs.untitled': 'Untitled',
  'browser.tabs.refused': 'The browser did not take it',
  'browser.tabs.agentDesk': 'The agent is working here on a scheduled run',
  'browser.tabs.agentChat': 'The agent is working here for your chat',
  'browser.tabs.confirmDesk':
    'The agent is working in {title} on a scheduled run. Close it anyway?',
  'browser.tabs.confirmChat':
    'The agent is working in {title} for your chat. Close it anyway?',
  'browser.tabs.closeAnyway': 'Close',
  'browser.tabs.keep': 'Keep it',
  'browser.keys.up': 'Scroll up',
  'browser.keys.down': 'Scroll down',
  'browser.ask.title': 'The agent asks your permission',
  'browser.ask.allow': 'Allow',
  'browser.ask.deny': 'Decline',
  'browser.ask.note':
    'Allow lets the agent act on this page for a few minutes.',
  'browser.ask.failed': 'Did not go through: the question may have expired.',
  'browser.type.ask.password': 'The agent needs your password',
  'browser.type.ask.email': 'The agent needs your email',
  'browser.type.ask.code': 'The agent needs a code',
  'browser.type.ask.text': 'The agent needs you to type',
  'browser.type.title': 'Type from your phone',
  'browser.type.close': 'Close',
  'browser.type.noField':
    'Tap the field on the page above -- the text goes there',
  'browser.type.target': 'into the {kind}{label} field on {host}',
  'browser.type.kind.password': 'password',
  'browser.type.kind.email': 'email',
  'browser.type.kind.text': 'text',
  'browser.type.placeholder': 'Type or paste here',
  'browser.type.show': 'Show',
  'browser.type.hide': 'Hide',
  'browser.type.put': 'Type',
  'browser.type.putEnter': 'Type + Enter',
  'browser.type.done': '✓ Typed {n} chars. Tap the next field and go on.',
  'browser.type.failed': 'The browser did not take it. Try again.',
  'browser.type.privacy':
    'Goes straight into your browser. The agent never sees it; nothing is kept.',
  'browser.journal.show': 'Journal · {n}',
  'browser.journal.hide': 'Hide journal',
  'browser.journal': 'What the agent did here',
  'browser.journal.pending': 'description on its way',
  'browser.journal.chars': 'chars',
  'browser.journal.verb.open': 'opened',
  'browser.journal.verb.read': 'read',
  'browser.journal.verb.screenshot': 'looked',
  'browser.journal.verb.click': 'clicked',
  'browser.journal.verb.type': 'typed',
  'browser.journal.verb.evaluate': 'ran code',
  'browser.journal.verb.status': 'checked tabs',
  'browser.journal.verb.close_tab': 'closed a tab',
  'browser.journal.verb.ask_permission': 'asked permission',
  'browser.fullscreen': 'Full screen',
  'browser.classic': 'Show the app menu',
  'browser.wake.ask':
    'I am handing the browser back to you and I need your help: look at the screen, work out where we stopped, and carry the task through. If you need something from me, call me with a button.',
  'browser.wake.steps': 'Your last steps:',
  'browser.wentOut':
    'The browser went out while nobody was watching — that is how it stops costing anything. Your logins are still there; open it again.',
  'browser.lead':
    'A browser of your own, running on our side. You watch it, you can take the wheel at any moment, and an agent can work in the very same browser.',
  'browser.loading': 'Looking for your browser…',
  'browser.youSignIn':
    'You sign into your accounts yourself, inside the picture. Only video travels back, so the password never reaches us and never reaches the agent. Never send a password in a chat.',
  'browser.open': 'Open my browser',
  'browser.opening': 'Starting…',
  'browser.startsIn': 'It takes about ten seconds to start.',
  'browser.openTab': 'Open my browser',
  'browser.whyTab':
    'It opens in a separate tab: inside this page the browser would not be allowed to remember that it is you.',
  'browser.close': 'Close the browser',
  'browser.closeKeeps':
    'Closing keeps you signed in. “Forget everything” wipes the logins for good.',
  'browser.forget': 'Forget everything',
  'browser.forget.sure': 'Yes, wipe it',
  'browser.sites.open': 'My sites',
  'browser.sites.title': 'Where the agent asks first, or never goes',
  'browser.sites.how':
    'Ask first: the agent may open and read the site, but every click, typing or script there needs your yes, as on a bank. Never: the agent does not open, read or take a picture of it at all. Banks, mail and payment pages are already guarded for everyone. The agent can add a site or make a rule stricter; only you can remove one or soften it.',
  'browser.sites.placeholder': 'bank.com or yandex.ru/mail',
  'browser.sites.ask': 'Ask first',
  'browser.sites.block': 'Never',
  'browser.sites.toAsk': 'Allow with a yes',
  'browser.sites.toBlock': 'Make it never',
  'browser.sites.remove': 'Remove',
  'browser.sites.byAgent': 'added by the agent',
  'browser.sites.loading': 'Reading your list…',
  'browser.sites.empty': 'No sites of your own yet.',
  'browser.sites.unreadable':
    'Your list could not be read right now, so the agent opens and reads nothing until it can.',
  'browser.sites.fail': 'Not saved: {error}',
  'browser.sites.readFail': 'Could not load your list: {error}',
  'browser.sites.badSite':
    'Not saved: that is not one web address. Write it like bank.com or yandex.ru/mail.',
  'browser.sites.full': 'Not saved: the list is full. Remove a site first.',
  'browser.sites.unreadableNow':
    'Not saved: your list cannot be read right now. Try again in a minute.',
  'browser.import.open': 'Bring my logins',
  'browser.round': 'Walk my accounts',
  'browser.desks': 'The agent s desks',
  'browser.desks.all': 'All desks at once',
  'browser.runs': 'Runs the agent repeats',
  'browser.runs.about': 'Saved steps — hover to read them before starting',
  'browser.desks.allAbout': 'Each in its own window, side by side',
  'browser.round.going': 'Walking…',
  'browser.round.done': 'Walked them — the report is in your chat',
  'browser.round.failed': 'The walk did not start',
  'browser.import.title': 'Bring your logins over',
  'browser.import.passwords':
    'Passwords: open Bitwarden in the browser (its icon is in the toolbar) and sign in to it. Every password then fills in by itself, and none of them passes through us.',
  'browser.import.cookiesHow':
    'Sessions: on your computer, export your cookies with the Cookie-Editor extension (Export → JSON), or with “Get cookies.txt LOCALLY” for every site at once, and drop the file here.',
  'browser.import.file': 'Choose a file',
  'browser.import.paste': 'or paste the export here',
  'browser.import.go': 'Bring them in',
  'browser.import.going': 'Bringing them in…',
  'browser.import.done': 'Done: {n} cookies for {sites}.',
  'browser.import.signedIn': 'Signed in to {networks}.',
  'browser.import.signedInNone':
    'No network is signed in yet — those sites may need you to sign in again.',
  'browser.import.andMore': 'and {n} more',
  'browser.import.fail': 'Could not bring them in: {error}',
  'browser.import.warn':
    'Cookies are the keys to your accounts: bring only your own. They go straight into your browser and are not kept by us. Google and banks may still ask you to sign in again — that is their protection working.',
  'browser.closed':
    'The browser is open to its owner only for now. Your account is not on the list.',
  'browser.unavailable':
    'A remote browser is not set up on this deployment yet.',
  'browser.signInFirst':
    'Sign in to see your browser: it has to know who you are first.',
  // ── CRM ───────────────────────────────────────────────────────────────────
  'profile.club_only': 'The profile is open to club members',
  'profile.club_only_desc':
    'A paid month or a pass opens every profile — and yours becomes visible to the others.',
  'profile.club_only_cta': 'Open my profile',
  'crm.title': 'CRM',
  'crm.sections': 'CRM sections',
  'crm.section.work': 'Work',
  'crm.section.map': 'Map',
  'crm.section.contacts': 'Contacts',
  'crm.contacts.find': 'Find a contact',
  'crm.summary.paid': 'Paid',
  'crm.summary.paid.yes': 'yes',
  'crm.summary.paid.no': 'not yet',
  'crm.summary.paid.last': 'last payment {date}',
  'crm.summary.talk': 'Talk',
  'crm.summary.talk.hint': '↓ from them, ↑ from you',
  'crm.summary.groups': 'In groups',
  'crm.summary.since': 'Since',
  'crm.feed.in': 'They wrote',
  'crm.feed.out': 'You wrote',
  'crm.feed.group': 'In the group «{group}»',
  'crm.feed.touch.written': 'Offer sent',
  'crm.feed.touch.replied': 'Replied',
  'crm.feed.touch.later': 'Asked for later',
  'crm.feed.touch.refused': 'Refused',
  'crm.feed.touch.bought': 'Bought',
  'crm.feed.touch.note': 'Note',
  'crm.feed.move': 'Move pressed: {move}',
  'crm.feed.filter.all': 'All',
  'crm.feed.filter.in': 'DMs',
  'crm.feed.filter.group': 'Groups',
  'crm.feed.filter.touch': 'Touches',
  'crm.feed.more': 'Show more ({n})',
  'crm.feed.empty':
    'Nothing yet: no messages, group lines or touches with this person.',
  'crm.drafts.title': 'Waiting for your Send',
  'crm.clientGroup.title': "Client's group",
  'crm.clientGroup.members': '{n} members',
  'crm.clientGroup.none': 'No group bound',
  'crm.clientGroup.bind': 'Bind a group',
  'crm.clientGroup.change': 'Change',
  'crm.clientGroup.unbind': 'Unbind',
  'crm.clientGroup.open': 'Open',
  'crm.clientGroup.post': 'Draft a post',
  'crm.clientGroup.askPost':
    'Draft ONE message for {name} in the group «{group}»: short, useful, no pressure. Remember everybody in the group will see it — show me the card, I will press Send myself.',
  'crm.clientGroup.rule':
    'The agent writes here only through a card: it goes out when you press Send, and every member sees it.',
  'crm.clientGroup.pick': 'Pick a group',
  'crm.clientGroup.loading': 'Reading your groups…',
  'crm.clientGroup.noGroups':
    'No groups in the CRM yet — ask the agent to read your groups first.',
  'crm.clientGroup.failed': 'Could not save. Try again.',
  'crm.map.title': 'Map of your people',
  'crm.map.loading': 'Drawing the map…',
  'crm.map.failed': 'The map did not load. Try again in a minute.',
  'crm.map.empty':
    'No conversations yet — the map fills in as people write to you.',
  'crm.map.hint':
    'Tap a face for everything you can do with that person. Lines join people who write in the same group.',
  'crm.map.all': 'All',
  'crm.map.you': 'You',
  'crm.map.zoomIn': 'Zoom in',
  'crm.map.zoomOut': 'Zoom out',
  'crm.map.close': 'Close',
  'crm.map.talk': '{n} messages',
  'crm.map.sphere.business': 'Business',
  'crm.map.sphere.content': 'Content',
  'crm.map.sphere.tech': 'Tech & AI',
  'crm.map.sphere.beauty': 'Beauty & style',
  'crm.map.sphere.health': 'Health & sport',
  'crm.map.sphere.education': 'Learning',
  'crm.map.sphere.art': 'Art & music',
  'crm.map.sphere.other': 'Other',
  'crm.map.action.chat': 'Chat with the agent',
  'crm.map.action.card': 'Client card',
  'crm.map.action.links': 'Links · {n}',
  'crm.map.action.autoOn': 'AUTO: turn on',
  'crm.map.action.autoOff': 'AUTO: turn off',
  'crm.map.action.telegram': 'Open in Telegram',
  'crm.section.events': 'Events',
  'crm.section.leads': 'Leads',
  'crm.refresh': 'Refresh',
  'crm.refreshing': 'Refreshing…',
  'crm.unreachable': 'Could not load',
  // Why a CRM tool call failed before any tool spoke (lib/crmErrorText.ts).
  'crm.error.http': 'the server answered {status}',
  'crm.error.refused': 'the server refused',
  'crm.error.empty': 'empty answer',
  'crm.error.network': 'no connection to the server',
  'crm.error.badReply': 'the answer could not be read',
  // The server named its refusal (error.data.code; render crm-tool-codes.test.ts).
  'crm.error.code.tool_failed':
    'the server hit an error — try again in a minute',
  'crm.error.code.no_identity':
    'the server does not know who you are — open the app from Telegram',
  'crm.error.code.no_bots':
    'the CRM shows the audience of your bots, and no bot is registered to you',
  'crm.error.code.no_seller_session':
    'connect your Telegram account in the app — the CRM works from your own account',
  'crm.error.code.not_your_lead':
    'no such person: you have not written to each other',
  'crm.error.code.unknown_tool':
    'the server does not have this yet — try again after the update',
  'crm.error.code.bad_tool_name':
    'the request was damaged on the way — try again',
  'crm.error.code.unknown_method': 'the server did not understand the request',
  'crm.error.code.editorial_scope': 'this key may not open the CRM',
  'crm.error.code.t27_scope': 'this tool is outside the t27 scope of this key',
  'crm.error.code.game_token_scope':
    'the game sign-in does not open the CRM — open the app from Telegram',
  'sendCard.previewBroken':
    'The preview did not open — check the attachment before sending:',
  'sendCard.previewOpen': 'open the file',
  'crm.allRefused.signIn':
    'Your session was refused — open the app again from the bot, with the "Open the app" button.',
  'crm.allRefused.server':
    'Nothing came back: {reason}. That is the server, not you — press Refresh in a minute.',
  'crm.waiting.title': 'Waiting for an answer',
  'crm.waiting.none':
    'Nobody is waiting for an answer. That is good news, not an empty screen.',
  'crm.waiting.count.ours': 'waiting on us: {n}',
  'crm.waiting.count.due': 'time to return: {n}',
  'crm.waiting.count.theirs': 'awaiting reply: {n}',
  'crm.leads.title': 'Hot leads',
  'crm.leads.replyFailed':
    'The reply did not go through. The draft is kept — try again.',
  'crm.leads.counts': 'found {found}',
  'crm.leads.setAside': 'set aside, touched recently: {n}',
  'crm.leads.quiet': 'quiet for {days} d',
  'crm.audience.title': 'Audience',
  'crm.audience.total': 'total',
  'crm.audience.paying': 'paying',
  'crm.audience.came7': 'last 7 days',
  'crm.audience.came30': 'last 30 days',
  'crm.act.written': 'Wrote',
  'crm.act.replied': 'Replied',
  'crm.act.refused': 'Refused',
  'crm.act.later': 'Asked for later',
  'crm.act.bought': 'Bought',
  'crm.act.note': 'Note',
  'crm.note':
    'These buttons record what already happened — they send nothing to anybody. Sending is confirmed one message at a time in the bot chat.',
  'crm.stage.client': 'client',
  'crm.stage.refused': 'refused',
  'crm.stage.later': 'asked for later',
  'crm.stage.talking': 'talking',
  'crm.stage.written': 'written to',
  'crm.stage.winback': 'win back',
  'crm.stage.new': 'new',
  'crm.wait.ours': 'waiting on US',
  'crm.wait.prepare': 'Prepare',
  'crm.wait.prepareAsk':
    'Prepare the next message to {name}: {why}. Make it a send card — I will press Send myself.',
  'crm.funnel.title': 'Funnel by stage',
  'crm.funnel.people': 'people in conversation: {n}',
  'crm.winback.title': 'Win back former buyers',
  'crm.winback.counts': 'Paid before, quiet for {days}+ days: {found}',
  'crm.winback.none': 'No former buyers have gone quiet.',
  'crm.winback.quiet': 'quiet for {days} days',
  'crm.winback.bought': 'bought before',
  'crm.winback.return': '↩ Return',
  'crm.winback.returnAsk':
    'Draft a warm return message to {name}, a former buyer who has been quiet for {days} days. Lead with what is new since their last purchase, not a reminder of us. Make it a send card — I will press Send myself.',
  'crm.wait.theirs': 'awaiting reply',
  'crm.wait.due': 'time to return',
  // A bare number on the waiting line said nothing about its unit.
  'crm.wait.days': '{n} d',
  // Why somebody is in "waiting" and why that next step (render
  // crm-stages.ts WaitWhy, sales-playbook.ts NextWhy). The server's Russian
  // words stay the fallback for a code missing here -- see reasonLine.
  'crm.why.we_wrote_last': 'we wrote last, no answer',
  'crm.why.they_wrote': 'they wrote, nobody answered',
  'crm.why.they_replied': 'they replied, we are silent',
  'crm.why.later_due': 'asked for later — later is here',
  'crm.why.we_wrote': 'we wrote, no answer',
  'crm.why.refused': 'said no — write only if they write first',
  'crm.why.promise_late': 'promised, and the date has passed: {what}',
  'crm.why.promise_today': 'promised, due today: {what}',
  'crm.why.waits_days': 'waiting for an answer for {days} d',
  'crm.why.they_spoke_last': 'they spoke last, no answer yet',
  'crm.why.later_until': 'asked to come back later: {date}',
  'crm.why.paid_serve': 'paid — there is something to deliver, nothing to sell',
  'crm.why.paid_quiet': 'paid before and went quiet',
  'crm.why.no_talk_yet': 'no conversation yet',
  'crm.why.warm_offer': 'a warm talk, they saw a result, no offer yet',
  'crm.why.silence_after_us': 'silent {days} d after our message',
  'crm.why.we_wrote_days': 'we wrote {days} d ago, no answer',
  'crm.why.just_answered': 'we just answered — their turn',
  // ── CRM: client list and per-client workspace ────────────────────────────
  'crm.clients.title': 'Clients',
  'crm.clients.none': 'No clients with a profile or a conversation yet.',
  'crm.clients.more': 'More clients',
  'crm.clients.filter.groups': 'groups',
  'crm.groups.none':
    'No groups read yet. Ask the agent to read your groups (crm_ingest_chats with groups).',
  'crm.groups.row': '{members} members · {messages} messages read',
  'crm.group.back': 'Back to CRM',
  'crm.group.badId': 'This is not a group address.',
  'crm.group.readOnly':
    'Ask the agent for a post here: it prepares a card, and nothing is posted until you press it.',
  'crm.group.members': 'Who speaks here',
  'crm.group.noMembers':
    'Nobody has written here yet, or it has not been read.',
  'crm.group.memberMessages': '{n} messages',
  'crm.group.messages': 'Latest messages',
  'crm.group.signals': 'Buying signals: {list}',
  'crm.group.you': 'You',
  'crm.group.notFound': 'No such group in your CRM.',
  'crm.clients.loadingMore': 'Loading…',
  'crm.clients.profile': 'profile',
  'crm.clients.soul': 'SOUL',
  'crm.clients.duets': 'duets: {n}',
  'crm.clients.tasks': 'plan: {done}/{n}',
  'crm.clients.faults': 'open faults: {n}',
  'crm.clients.bots': 'owns bots:',
  'crm.clients.paid': 'paid',
  'crm.clients.paidUnknown': 'payments unavailable — stage from touches only',
  'crm.clients.filter.all': 'all',
  'crm.clients.filter.clients': 'clients',
  'crm.clients.filter.leads': 'leads',
  'crm.client.title': 'Client {id}',
  'crm.client.back': 'CRM',
  'crm.client.chatButton': 'Chat about this client',
  'crm.client.unreachable': 'unavailable',
  'crm.aside.title': 'Client card',
  'crm.aside.stage': 'Stage',
  'crm.aside.balance': 'Tokens',
  'crm.aside.waiting': 'Waiting',
  'crm.aside.waiting.yes': 'for our reply',
  'crm.aside.package': 'Has a client package',
  'crm.aside.auto': 'AUTO may write to this client',
  'crm.aside.open': 'Client screen',
  'crm.aside.telegram': 'Open in Telegram',
  'crm.aside.close': 'Close the card',
  'aiFill.button': 'Write this field with AI',
  'chat.queue.add': 'Queue',
  'chat.conv.title': 'Chats',
  'chat.conv.new': 'New chat',
  'chat.conv.untitled': 'New chat',
  'chat.conv.search': 'Search chats',
  'chat.conv.rename': 'Rename',
  'chat.conv.delete': 'Delete',
  'chat.conv.deleteConfirm': 'Delete this chat? The agent forgets it too.',
  'chat.conv.running': 'answering',
  'chat.conv.today': 'Today',
  'chat.conv.yesterday': 'Yesterday',
  'chat.conv.earlier': 'Earlier',
  'chat.conv.empty': 'No chats yet — start one.',
  'chat.conv.nothingFound': 'Nothing found',
  'chat.conv.unavailable': 'The list did not load; the chat itself works.',
  'chat.conv.open': 'Chats',
  'chat.conv.close': 'Close the list',
  'chat.stop': 'Stop',
  'chat.copy': 'Copy',
  'chat.copied': 'Copied',
  'chat.retry': 'Retry',
  'chat.jump': 'To the latest',
  'chat.code.copy': 'Copy code',
  'chat.composer.hint': 'Enter sends · Shift+Enter for a new line',
  'queen.button': 'Queen',
  'queen.title': 'Queen',
  'queen.subtitle': 'Sales supervisor for this client',
  'queen.auto': 'Hand her tasks to the agent at once',
  'queen.empty':
    'Ask where the sale is stuck — she sees the card, SOUL, plan, history and what the agent did, and sets the agent tasks.',
  'queen.ask.stuck': 'Where is the sale with this client stuck?',
  'queen.ask.next': 'What should the agent do next? Set the tasks.',
  'queen.ask.review':
    'Check what the agent did with this client — anything wrong?',
  'queen.placeholder': 'Ask the Queen…',
  'queen.give': 'Give to the agent',
  'queen.given': 'Given ✓',
  'queen.reset': 'Start over',
  'sendCard.title': 'Ready to send — needs your press',
  'sendCard.send': 'Send to {who}',
  'sendCard.cancel': 'Don’t send',
  'sendCard.sent': 'Sent to {who}',
  'sendCard.cancelled': 'Not sent',
  'sendCard.expired': 'This card expired — ask the agent to prepare it again',
  'sendCard.failed': 'Not sent',
  'sendCard.left': 'The card stays pressable for about {n} min',
  'sendCard.file': 'file',
  'picker.open': 'All clients',
  'picker.title': 'All clients',
  'picker.none': 'Nobody matches',
  'picker.more': 'Show more',
  'picker.filter.all': 'Everyone',
  'picker.filter.paid': 'Paid',
  'picker.filter.leads': 'Not yet bought',
  'chat.queue.title': 'Waiting to be sent',
  'chat.photo.title': 'Photo actions',
  'chat.photo.poster_plain': 'Poster, no people',
  'chat.photo.poster_face': 'Poster with the face',
  'chat.photo.studio': 'Studio',
  'chat.photo.variant': 'Another version',
  'chat.photo.upscale': '⬆️ Sharper',
  'chat.photo.remove_bg': 'No background',
  'chat.photo.video': 'Bring to life',
  'chat.photo.lipsync': 'Talking video',
  'chat.queue.remove': 'Remove from the queue',
  'chat.queue.hint': 'Sent in order as soon as the agent finishes answering',
  'aiFill.short': 'AI',
  'aiFill.busy': 'writing…',
  'aiFill.hint': 'Write with AI — from scratch, or improve what is there',
  'aiFill.undo': 'Undo',
  'aiFill.failed': 'AI could not write it — try again',
  'autoChip.on': 'AUTO on · until {until} · {left} left today',
  'autoChip.off': 'AUTO off',
  'autoChip.turnOn': 'Turn on',
  'autoChip.turnOff': 'Turn off',
  'autoChip.title': 'AUTO: prepared cards go to clients by themselves',
  'crm.aside.cardButton': 'Card',
  'crm.aside.waiting.no': 'no',
  'crm.aside.silent': 'Last wrote',
  'crm.aside.ago.today': 'today',
  'crm.aside.ago.days': '{n} d ago',
  'crm.aside.temp.hot': 'hot',
  'crm.aside.temp.warm': 'warm',
  'crm.aside.temp.cold': 'cold',
  'crm.aside.assistantOff':
    'Asked the assistant to stop. Only you write to this person.',
  'crm.aside.next': 'Next move',
  'crm.aside.askAgent': 'Ask the agent',
  'crm.aside.lastWords': 'Their last words',
  'crm.aside.tab.soul': 'SOUL',
  'crm.aside.tab.package': 'Rules',
  'crm.aside.tab.plan': 'Plan',
  'crm.aside.tab.history': 'History',
  'crm.aside.soul.none': 'No SOUL yet.',
  'crm.aside.soul.draft': 'draft',
  'crm.aside.soul.readAll': 'Read it whole',
  'crm.aside.soul.cut': 'Shown {shown} of {total} characters',
  'crm.aside.soul.withheld': 'SOUL is private: not yours to read.',
  'crm.aside.more': 'More',
  'crm.aside.less': 'Less',
  'crm.aside.memory': 'Memory',
  'crm.aside.portrait': 'Gift portrait',
  'crm.aside.portrait.given': 'given',
  'crm.aside.portrait.ready': 'ready — not sent yet',
  'crm.aside.portrait.drawing': 'being drawn',
  'crm.aside.portrait.none': 'not yet',
  'crm.aside.gifts': 'Gifts',
  'crm.aside.gift.portrait.give': 'Give',
  'crm.aside.gift.portrait.send': 'Send',
  'crm.aside.menu': 'Widgets',
  'crm.aside.widget.moves': 'Moves',
  'crm.aside.widget.group': 'Group',
  'crm.aside.widget.content': 'Content',
  'crm.aside.widget.templates': 'Templates',
  'crm.aside.moves.none': 'No move to suggest right now.',
  'crm.aside.package.none': 'No client package: no rules written yet.',
  'crm.aside.plan.none': 'No content plan yet.',
  'crm.aside.note.placeholder': 'A note about this client…',
  'crm.aside.note.save': 'Save',
  'crm.aside.note.saved': 'Saved to history',
  'crm.aside.note.failed': 'Not saved',
  'crm.signal.price': 'asked the price',
  'crm.signal.buy': 'wants to buy',
  'crm.signal.service': 'named a service',
  'crm.signal.urgency': 'in a hurry',
  'crm.signal.objection': 'objection',
  'crm.move.ownerOnly':
    'Assistant switched off by the client — write yourself or not at all',
  'crm.move.refused': 'Said no — do not offer anything',
  'crm.move.answer': 'They are waiting — answer first, sell after',
  'crm.move.answer.ask':
    'Draft a reply to {name}’s last message. Answer their question first; no offer unless they asked.',
  'crm.move.objection': 'There is an objection — work it',
  'crm.move.objection.ask':
    'What is {name}’s objection, and how do we answer it honestly? Draft one short message.',
  'crm.move.close': 'Buying words — propose the deal',
  'crm.move.close.ask':
    '{name} is asking about price or buying. Which of our services fits best, at what price? Draft the offer with a pay link.',
  'crm.move.portraitSend': 'The gift portrait is ready — send it',
  'crm.move.portraitSend.ask':
    'The portrait for {name} is ready. Draft the message to send it with.',
  'crm.move.portraitGive': 'Give the portrait before any offer',
  'crm.move.portraitGive.ask':
    'Prepare the free portrait for {name}: which style, and what do we write with it?',
  'crm.move.discovery': 'No package — find out what they need',
  'crm.move.discovery.ask':
    'Give me three discovery questions for {name}, based on what they wrote.',
  'crm.move.topUp': 'Low on tokens — offer a top-up',
  'crm.move.topUp.ask':
    '{name} is almost out of tokens. Draft a soft top-up offer tied to what they are working on.',
  'crm.move.nextPlanItem': 'Plan in progress — the next piece',
  'crm.move.nextPlanItem.ask':
    'What is the next item of {name}’s content plan, and what do we shoot or make today?',
  'crm.move.buildPlan': 'Paid, but no content plan',
  'crm.move.buildPlan.ask':
    'Build a content plan for {name}: three goals and the first five items.',
  'crm.move.experience': 'worked {replied} of {used}',
  'crm.move.experienceHint':
    'After this move, within 7 days: bought {bought}, refused {refused}. Moves that work for your clients rise on the card.',
  'crm.move.nudge': 'Quiet after our message — one soft touch',
  'crm.move.nudge.ask':
    '{name} went quiet after our last message. Draft ONE soft, useful touch — no pressure.',
  'crm.move.winback': 'Paid before, now quiet — win back',
  'crm.move.winback.ask':
    '{name} paid before and went quiet. What do we bring them back with?',
  'crm.move.later': 'Asked for later — keep the date',
  'crm.move.later.ask': '{name} asked to come back later. When, and with what?',
  'crm.move.writeSoul': 'No SOUL — collect it',
  'crm.move.writeSoul.ask':
    'What do we already know about {name}? Draft their SOUL from the conversation.',
  'crm.move.firstTouch': 'Never written to — first touch',
  'crm.move.firstTouch.ask':
    'Draft the first message to {name}: who we are and one useful thing for them.',
  'crm.auto.title': 'AUTO mode',
  'crm.auto.off': 'Off — every card waits for your press',
  'crm.auto.offShort': 'off',
  'crm.auto.onShort': 'until {until} · {left}/{cap} left',
  'crm.auto.stop': 'Turn off',
  'crm.auto.on': 'On until {until} · {left} of {cap} sends left today',
  'crm.auto.turnOn': 'Turn AUTO on',
  'crm.auto.turnOff': 'Turn AUTO off',
  'crm.auto.unreachable': 'the switch could not be read',
  'crm.score.line':
    'Last {days} days: {answered} answered in your chats, {auto} cards went out by themselves, {pressed} you sent — {share} without you',
  'crm.score.before': 'the week before: {left} left, {share} without you',
  'crm.score.empty': 'Last {days} days: nothing has gone out yet',
  'crm.auto.scope': 'Who it may write to',
  'crm.auto.scope.all': 'Everyone',
  'crm.auto.scope.chosen': 'Chosen',
  'crm.auto.chosen.none': 'nobody picked yet, so nothing sends',
  'crm.auto.chosen.some': '{n} picked',
  'crm.auto.hint':
    'Prepared cards go out by themselves; each send is reported with a stop button.',
  'crm.filter.search': 'Name, @username or id',
  'crm.filter.segment': 'Segment',
  'crm.vip.title': 'Under way',
  'crm.vip.note': 'Paid, or with a package, or touched this week',
  'crm.vip.empty': 'Nobody is under way yet',
  'crm.waiting.pickAll': 'Give AUTO everyone who is waiting ({n})',
  'crm.row.auto': 'AUTO',
  'crm.row.drop': 'Remove from CRM',
  'crm.row.dropAsk':
    'Remove {name} from the CRM? The cached correspondence is deleted.',
  'crm.row.dropped': 'Removed from the CRM',
  'crm.row.restore': 'Bring back',
  'crm.row.open': 'Open',
  'crm.row.more': 'Details and removal',
  'crm.filter.clear': 'Clear the search',
  'crm.clients.searching': 'Searching all contacts…',
  'crm.clients.notFound': 'Nobody found for “{q}”',
  'crm.clients.rest': 'Everyone else',
  'crm.clients.recent': 'Recent',
  'crm.client.empty': 'nothing yet',
  'crm.client.profile.title': 'Profile / SOUL / skills',
  'crm.client.profile.profile': 'profile',
  'crm.client.profile.soul': 'SOUL',
  'crm.client.profile.skills': 'skills',
  'crm.client.profile.updated': 'updated',
  'crm.client.plan.title': 'Content plan',
  'crm.client.plan.progress': '{done} of {total} done',
  'crm.client.plan.goal': 'goal',
  'crm.client.story.title': 'Story reel',
  'crm.client.story.face': 'face',
  'crm.client.story.voice': 'voice',
  'crm.client.story.vip': 'VIP',
  'crm.client.story.topic': 'Topic: any. Empty = next plan card or a fresh one',
  'crm.client.story.start': 'Make a reel',
  'crm.client.story.framesShort': '{n} frames + call',
  'crm.client.story.frames': 'Frames',
  'crm.client.story.frames.less': 'One frame fewer',
  'crm.client.story.frames.more': 'One frame more',
  'crm.client.story.frames.hint':
    '{n} × her face in a new setting, then the call',
  'crm.client.story.board.cta': 'Call to action',
  'crm.client.story.more': 'Settings: call, look, end card',
  'crm.client.story.cta': 'Call on the last frame',
  'crm.client.story.style': 'Look of the frames (light, tone)',
  'crm.client.story.quick': 'Quick topics',
  'crm.client.story.toDm': 'Send the finished reel to their DM',
  'crm.client.story.photo.avatar': 'Photo: their avatar',
  'crm.client.story.photo.own': 'Photo: your own',
  'crm.client.story.photo.avatarSelf': 'Photo: your avatar',
  'crm.client.story.photo.replace': 'Replace photo',
  'crm.client.story.scene.title': 'Scene {n}',
  'crm.client.story.scene.open': 'Scene {n}: choose its photo',
  'crm.client.story.scene.pick': 'Choose the photo for this scene',
  'crm.client.story.scene.option': 'Photo {n}',
  'crm.client.story.scene.upload': 'Upload',
  'crm.client.story.scene.back': '↺ As by default',
  'crm.client.story.scene.picked': 'Your pick',
  'crm.client.story.scene.default': 'By default',
  'crm.client.story.scene.hint':
    'Tap a scene to choose its photo · client avatars: {n}',
  'crm.client.story.scene.resetAll': '↺ Back to the avatars',
  'crm.client.story.photo.reset': '↺ Back to avatar',
  'crm.client.story.photo.uploading': 'Uploading…',
  'crm.client.story.photo.failed': 'The photo did not upload, try another',
  'crm.client.story.tips':
    'The agent writes it by the rules of a good reel: a hook in the first 2 s, one idea from problem to result, her face close up, one call at the end.',
  'crm.client.story.quick.1': 'A day in my work',
  'crm.client.story.quick.2': 'How I help clients',
  'crm.client.story.quick.3': 'Before and after',
  'crm.client.story.quick.4': 'Why people choose me',
  'crm.client.story.price': 'About {n} tokens a reel, from your balance',
  'crm.client.story.gallery': 'Ready scripts',
  'crm.client.story.gallery.hint':
    'Tap a script: its lines, frames and call fill the fields below.',
  'crm.client.story.gallery.lang.ru': 'RU',
  'crm.client.story.gallery.lang.en': 'EN',
  'crm.client.story.gallery.name.hook_studio': 'Hook: my voice, my AI',
  'crm.client.story.gallery.price': '≈ {n} tokens',
  'crm.client.story.gallery.noPrice': 'price on press',
  'crm.client.story.gallery.chosen': 'Chosen',
  'crm.client.story.gallery.clear': 'Without a script',
  'crm.client.story.gallery.line': 'Line {n}',
  'crm.client.story.starting': 'Starting…',
  'crm.client.story.started':
    'Started: «{topic}». It comes to you in the bot in 5–10 minutes: check it and forward it to the client.',
  'crm.client.story.notStarted': 'not started',
  'crm.client.story.link': 'Client’s one-tap link for the next reel',
  'crm.client.story.none': 'no reels yet',
  'crm.client.story.watch': 'watch',
  'crm.client.story.state.done': 'done',
  'crm.client.story.state.running': 'in progress',
  'crm.client.story.state.failed': 'failed',
  'crm.client.story.palette': 'End card',
  'crm.client.story.palette.none':
    'no end card — the reel ends on its last frame',
  'crm.client.story.field.bg': 'background',
  'crm.client.story.field.title': 'call',
  'crm.client.story.field.text': 'text',
  'crm.client.story.field.accent': 'button',
  'crm.client.story.field.button': 'button line',
  'crm.client.story.from.kept': 'client’s palette',
  'crm.client.story.from.profile': 'profile',
  'crm.client.story.from.default': 'default',
  'crm.client.story.kept':
    'Palette kept for this client: every next reel ends in it',
  'crm.client.story.edit': 'Change the palette',
  'crm.client.story.check': 'Check (free)',
  'crm.client.story.checking': 'Checking…',
  'crm.client.story.readable': 'Reads well',
  'crm.client.story.fix': 'Reads like this:',
  'crm.client.story.take': 'Take it',
  'crm.client.story.fixPalette': 'Or her own colour:',
  'crm.client.story.fixBg': 'Or the background:',
  'crm.client.story.keep': 'Keep for the client',
  'crm.client.story.clear': 'Take the palette off',
  'crm.client.story.checkFirst':
    'Check the palette first: only a checked card can be kept',
  'story.title': 'My reels',
  'story.toChat': 'Ask the agent',
  'story.lead':
    'Three scenes with your face in a new setting each, in your own voice, about 15 seconds, with your call to action at the end. The finished reel comes to your bot in 5–10 minutes.',
  'story.face': 'your face',
  'story.voice': 'your voice',
  'story.next': 'Next topic from your plan: «{topic}»',
  'story.topic': 'Topic: anything. Empty = the next one from your plan',
  'story.price': 'About {n} tokens a reel',
  'story.gift': 'Your reels are a gift: the owner pays for them',
  'story.make': 'Make a reel',
  'story.making': 'Starting…',
  'story.started':
    'Started: «{topic}». The reel comes to your bot in 5–10 minutes.',
  'story.notStarted': 'Not started',
  'story.mine': 'My reels',
  'story.none': 'No reels yet: the first one is one press away',
  'story.unreachable': 'Could not load your reels',
  'crm.client.duets.title': 'Duets',
  'crm.client.duets.none': 'no runs yet',
  'crm.client.duets.paid': 'paid calls',
  'crm.client.duets.media': 'media sent',
  'crm.client.duets.turns': 'turns',
  'crm.client.duets.violations': 'violations',
  'crm.client.duets.voice': 'voice flags',
  'crm.client.duets.coverage': 'coverage',
  'crm.client.duets.dry': 'dry run',
  'crm.client.duets.start': 'Start duet',
  'crm.client.duets.starting': 'Starting…',
  'crm.client.duets.confirm':
    'Dry run is off: the agent will send REAL Telegram messages to this client. Start anyway?',
  'crm.client.duets.confirmYes': 'Yes, send for real',
  'crm.client.duets.confirmNo': 'Cancel',
  'crm.client.duets.started': 'duet {id} started · {state}',
  'crm.client.duets.notStarted': 'not started',
  'crm.client.duets.error': 'could not start',
  'crm.client.duets.lines': 'lines',
  'crm.client.duets.state.done': 'done',
  'crm.client.duets.state.running': 'running',
  'crm.client.duets.state.failed': 'failed',
  'crm.client.duets.state.lost': 'lost',
  'crm.client.touches.title': 'Touches and stage',
  'crm.client.touches.stage': 'stage',
  'crm.client.touches.none': 'no touches recorded',
  'crm.client.media.title': 'Media',
  'crm.client.media.none': 'no files exchanged',
  'crm.client.media.ours': 'ours',
  'crm.client.media.theirs': 'theirs',
  'crm.client.messages.title': 'Last messages',
  'crm.client.messages.none': 'no messages yet',
  'crm.client.messages.waitingOnUs': 'waiting on us',
  'crm.client.messages.us': 'we',
  'crm.client.messages.them': 'client',
  'crm.client.chat.title': 'Conversation about client {id}',
  // The row of conversations above the chat (components/Chat/ChatThreads.tsx).
  'chat.threads.label': 'Conversations',
  'chat.team.label': 'Your team of agents',
  'chat.team.hire': 'Call {name} into the team',
  'chat.threads.agent': 'Agent',
  'chat.threads.all': 'All',
  'chat.threads.allTitle': 'All clients: search and pages',
  'crm.client.chat.back': 'To the client',
  'crm.client.chat.welcome':
    'This is the conversation about client {id}. I already hold their profile, plan and last messages — ask what to do next.',

  // ── Connecting a personal Telegram account ────────────────────────────────
  // The login is the front door of the product: a personal assistant and a CRM
  // that can do nothing at all until this screen succeeds. It is written to be
  // short and unfrightening -- one decision per screen -- while still saying
  // out loud what access is being handed over.
  'connect.title': 'Connect Telegram',
  'connect.lead':
    'The assistant works with your correspondence: it reads it, drafts replies, and sends only what you have confirmed.',
  'connect.can.read': 'Reads your dialogs, contacts and message history.',
  'connect.can.write': 'Writes to anybody only after you confirm the text.',
  'connect.can.secret':
    'The code and the two-factor password are not stored — they go straight to Telegram.',
  'connect.can.phone':
    'Your number is kept so you need not type it again; disconnecting deletes it.',
  'connect.can.off': 'You can disconnect here, in one tap.',
  'connect.step': 'Step {n} of {total}',
  'connect.back': 'Back',
  'connect.phone.title': 'Your phone number',
  'connect.phone.hint':
    'The same number your Telegram account is registered to.',
  'connect.phone.fromTelegram': 'Taken from Telegram — you can correct it',
  'connect.phone.go': 'Get the code',
  'connect.phone.going': 'Sending the code…',
  'connect.code.title': 'Enter the code',
  'connect.code.viaApp':
    'Telegram sent the code as a message — look for the "Telegram" chat',
  'connect.code.appHint':
    'It comes only to devices where this number is already signed in to Telegram. Another account on this phone will not receive it.',
  'connect.code.openChat': 'Open the “Telegram” chat',
  'connect.code.openChatHint':
    'This screen will wait for you: read the code there, come back and type it.',
  'connect.code.viaSms': 'The code was sent to you by SMS',
  'connect.code.viaCall':
    'Telegram is calling you — a voice will read the code',
  'connect.code.viaMissedCall':
    'Telegram will call and hang up — the code is the last digits of the number that called',
  'connect.code.viaEmail': 'Telegram sent the code to your login email {email}',
  'connect.code.viaEmailSetup':
    'Telegram sent no code: it asks this account to set a login email first. In Telegram open Settings → Privacy and Security → Login Email, then come back.',
  'connect.code.viaFragment':
    'The code is on fragment.com — sign in there with the wallet that owns this number',
  'connect.code.viaUnknown':
    'Telegram sent the code but did not say how — check the Telegram app and your SMS',
  'connect.code.to': 'to {phone}',
  'connect.code.change': 'Change the number',
  'connect.code.label': 'Code from Telegram',
  'connect.code.warn': 'Do not forward this code to anybody, us included.',
  'connect.code.go': 'Confirm',
  'connect.code.going': 'Checking…',
  'connect.code.resend': 'Request a new code',
  'connect.code.resendIn': 'A new code can be requested in {sec} s',
  'connect.code.useQr': 'The code does not come? Connect with a QR code',
  'connect.qr.offer': 'Connect with a QR code instead',
  'connect.qr.offerHint':
    'No number and no code: you confirm the login in your own Telegram. Needs a second screen.',
  'connect.qr.title': 'Scan with your phone',
  'connect.qr.alt': 'QR code for connecting your Telegram',
  'connect.qr.step1':
    'On your phone open Telegram → Settings → Devices → Link Desktop Device.',
  'connect.qr.step2': 'Point the camera at this code.',
  'connect.qr.step3':
    'Confirm the login in Telegram. This screen continues by itself.',
  'connect.qr.secondScreen':
    'The code has to be on a different screen than the phone that scans it. If this is that phone, open app.t27.ai on a computer, or this bot in Telegram Desktop.',
  'connect.qr.openHere': 'Confirm on this phone',
  'connect.qr.waiting': 'Waiting for the scan…',
  'connect.done.account': 'Connected account: {name}',
  'connect.code.noOtherWay':
    'Telegram offers no other way to deliver a code to this number. Open Telegram on a device where this number is signed in, or go back and check the number.',
  'connect.pass.title': 'Two-factor password',
  'connect.pass.hint':
    'Your account has two-factor protection switched on. The password is not stored.',
  'connect.pass.label': 'Password',
  'connect.pass.go': 'Sign in',
  'connect.pass.going': 'Checking…',
  'connect.done.title': 'Telegram connected',
  'connect.done.body':
    'The assistant sees your dialogs and contacts and can search your correspondence. It sends nothing in your name without your confirmation.',
  'connect.done.off': 'Disconnect',

  // Header
  'nav.features': 'Features',
  'nav.pricing': 'Pricing',
  'nav.docs': 'Docs',
  'nav.getStarted': 'Get Started',

  // Hero
  // CRM console entry, own profile only (components/Profile/CrmCard.tsx)
  'bots.card.title': 'My bots',
  'bots.card.alive': 'answering',
  'bots.card.down': 'not answering',
  'bots.card.queue': 'answering, {n} messages waiting',
  'crm.card.title': 'Clients and plan',
  'crm.card.note':
    'Who wrote and is waiting, who is warm, the content plan and the launch tasks.',
  'crm.card.open': 'Open CRM',
  // The person's own story reels, own profile only (components/Profile/StoryCard.tsx)
  'story.card.title': 'My story reels',
  'story.card.note':
    'My face, my voice, any topic: a reel in one press, when both halves are set.',
  'story.card.open': 'Open story reels',
  'story.card.recent': 'Latest reels',
  'story.watch': 'Watch the reel: {topic}',
  // A plan card one press from its reel (plan-reel.t27, ProfilePlan.tsx)
  'plan.reel.make': 'Reel',
  'plan.reel.making': 'making…',
  'plan.reel.trial':
    'A reel from a card: your face, your voice, the story template. The first one is a trial: {scenes} scene · {price}',
  'plan.reel.full':
    'A reel from a card: your face, your voice, the story template. {scenes} scenes · {price}',
  'plan.reel.tokens': '{n} tokens',
  'plan.reel.noCharge': 'not charged',
  'plan.reel.started': 'Making “{topic}”: 5–10 minutes, it comes to your bot',
  'plan.reel.refused': 'Not started: {why}',
  'plan.course.add': '+ Course t27',
  'plan.course.added': 'Course in the plan: {n} new cards',
  'plan.course.refused': 'Course not added: {why}',
  // The clone's networks, own profile only (components/Profile/CloneNetworksCard.tsx)
  'clone.networks.title': "My clone's networks",
  'clone.networks.note':
    'Where your browser is already signed in, read from its logins. Nobody sees your passwords, not even the agent.',
  'clone.networks.count': '{n} connected',
  'clone.networks.in': 'signed in',
  'clone.networks.out': 'not connected',
  'clone.networks.unknown': 'open to check',
  'clone.networks.off':
    'Your browser is off, so its logins cannot be read. Open it and look again.',
  'clone.networks.ask':
    'To connect the rest, tell the agent: "connect my networks". You type passwords yourself.',
  'clone.networks.open': 'Open the browser',
  // The Meta API connector, owner only (components/Profile/MetaConnectCard.tsx)
  'meta.card.title': 'Threads, Instagram, Facebook, LinkedIn, X by API',
  'meta.card.note':
    "Connect each network once through its own login, and the blog desk posts there by the API, with the post's id as a receipt. The token stays on the server.",
  'meta.card.connect': 'Connect',
  'meta.card.again': 'Reconnect',
  'meta.card.out': 'not connected',
  'meta.card.noApp': 'the app is not set on the server yet',
  'meta.card.days': '{n} days left',
  'meta.card.soon': 'LinkedIn ends in {n} days -- reconnect',
  'meta.card.renews': 'renews itself',
  'meta.card.waiting':
    'Waiting for {name} to confirm -- this line updates by itself',
  // The TRI payout wallet, own profile only (components/Profile/TriWalletCard.tsx)
  'tri.wallet.title': 'TRI wallet',
  'tri.wallet.note':
    "Where your TRI is paid, on every chain you hold: TON, EVM (Ethereum, Base, BNB Chain, Polygon, Arbitrum and the rest), Solana and TRON, each proved by the wallet's own signature. TRI is paid on TON testnet only today; on the other chains it arrives once the bridge is live.",
  'tri.wallet.bind': 'Bind a TON wallet',
  'tri.wallet.rebind': 'Bind another TON wallet',
  'tri.wallet.unbind': 'Unbind',
  'tri.wallet.testnet': 'TON testnet',
  'tri.wallet.err.elsewhere':
    'This wallet is already bound to another account. Unbind it there first.',
  'tri.wallet.err.expired': 'The request expired. Press bind again.',
  'tri.wallet.err.domain':
    'The wallet signed for a different site. Open app.t27.ai and try again.',
  'tri.wallet.err.workchain':
    'Only ordinary (workchain 0) wallets can be bound.',
  'tri.wallet.err.signin': 'Sign in with Telegram to bind a wallet.',
  'tri.wallet.err.busy': 'Too many open requests. Wait a few minutes.',
  'tri.wallet.err.noproof':
    'The wallet connected without signing the proof, so nothing was bound.',
  'tri.wallet.err.generic': 'The wallet could not be bound. Try again.',
  'tri.wallet.err.signature':
    'The signature did not match this address. Sign again in the same wallet.',
  'tri.wallet.err.proposal':
    'There is nothing to confirm any more. Start again.',
  'tri.wallet.chain.evm': 'EVM, every EVM chain',
  'tri.wallet.bind.evm': 'Bind an EVM wallet',
  'tri.wallet.bind.solana': 'Bind a Solana wallet',
  'tri.wallet.bind.tron': 'Bind a TRON wallet',
  'tri.wallet.paid': 'TRI is paid here',
  'tri.wallet.bridge': 'TRI arrives here once the bridge is live',
  'tri.wallet.open.note':
    'Telegram has no {chain} wallet inside it. Open the page in your wallet app, sign there, then come back here and confirm.',
  'tri.wallet.open.copy': 'Copy link',
  'tri.wallet.open.copied': 'Copied',
  'tri.wallet.open.waiting':
    "Waiting for the wallet's signature -- this updates by itself",
  'tri.wallet.proposal': 'A {chain} wallet signed: {address}',
  'tri.wallet.proposal.confirm': 'Yes, this is my wallet',
  'tri.wallet.proposal.note':
    'Not yours? Do not confirm it; the request expires by itself.',
  // The wallet app's own browser (pages/TriBind.tsx)
  'tri.bind.title': 'Bind your {chain} wallet to TRI',
  'tri.bind.note':
    'Signing moves no coins and grants no spending rights. Your wallet shows the exact text before you sign.',
  'tri.bind.sign': 'Connect and sign',
  'tri.bind.done':
    'Signed. Go back to Telegram and press "Yes, this is my wallet".',
  'tri.bind.nowallet':
    "No {chain} wallet in this browser. Open this page in your wallet app's browser.",
  'tri.bind.broken': 'This link is incomplete. Start again from your profile.',
  // Claiming TRI for accepted specs, own profile only (components/Profile/TriClaimCard.tsx)
  'tri.claim.title': 'TRI for accepted specs',
  'tri.claim.status':
    'TON testnet only. V1, signer quorum, NOT trustless: independent attestors check each spec and co-sign the mint; your wallet sends it and pays the gas.',
  'tri.claim.github.why':
    'Link the GitHub account your accepted .t27 specs are credited to.',
  'tri.claim.github.link': 'Link GitHub',
  'tri.claim.github.enter':
    'Open the page below, sign in to GitHub and enter this code:',
  'tri.claim.github.as': 'GitHub: @{login}',
  'tri.claim.github.unlink': 'Unlink',
  'tri.claim.needWallet': 'Bind a TON testnet wallet above to withdraw.',
  'tri.claim.all': 'Withdraw all ({n})',
  'tri.claim.all.note':
    'Each spec carries 0.1 testnet TON to the minter, about {ton} TON in all; the minter returns what the mint does not use. Your wallet asks once per batch.',
  'tri.claim.all.progress': 'Sent {done} of {total}',
  'tri.claim.empty': 'No accepted specs are credited to this account yet.',
  'tri.claim.withdraw': 'Withdraw',
  'tri.claim.working': 'Waiting for the wallet…',
  'tri.claim.sent': 'Sent',
  'tri.claim.sentNote':
    'Sent from your wallet. The minter credits the TRI within a minute; the TON it did not use comes back.',
  'tri.claim.err.github': 'Link GitHub first.',
  'tri.claim.err.wallet': 'Bind a TON testnet wallet first.',
  'tri.claim.err.notyours':
    'This spec is credited to a different GitHub account.',
  'tri.claim.err.minted': 'This spec has already been minted.',
  'tri.claim.err.notmerged':
    'The attestors could not find this spec in a merged pull request.',
  'tri.claim.err.revoked': 'This acceptance was revoked.',
  'tri.claim.err.denied': 'GitHub access was denied, so nothing was linked.',
  'tri.claim.err.expired': 'The code expired. Press Link GitHub again.',
  'tri.claim.err.unavailable':
    'Not enough attestors answered. Try again in a few minutes.',
  'tri.claim.err.generic': 'Something went wrong. Try again.',
  // Skills the agent in this chat carries (components/Chat/AgentSkillsPanel.tsx)
  'chat.agentSkills.on': 'Skills connected: {own} · plus {general} general',
  'chat.agentSkills.none':
    'No rules of yours for it yet: write one below, and it applies from your next message (saved as "{prefix}: ...").',
  // One agent's own dashboard (pages/AgentDashboard.tsx)
  'agents.dash.market': 'All agents',
  'agents.dash.switch': 'Switch agent',
  'agents.dash.clientsTitle': 'With your clients',
  'agents.dash.clientRow': 'Client {id} · turns: {n} — call it in again →',
  'agents.dash.noClients':
    'Not called to a client yet: open a client chat and pick it under «Specialist».',
  'agents.dash.face.make':
    'Draw its avatar from my photo (GPT Image 2.5, 12 tokens)',
  'agents.dash.face.drawing': 'Drawing…',
  'chat.specialist.dashboard': 'Dashboard',
  /*
   * The agent's own repeat buttons (owner, 2026-09-29) and its panel beside
   * the conversation: the configured work back in one press, its clients,
   * the door to the full dashboard.
   */
  'chat.templates.reel': 'Repeat my reel by template',
  'chat.templates.photo': 'Neuro-photo by my template',
  'chat.templates.gift': 'Gift a client again',
  'chat.templates.reply': 'Repeat my reply template',
  'chat.templates.recruiters': 'Recruiters awaiting my reply',
  'chat.templates.demand': 'Repeat the demand analysis',
  'chat.templates.hook': 'Repeat my best hook',
  'chat.templates.claim': 'Check by my checklist',
  'chat.templates.build': 'Repeat the build route',
  'chat.templates.module': 'A module by my template',
  'chat.templates.fix': 'Repeat my fix recipe',
  'chat.agentAside.label': 'Agent panel',
  'chat.agentAside.open': 'Panel',
  'chat.agentAside.clients': 'Clients of this agent',
  'chat.agentAside.noClients': 'No client work through this agent yet',
  'chat.agentAside.dash': 'Full dashboard',
  'agents.dash.status.live': 'live',
  'agents.dash.status.training': 'in training',
  'agents.dash.status.earned': 'hireable by evidence',
  'agents.dash.check': 'Daily check',
  'agents.dash.bench': 'Workbench',
  'agents.dash.bench.tool': 'Runs {tool}',
  'agents.dash.bench.ran': 'the last check ran it ✓',
  'agents.dash.bench.notRan': 'the last check did not run it',
  'agents.dash.bench.repo': 'Workspace: {repo}',
  'agents.dash.passed': 'Passed on a real account · {day}',
  'agents.dash.failed': 'Last check failed · {day} · {codes}',
  'agents.dash.streak':
    'Passing days in a row: {n} of {of} — hiring opens at {of}',
  'agents.dash.tools': 'Tools it used: {tools}',
  'agents.dash.noCheck': 'Not checked yet: the first daily run will show here.',
  'agents.dash.skills': 'Skills and your rules',
  'agents.dash.recent': 'Recent work',
  'agents.dash.noWork': 'Nothing in its thread yet.',
  'agents.dash.promises': 'What it never does',
  'agents.dash.open': 'Open its chat',
  'agents.dash.wait': 'Opens after its checks',
  'agents.dash.clients': 'Use it with a client →',
  'chat.agentSkills.builtin': 'Knows how: {skills}',
  // A specialist called into a client's conversation (ClientHelperPicker)
  'crm.client.helper.label': 'Specialist:',
  'crm.client.helper.none': 'Assistant',
  // Where people come from (components/Crm/TrafficPanel.tsx)
  'crm.traffic.title': 'Where people come from',
  'crm.traffic.per100': ' · {n} starts per 100 visits',
  'crm.traffic.days': '{n} days',
  'crm.traffic.row': 'visits: {visits} · bot starts: {starts}',
  'crm.traffic.total':
    'In all: visits {visits}, bot starts {starts}. Counts only: no person behind a number is known.',
  'crm.traffic.empty':
    'No tagged visits yet. Every link the agents publish carries its channel; the first visit shows here.',
  // Revenue from the owner's clients (components/Crm/RevenuePanel.tsx)
  'crm.revenue.title': 'Revenue',
  'crm.revenue.total': '★ all time',
  'crm.revenue.last30': '★ last 30 days',
  'crm.revenue.paying': 'Paying clients',
  'crm.revenue.ltv': '★ per paying client',
  'crm.revenue.top': 'Top clients',
  'crm.revenue.stars': '{n} ★',
  'crm.revenue.none': 'No purchases from your clients yet.',
  'crm.social.title': 'Social networks',
  'crm.social.connected': 'connected',
  'crm.social.expired': 'token expired: reconnect',
  'crm.social.noApp': 'app keys missing on the server',
  'crm.social.off': 'not connected',
  'crm.social.days': '{n} days left',
  'crm.social.connect': 'Connect networks',
  'crm.social.hint':
    'Your agent posts only to connected networks, and only after you tap Allow.',
  'chat.agentSkills.add.placeholder':
    'A rule for it, e.g. "answer briefly, with numbers"',
  'chat.agentSkills.add.button': 'Add rule',
  'chat.agentSkills.add.saved': 'Connected: {name}',
  'chat.agentSkills.add.failed': 'Not saved: {reason}',

  'hero.badge': 'AGI game',
  'hero.title': 'An AGI game built by digital twins of real people',
  'hero.subtitle':
    'The twin is you: your face, your voice, the way you put things. It makes pictures, video and speech, answers for you, and stays you when you are not around. The game is played in the open — you can see what is being done, what is verified and how it was measured.',
  'cta.try': 'Try Free',
  'cta.demo': 'Watch Demo',
  'cta.createReel': 'Create your first reel',
  'hero.stat.creators': 'Creators',
  'hero.stat.reels': 'Reels created',
  'hero.stat.minUnit': 'min',
  'hero.stat.avgTime': 'Avg. creation time',
  'hero.stat.views': 'Total views',
  'hero.video.createdWith': 'Created with Trinity S³AI',
  'hero.trust.label': 'Share on your favorite platforms',

  // Feed Preview
  'feedPreview.badge': 'Community',
  'feedPreview.title': 'Explore the creator feed',
  'feedPreview.subtitle':
    'Watch, like, and get inspired by the best reels from our community',
  'feedPreview.cta': 'View Feed',

  // Features
  'features.badge': 'Platform',
  'features.title': 'Everything for creating reels',
  'features.subtitle': 'From idea to viral video in a few clicks',
  'features.reels.title': 'AI Reels Creator',
  'features.reels.desc':
    'Describe an idea — get a script, video, and voiceover in 2 minutes',
  'features.feed.title': 'Creator Feed',
  'features.feed.desc':
    'Watch, like, and get inspired by the best community reels',
  'features.avatars.title': 'Talking Avatars',
  'features.avatars.desc':
    'Create your digital twin that speaks with your voice',
  'features.analytics.title': 'Analytics',
  'features.analytics.desc': 'Track reach, engagement, and audience growth',

  // Creator Showcase
  'creatorShowcase.badge': 'Creators',
  'creatorShowcase.title': 'Join top creators',
  'creatorShowcase.subtitle':
    'Thousands of creators are already making money with Trinity S³AI',
  'creatorShowcase.followers': 'Followers',
  'creatorShowcase.reels': 'Reels',
  'creatorShowcase.quote1':
    'Trinity S³AI changed my content game. I create 5 reels a day now!',
  'creatorShowcase.quote2':
    'The AI avatars are mind-blowing. My audience loves them.',
  'creatorShowcase.quote3':
    'Finally a tool that makes professional video accessible to everyone.',

  // Testimonials
  'testimonials.badge': 'Reviews',
  'testimonials.title': 'What our users say',
  'testimonials.subtitle': 'Real reviews from real creators',
  'testimonials.role1': 'Content Creator',
  'testimonials.role2': 'Marketing Manager',
  'testimonials.role3': 'Blogger',
  'testimonials.role4': 'SMM Specialist',
  'testimonials.quote1':
    'I used to spend hours editing. Now I create a reel in 2 minutes. This is a game changer!',
  'testimonials.quote2':
    "Our team's productivity tripled. Trinity S³AI saves us tons of time and budget.",
  'testimonials.quote3':
    "The AI avatars look so realistic! My subscribers can't tell the difference.",
  'testimonials.quote4':
    'Simple interface, powerful result. Recommend to anyone who creates content.',

  // Integrations
  'integrations.title': 'Powered by Leading AI',
  'integrations.subtitle':
    'Integrate with the best AI services in one platform',

  // How it Works
  'howItWorks.badge': 'Simple',
  'howItWorks.title': 'How It Works',
  'howItWorks.subtitle': 'From idea to ready reel in 3 easy steps',
  'howItWorks.step1.title': 'Describe your idea',
  'howItWorks.step1.desc':
    'Tell us what you want to create. AI will write the script.',
  'howItWorks.step2.title': 'Choose the style',
  'howItWorks.step2.desc':
    'Select avatar, voice, music, and visual style for your reel.',
  'howItWorks.step3.title': 'Publish',
  'howItWorks.step3.desc':
    'Share to Instagram, TikTok, YouTube, or the Trinity S³AI feed.',

  // Pricing
  'pricing.badge': 'Pricing',
  'pricing.title': 'Pay for what you make',
  'pricing.subtitle':
    'No plans and no subscription: you top up a balance in tokens and spend it',
  'pricing.pro.popular': 'Popular',
  'pricing.pack.name': '{n} tokens',
  'pricing.pack.period': 'Telegram Stars',
  'pricing.pack.cta': 'Top up',
  'pricing.tokens.feature1': 'Pictures, voice-over, video, reel assembly',
  'pricing.tokens.feature2': 'One balance for everything, no seats',
  'pricing.tokens.feature3':
    'The price of each action is shown before you press',
  'pricing.tokens.feature4':
    'Unspent tokens burn 30 days after they arrive; we remind you 7, 3 and 1 day before',
  'pricing.tokens.note':
    'First tokens on sign-up, no card. An invoice for any amount is written by the agent in the bot.',

  // Errors
  'errors.title': 'Something went wrong',
  'errors.subtitle': 'An unexpected error occurred',
  'errors.tryAgain': 'Try Again',
  'errors.reload': 'Reload Page',
  'errors.clearAndReload': 'Clear Data & Reload',
  'errors.showDetails': 'Show Error Details',
  'errors.support': 'If the problem persists, contact support',
  'error.panel_crashed': 'Panel Error',
  'error.panel_desc': 'This panel encountered an error. Try reloading.',
  'error.retry': 'Retry',

  // Accessibility
  'a11y.skipToContent': 'Skip to main content',

  // Newsletter
  'newsletter.title': 'Stay Updated',
  'newsletter.subtitle':
    'Get the latest AI video creation tips and product updates',
  'newsletter.placeholder': 'Enter your email',
  'newsletter.subscribe': 'Subscribe',
  'newsletter.success': 'Thanks for subscribing!',
  'newsletter.error': 'Subscription failed. Please try again.',
  'newsletter.invalidEmail': 'Please enter a valid email address',

  // Footer
  'footer.tagline': 'Social network for creating reels with AI',
  'footer.product': 'Product',
  'footer.features': 'Features',
  'footer.pricing': 'Pricing',
  'footer.feed': 'Feed',
  'footer.company': 'Company',
  'footer.about': 'About',
  'footer.blog': 'Blog',
  'footer.careers': 'Careers',
  'footer.support': 'Support',
  'footer.docs': 'Documentation',
  'footer.help': 'Help Center',
  'footer.contact': 'Contact',
  'footer.legal': 'Legal',
  'footer.privacy': 'Privacy Policy',
  'footer.terms': 'Terms of Service',
  'footer.rights': 'All rights reserved.',

  // Editor Header
  'editor.export': 'Export',
  'editor.exporting': 'Rendering...',
  'editor.settings': 'Settings',
  'editor.save': 'Save Project',
  'editor.saveTemplate': 'Save as Template',
  'editor.load': 'Load Project',
  'editor.reset': 'Reset to Defaults',
  'editor.undo': 'Undo',
  'editor.redo': 'Redo',
  'editor.projectName': 'Project Name',
  'editor.history': 'History',
  'editor.fileOps': 'File Operations',

  // Settings Modal
  'settings.title': 'Settings',
  'settings.export': 'Export',
  'settings.codec': 'Codec',
  'settings.quality': 'Quality',
  'settings.shortcuts': 'Keyboard Shortcuts',
  'settings.project': 'Project',
  'settings.name': 'Name',
  'settings.resolution': 'Resolution',
  'settings.fps': 'FPS',
  'settings.duration': 'Duration',
  'settings.connections': 'Social Connections',
  'settings.notConnected': 'Not connected',
  'settings.connect': 'Connect',
  'settings.disconnect': 'Disconnect',

  // Dialogs
  'dialog.reset.title': 'Reset to Defaults?',
  'dialog.reset.text':
    'All changes will be lost. Timeline, assets, and settings will be restored to their original state.',
  'dialog.reset.warning': 'This action cannot be undone.',
  'dialog.cancel': 'Cancel',
  'dialog.reset': 'Reset',
  'dialog.exportAnyway': 'Export Anyway',

  // Blob Warning
  'blob.title': 'Local Files Detected',
  'blob.text':
    'The following files are stored locally and will be skipped during export:',
  'blob.hint':
    'To include these files, delete and re-upload them. They will be stored in the cloud.',
  'blob.criticalTitle': 'Cannot Export',
  'blob.criticalText':
    'The following required files are stored locally and cannot be accessed by the render server:',
  'blob.criticalHint':
    'Upload your lipsync video to the cloud first. Go to Assets panel, delete the local file and re-upload it.',
  'dialog.ok': 'OK',

  // Login Modal
  //
  // ONE SENTENCE PER DOOR. This modal is opened from seven places, and it used
  // to greet all of them with "Login to Export" over a promise of three free
  // video renders. That is true at the export button and at none of the other
  // six: somebody who pressed "Sign in" on their clients board was told to log
  // in to export a video. The door now says which door it is (LoginReason in
  // atoms/user.ts) and the words follow. `login.title` is the general case and
  // must stay true everywhere, so it promises nothing in particular; it is
  // also, word for word, the site's own sign-in card (ClientsConsole.tsx).
  //
  // `login.rendersBody` belongs to the EXPORT door alone. It used to be shared
  // with generate on the stated premise that both spend the same quota, and
  // that premise is false: the free renders are reserved server-side by
  // POST /render and POST /render/template only, while the generate door also
  // covers image, audio and lipsync, none of which touch either route. Three
  // of its four handlers are not about video at all — so the generate door
  // gets a line that is true for all four (GeneratePanel.tsx,
  // checkBalanceAndProceed).
  //
  // `login.followBody` says only what signing in does. It used to add "your
  // follows stay on your account", which no server keeps: there is no
  // POST/DELETE /api/users/:username/follow anywhere in this repo, and the
  // profile routes return followers_count: 0 / is_following: false
  // unconditionally (render/render-server.ts).
  'login.title': 'Sign in with Telegram',
  'login.exportTitle': 'Sign in to export',
  'login.generateTitle': 'Sign in to generate',
  'login.rendersBody':
    'Sign in with Telegram — your first three video renders are free.',
  'login.generateBody':
    'Sign in with Telegram — generation runs on your own account and balance.',
  'login.followTitle': 'Sign in to follow',
  'login.followBody': 'Following creators needs an account. Telegram is one.',
  'login.boardTitle': 'Sign in to your board',
  'login.boardBody':
    'Sign in with Telegram and the board opens under your name: your clients and your tasks.',
  // The agent chat's door: /api/agent/chat answers 401 to a browser with no
  // session, and the chat itself is free (render/src/agent/pricing.ts).
  'login.chatTitle': 'Sign in to talk to the agent',
  'login.chatBody':
    'The agent answers people it knows. Sign in with Telegram — chatting is free.',
  'login.tgSignedTitle': 'You are already signed in',
  'login.tgSignedBody':
    'Telegram already identified you — no separate login exists inside the Mini App.',
  'login.tgContinue': 'Continue',
  'templates.canons': 'Server templates',
  'templates.noneOnServer': 'The server has no renderable templates yet.',
  'common.close': 'Close',
  'common.loading': 'Loading...',
  'login.tgUnsignedTitle': 'Open the app from the menu button',
  'login.tgUnsignedBody':
    "This launch carries no signed data, so the server cannot verify who you are. Open the app from the bot's menu button or an inline button, and everything will work.",
  'login.subtitle': 'One sign-in for the studio, your clients and the board.',
  // The game's TRI frame, a screen that needs a person (EmbedGuestGate.tsx).
  'embed.guest.title': 'This screen works in the app',
  'embed.guest.body':
    'Here in the game you are a guest, and this screen needs your account. Open it on app.t27.ai and sign in with Telegram there.',
  'embed.guest.open': 'Open in the app',
  // The same panel inside the board on app.t27.ai/queen: here the sign-in
  // happens in this tab and comes back to this screen.
  'embed.guest.bodyBoard':
    'This screen needs your account. Sign in with Telegram and you will come straight back here.',
  'embed.guest.signIn': 'Sign in with Telegram',
  'login.button': 'Login',
  'login.openFeed': 'Open the feed',
  'login.noNameTitle': 'A profile opens by its @name',
  'login.noNameBody':
    'We know who you are, but your Telegram account has no @username, and a profile page lives at it. Set one in Telegram: Settings, Username. Then come back here.',
  'login.buttonFull': 'Sign in with Telegram',
  'login.opensInTelegram':
    'Opening @{bot} in Telegram: press Start, then the button',

  // Quota
  'quota.unlimited': 'Unlimited',
  'quota.left': 'left',
  'quota.free': 'free',

  // Properties Panel
  'props.properties': 'Properties',
  'props.batchEdit': 'Batch Edit',
  'props.items': 'items',
  'props.adjustDuration': 'Adjust Duration',
  'props.makeSameDuration': 'Make Same Duration',
  'props.setsAllToShortest': 'Sets all to shortest',
  'props.selectionInfo': 'Selection Info',
  'props.content': 'Content',
  'props.style': 'Style',
  'props.fontSize': 'Font Size',
  'props.color': 'Color',
  'props.weight': 'Weight',
  'props.align': 'Align',
  'props.left': 'Left',
  'props.center': 'Center',
  'props.right': 'Right',
  'props.position': 'Position',
  'props.rotation': 'Rotation',
  'props.opacity': 'Opacity',
  'props.timing': 'Timing',
  'props.start': 'Start',
  'props.duration': 'Duration',
  'props.media': 'Media',
  'props.lipsyncVideo': 'Lipsync Video',
  'props.coverImage': 'Cover Image',
  'props.backgroundMusic': 'Background Music',
  'props.effects': 'Effects',
  'props.musicVolume': 'Music Volume',
  'props.coverDuration': 'Cover Duration',
  'props.vignette': 'Vignette',
  'props.colorCorrection': 'Color Correction',
  'props.avatarCircle': 'Avatar Circle',
  'props.size': 'Size',
  'props.bottom': 'Bottom',
  'props.backgrounds': 'Backgrounds',
  'props.videos': 'videos',
  'props.dragVideosHint': 'Drag videos to Video track to change backgrounds',
  'props.enterText': 'Enter text...',

  // Duration adjustment buttons
  'props.minus1s': '-1 second',
  'props.minus05s': '-0.5 second',
  'props.plus05s': '+0.5 second',
  'props.plus1s': '+1 second',
  'props.pathPlaceholder': '/path/to/file',

  // Section headers
  'section.text': 'Text',
  'section.style': 'Style',
  'section.position': 'Position',
  'section.timing': 'Timing',
  'section.layout': 'Layout',
  'section.media': 'Media',
  'section.effects': 'Effects',
  'section.avatar': 'Avatar Circle',
  'section.backgrounds': 'Backgrounds',
  'section.audio': 'Audio',

  // Properties - Volume
  'props.volume': 'Volume',

  // Font weights
  'font.light': 'Light',
  'font.regular': 'Regular',
  'font.medium': 'Medium',
  'font.semibold': 'SemiBold',
  'font.bold': 'Bold',
  'font.extrabold': 'ExtraBold',

  // TrackItem
  'track.clickToAdjustVolume': 'Click to adjust volume',

  // Auth
  'auth.logout': 'Logout',
  'auth.logoutAll': 'Sign out on all devices, including this one',
  'auth.logoutAllShort': 'Sign out everywhere',

  // Captions preview
  'captions.previewText': 'Hello',

  // Layers Panel
  'layers.addText': 'Add Text',
  'layers.hideTrack': 'Hide track',
  'layers.showTrack': 'Show track',
  'layers.lockTrack': 'Lock track',
  'layers.unlockTrack': 'Unlock track',
  'layers.selected': 'selected',
  'layers.delete': 'Delete',

  // Captions Panel
  'captions.title': 'Captions',
  'captions.style': 'Style',
  'captions.hide': 'Hide captions',
  'captions.show': 'Show captions',
  'captions.addAt': 'Add at',
  'captions.add': 'Add',
  'captions.uploadHint': 'Upload .srt or .vtt file',
  'captions.import': 'Import',
  'captions.transcribeHint': 'Auto-transcribe Russian audio using Whisper',
  'captions.transcribing': 'Transcribing...',
  'captions.transcribe': 'Transcribe RU',
  'captions.empty': 'No captions yet',
  'captions.emptyHint': 'Add manually or import .srt/.vtt file',
  'captions.text': 'Text',
  'captions.fontSize': 'Font Size',
  'captions.fontWeight': 'Font Weight',
  'captions.font': 'Font',
  'captions.cyrillic': 'Cyrillic',
  'captions.searchFonts': 'Search fonts...',
  'captions.popular': 'Popular',
  'captions.allFonts': 'All Fonts',
  'captions.noFonts': 'No fonts found',
  'captions.colors': 'Colors',
  'captions.textColor': 'Text Color',
  'captions.highlight': 'Highlight',
  'captions.background': 'Background',
  'captions.position': 'Position',
  'captions.bottomPercent': 'Bottom %',
  'captions.maxWidth': 'Max Width %',
  'captions.effects': 'Effects',
  'captions.textShadow': 'Text Shadow',
  'captions.animation': 'Animation',
  'captions.current': 'Current',
  'captions.noVideoLoaded':
    'No video loaded. Please add a lip-sync video first.',
  'captions.noVideo': 'No video loaded. Please add a lip-sync video first.',
  'captions.transcriptionFailed': 'Transcription failed:',
  'captions.parseError':
    'Could not parse captions from file. Please check the format.',

  // Assets Panel
  'assets.dropOrClick': 'Drop files or click to upload',
  'assets.uploadsToCloud': 'Uploads to S3 cloud',
  'assets.uploading': 'Uploading...',
  'assets.done': 'Done',
  'assets.error': 'Error',
  'assets.videos': 'Videos',
  'assets.images': 'Images',
  'assets.audio': 'Audio',
  'assets.localWarning':
    'Local file - will be skipped during export!\nRe-upload to fix.',
  'assets.doubleClickHint': 'Double-click or drag to timeline',
  'assets.localNoExport': "Local file - won't export",
  'assets.noVideos': 'No videos yet',
  'assets.noImages': 'No images yet',
  'assets.noAudio': 'No audio files yet',
  'assets.noVoice': 'Voice files will appear here from AI generation',
  'assets.noMusic': 'No music files yet. Upload or generate music.',
  'assets.upload': 'Upload files',
  'assets.search': 'Search assets',
  'assets.searchPlaceholder': 'Search...',
  'assets.empty': 'Nothing here yet',

  // Chat Panel
  'chat.offlineMessage':
    "I'm currently offline. The AI server will connect automatically when available. In the meantime, you can explore the template properties in the left panel.",
  'chat.applied': 'Applied:',
  'chat.failedToApply': 'Failed to apply action:',
  'chat.unknownError': 'Unknown error',
  'chat.agent': 'Trinity S³AI Agent',
  'chat.connected': 'Connected',
  'chat.offline': 'Offline',
  'chat.clearChat': 'Clear chat',
  'chat.chat': 'Chat',
  'chat.logs': 'Logs',
  'chat.capturedLogs': 'captured logs',
  'chat.templateProps': 'template properties',
  'chat.errors': 'errors',
  'chat.placeholder': 'Describe what you want to create...',
  'chat.messagePlaceholder': 'Message the agent…',
  'chat.attachAny': 'Attach a file: photo, video, voice, PDF, document',
  'chat.send': 'Send',
  // -- Voice mode -------------------------------------------------------------
  'voice.open': 'Talk to the agent by voice',
  'voice.title': 'Voice mode',
  'voice.close': 'Close voice mode',
  'voice.end': 'End',
  'voice.expand': 'Full screen',
  'voice.toChat': 'Back to the chat',
  'voice.mute': 'Mute the microphone',
  'voice.unmute': 'Unmute the microphone',
  'voice.muted': 'Microphone is off',
  'voice.phase.off': 'Off',
  'voice.phase.starting': 'Starting...',
  'voice.phase.listening': 'Listening',
  'voice.phase.hearing': 'Hearing you',
  'voice.phase.thinking': 'Thinking',
  'voice.phase.speaking': 'Speaking. Talk over it or tap Stop',
  'voice.phase.error': 'Voice mode stopped',
  'voice.error.mic':
    'No access to the microphone. Allow it in the browser and tap the logo.',
  'voice.error.mic.denied':
    'The microphone is blocked for this site. Tap the lock icon next to the address, allow the microphone, then tap the logo.',
  'voice.error.mic.none': 'No microphone found. Connect one and tap the logo.',
  'voice.error.mic.busy':
    'The microphone is busy in another app (a call, a recorder). Close it and tap the logo.',
  'voice.error.mic.unsupported':
    'This window cannot use the microphone. Open voice mode in your browser.',
  'voice.mic.inTelegram':
    'Telegram may not pass the microphone to the app. Allow Telegram to use the microphone in the phone settings, or open voice mode in the browser.',
  'voice.openBrowser': 'Open in browser',
  'voice.retry': 'Try again',
  'voice.type.label': 'Type instead — the agent answers aloud',
  'voice.type.placeholder': 'Ask the agent…',
  'voice.type.send': 'Send',
  'voice.stop': 'Stop',
  'voice.options': 'You can choose: {list}.',
  // Said when the agent is silent for a while; variants split by '|'.
  'voice.filler.first': 'Let me see.|Hmm, let me think.|Let me look into that.',
  'voice.filler.still': 'Still working on it.|Still on it.',
  'voice.error.recorder': 'This browser cannot record audio.',
  'voice.error.hear': 'Could not make out the words. Please say it again.',
  'voice.you': 'You',
  'voice.agent': 'Agent',
  'voice.mode': 'Visual',
  'voice.mode.pulse': 'Pulse',
  'voice.mode.spectrum': 'Spectrum',
  'voice.mode.orbit': 'Orbit',
  'voice.mode.hologram': 'Hologram',
  'voice.mode.shatter': 'Shatter',
  'voice.voice': 'Voice',
  'voice.deviceVoice':
    'Our voice server is unreachable, so your device is reading the answer.',
  'voice.orb': 'Tap to interrupt the agent',
  'chat.welcome':
    "Hi! I'm your Trinity S³AI AI assistant. I can help you create and edit video templates. What would you like to build today?",
  'chat.cleared': 'Chat cleared. How can I help?',

  // Templates Panel
  'templates.title': 'Templates',
  'templates.pageSubtitle': 'Your saved templates and presets',
  'templates.saveTitle': 'Save as Template',
  'templates.saveDescription':
    'Save current settings with all assets as a reusable template.',
  'templates.namePlaceholder': 'Template name',
  'templates.save': 'Save Template',
  'templates.delete': 'Delete template',
  'templates.confirmDelete': 'Are you sure you want to delete this template?',

  // Timeline
  'timeline.skipToStart': 'Skip to start',
  'timeline.pause': 'Pause',
  'timeline.play': 'Play',
  'timeline.skipToEnd': 'Skip to end',
  'timeline.slower': 'Slower',
  'timeline.faster': 'Faster',
  'timeline.unmute': 'Unmute audio',
  'timeline.mute': 'Mute audio',
  'timeline.volume': 'Volume',
  'timeline.snapToGrid': 'Snap to grid',
  'timeline.on': 'ON',
  'timeline.off': 'OFF',
  'timeline.zoomOut': 'Zoom out',
  'timeline.zoomIn': 'Zoom in',
  'timeline.fitToView': 'Fit to view',
  'timeline.title': 'Timeline',
  'timeline.controls': 'Transport Controls',
  'timeline.speed': 'Playback Speed',
  'timeline.zoom': 'Timeline Zoom',
  'timeline.currentTime': 'Current Time',
  'timeline.in': 'In',
  'timeline.out': 'Out',
  'timeline.assetNotCompatible': 'Asset type not compatible with track',
  'timeline.solo': 'Solo this track',
  'timeline.unsolo': 'Unsolo this track',
  'timeline.reorderTrack': 'Drag to reorder',

  // Volume Popup
  'volume.musicVolume': 'Music Volume',
  'volume.avatarVolume': 'Avatar Volume',
  'volume.videoVolume': 'Video Volume',
  'volume.mute': 'Mute',
  'volume.clickToAdjust': 'Click to adjust volume',

  // Canvas
  'canvas.fullscreenNotSupported': 'Fullscreen not supported or blocked',
  'canvas.exitFullscreen': 'Exit fullscreen',
  'canvas.fullscreen': 'Fullscreen',
  'canvas.transcribingAudio': 'Transcribing audio...',
  'canvas.loadingCaptions': 'Loading captions...',
  'canvas.dropToAdd': 'Drop to add',

  // Paywall
  'paywall.junior': 'JUNIOR',
  'paywall.middle': 'MIDDLE',
  'paywall.senior': 'SENIOR',
  'paywall.rendersMonth': 'renders/month',
  'paywall.hdQuality': 'HD quality',
  'paywall.4kQuality': '4K quality',
  'paywall.emailSupport': 'Email support',
  'paywall.prioritySupport': 'Priority support',
  'paywall.premiumSupport': 'Premium support',
  'paywall.customFonts': 'Custom fonts',
  'paywall.apiAccess': 'API access',
  'paywall.unlimitedRenders': 'Unlimited renders',
  'paywall.card': 'Card',
  'paywall.stars': 'Stars',
  'paywall.ton': 'TON',
  'paywall.freeUsedUp': 'Free Renders Used Up!',
  'paywall.subscribeMessage':
    "You've used all your free renders. Subscribe to continue creating amazing videos.",
  'paywall.mostPopular': 'Most Popular',
  'paywall.perMonth': '/month',
  'paywall.perPeriod': '/30 days',
  'paywall.club': 'CLUB',
  'paywall.clubDays': '30 days of the club',
  'paywall.clubCashback': '30% of every charge comes back as tokens',
  'paywall.clubAllAgents': 'All agents and your own browser',
  'paywall.securePayments':
    'All payments are secure and processed via Telegram',

  // Auth
  'auth.login': 'Login',
  'auth.signInTelegram': 'Sign in with Telegram',

  // Context Menu
  'menu.copy': 'Copy',
  'menu.paste': 'Paste',
  'menu.duplicate': 'Duplicate',
  'menu.color': 'Color',
  'menu.delete': 'Delete',
  'menu.noColor': 'No color',
  'color.red': 'Red',
  'color.orange': 'Orange',
  'color.yellow': 'Yellow',
  'color.green': 'Green',
  'color.blue': 'Blue',
  'color.purple': 'Purple',
  'color.pink': 'Pink',

  // Header Alerts
  'editor.invalidFormat': 'Invalid project file format',
  'editor.importSuccess': 'Project imported successfully!',
  'editor.importFailed': 'Failed to import project. Invalid JSON format.',
  'editor.exportFailed': 'Export failed',
  'editor.connectionLost': 'Lost connection to render server',
  'editor.unknownError': 'Unknown error',

  // Tab Tooltips
  'tabs.feed': 'Feed',
  'tabs.blog': 'Blog',
  'tabs.agents': 'Agents',
  'tabs.search': 'Search',
  'tabs.profile': 'Profile',
  'tabs.script': 'Script',
  'tabs.templates': 'Templates',
  'tabs.assets': 'Assets',
  'tabs.player': 'Player',
  'tabs.editor': 'Editor',
  'tabs.ai': 'AI',
  'tabs.avatar': 'Lipsync',
  'tabs.layers': 'Layers',
  'tabs.properties': 'Properties',
  'tabs.captions': 'Captions',

  // Feed
  'feed.title': 'Community Feed',
  'feed.recent': 'Recent',
  'feed.popular': 'Popular',
  'feed.refresh': 'Refresh',
  'feed.loading': 'Loading...',
  'feed.empty': 'No templates yet',
  'feed.remixInfo': 'Remix info',
  'feed.basedOn': 'Based on a template by',
  'feed.unknownCreator': 'Unknown author',
  'feed.loadMore': 'Load More',
  'feed.retry': 'Retry',
  'feed.useTemplate': 'Use Template',
  'feed.using': 'Loading...',
  'feed.like': 'Like',
  'feed.star': 'Send a Star to the author',
  'feed.today': 'Today',
  'feed.yesterday': 'Yesterday',
  'feed.remixing': 'Remixing template...',
  'feed.remixHint': 'Record your own voice & cameo to make it yours!',
  'feed.for_you': 'For You',
  'feed.following': 'Following',
  'feed.justNow': 'Just now',
  // Короткие единицы возраста карточки: «36m», «3h», «1d». Были зашиты в
  // FeedCard латиницей рядом с уже переведённым feed.justNow — то есть
  // перевод начали и бросили на середине функции.
  'feed.ageMin': 'm',
  'feed.ageHour': 'h',
  'feed.ageDay': 'd',
  'feed.ageWeek': 'w',
  'feed.ageMonth': 'mo',
  'feed.remix': 'Remix',
  'feed.remixBasedOn': 'Based on another template',
  // Заголовок вкладки, когда бренд партнёра не задан. Канон имени —
  // «Trinity S³AI» с надстрочной тройкой, как в шапке и в рилсах.
  'app.title': 'TRINITY S³AI — AGI game — play, direct, earn',
  'feed.videoError': 'Video failed to load',
  'feed.deleteConfirm': 'Delete this video?',

  // Publish Modal
  'publish.title': 'Share to Feed',
  'publish.subtitle': 'Publish your creation to the community feed',
  'publish.name': 'Name',
  'publish.namePlaceholder': 'Enter a name for your video',
  'publish.nameRequired': 'Please enter a name',
  'publish.description': 'Description',
  'publish.descPlaceholder': 'Tell others about your creation...',
  'publish.share': 'Share to Feed',
  'publish.publishing': 'Publishing...',
  'publish.success': 'Published!',
  'publish.successDesc': 'Your creation is now live in the community feed',
  'publish.failed': 'Failed to publish. Please try again.',
  'publish.noVideo': 'No video to publish',
  'publish.remixOf': 'Remix of',
  'publish.postToTelegram': 'Also post to Telegram',
  'publish.postToInstagram': 'Also post to Instagram',
  'publish.connectInstagram': 'Connect Instagram',
  'publish.instagramUnavailable':
    'Instagram posting is not set up on this server yet',
  'publish.captionPreview': 'Post preview',

  // Instagram callback
  'instagram.connecting': 'Connecting Instagram...',
  'instagram.success': 'Instagram connected successfully!',
  'instagram.successMessage': 'You can now publish videos to Instagram.',
  'instagram.done': 'Done!',
  'instagram.openingShare': 'Opening share dialog...',
  'instagram.failed': 'Connection Failed',
  'instagram.missingCode': 'Missing authorization code',
  'instagram.networkError': 'Network error. Please try again.',
  'instagram.backToEditor': 'Back to Editor',
  'publish.generateAI': 'AI Caption',
  'publish.captionPlaceholder': 'Write your caption...',
  'publish.resetCaption': 'Reset to default',

  // Notifications
  'notifications.title': 'Notifications',
  'notifications.all': 'All',
  'notifications.unread': 'Unread',
  'notifications.empty': 'No notifications yet',
  'notifications.mark_read': 'Mark as read',
  'notifications.mark_all_read': 'Mark all as read',
  'notifications.clear_all': 'Clear all notifications',
  'notifications.liked_video': 'liked your video',
  'notifications.commented': 'commented on your video',
  'notifications.followed': 'started following you',
  'notifications.mentioned': 'mentioned you',
  'notifications.video_ready': 'Your video is ready',

  // Stories
  'stories.your_story': 'Your story',
  'stories.add': 'Add story',

  // Messages
  'messages.title': 'Messages',
  'messages.search': 'Search messages...',
  'messages.empty': 'No messages yet',
  'messages.placeholder': 'Message...',

  // Analytics
  'analytics.title': 'Analytics',
  'analytics.overview': 'Overview',
  'analytics.content': 'Content',
  'analytics.audience': 'Audience',
  'analytics.last7days': 'Last 7 days',
  'analytics.last30days': 'Last 30 days',
  'analytics.last90days': 'Last 90 days',
  'analytics.allTime': 'All time',
  'analytics.views': 'Views',
  'analytics.likes': 'Likes',
  'analytics.comments': 'Comments',
  'analytics.followers': 'Followers',
  'analytics.videos': 'videos',
  'analytics.avgWatch': 'avg watch',
  'analytics.shares': 'shares',
  'analytics.viewsOverTime': 'Views over time',
  'analytics.topVideos': 'Top Videos',
  'analytics.ageDistribution': 'Age Distribution',
  'analytics.topCountries': 'Top Countries',

  // Sound
  'sound.original': 'Original Sound',
  'sound.use': 'Use',
  'sound.useThis': 'Use this sound',
  'sound.save': 'Save',
  'sound.saved': 'Saved',
  'sound.videos': 'videos',
  'sound.originalSound': 'Original sound',

  // Remix Badge
  'remix.badge': 'Remix',
  'remix.of': 'Remix of',
  'remix.by': 'by',
  'remix.original': 'Original by',

  // Player
  'player.pause': 'Pause',
  'player.play': 'Play',

  // Player Panel Settings
  'player.music': 'Music',
  'player.musicVolume': 'Volume',
  'player.effects': 'Effects',
  'player.vignette': 'Vignette',
  'player.colorCorrection': 'Color',
  'player.avatar': 'Avatar',
  'player.autoDetect': 'Face Detection',
  'player.detect': 'Detect',
  'player.detecting': 'Detecting...',
  'player.circle': 'Circle',
  'player.borderRadius': 'Radius',
  'player.avatarSize': 'Size',
  'player.positionX': 'Position X',
  'player.positionY': 'Position Y',
  'player.faceScale': 'Face Scale',
  'player.captions': 'Captions',
  'player.showCaptions': 'Show',
  'player.playback': 'Playback',
  'player.playbackSpeed': 'Speed',
  'player.split': 'Split',
  'player.fullscreen': 'Fullscreen',
  'player.reset': 'Reset to defaults',
  'player.animation': 'Animation',
  'player.avatarEffect': 'Avatar Effect',
  'player.none': 'None',

  // Border Effect
  'player.borderEffect': 'Border Effect',
  'player.effectType': 'Effect Type',
  'player.solid': 'Solid',
  'player.neon': 'Neon Glow',
  'player.rainbow': 'Rainbow',
  'player.glass': 'Glass',
  'player.gradient': 'Gradient',
  'player.pulse': 'Pulse',
  'player.glow': 'Soft Glow',
  'player.double': 'Double',
  'player.neonPulse': 'Neon Pulse',
  'player.fire': 'Fire',
  'player.ocean': 'Ocean',
  'player.sunset': 'Sunset',
  'player.electric': 'Electric',
  'player.holographic': 'Holographic',
  'player.borderColor': 'Border Color',
  'player.borderColor2': 'Color 2',
  'player.borderWidth': 'Border Width',
  'player.borderIntensity': 'Intensity',

  // WebSocket
  'ws.syncActive': 'Real-time sync active',
  'ws.connecting': 'Connecting to sync server...',

  // Codec Options
  'codec.h264': 'H.264 (MP4) - Best compatibility',
  'codec.h265': 'H.265 (HEVC) - Smaller size',
  'codec.vp9': 'VP9 (WebM) - Web optimized',
  'codec.prores': 'ProRes - Professional',

  // Quality Options
  'quality.high': 'High (1080p)',
  'quality.medium': 'Medium (720p)',
  'quality.low': 'Low (480p)',

  // Keyboard Shortcuts
  'shortcuts.title': 'Keyboard Shortcuts',
  'shortcuts.playback': 'Playback',
  'shortcuts.editing': 'Editing',
  'shortcuts.selection': 'Selection',
  'shortcuts.navigation': 'Navigation',
  'shortcuts.view': 'View',
  'shortcut.playPause': 'Play / Pause',
  'shortcut.rewind1s': 'Rewind 1 second',
  'shortcut.pause': 'Pause',
  'shortcut.forward1s': 'Forward 1 second',
  'shortcut.prevFrame': 'Previous frame',
  'shortcut.nextFrame': 'Next frame',
  'shortcut.back1Frame': 'Back 1 frame',
  'shortcut.forward1Frame': 'Forward 1 frame',
  'shortcut.back10Frames': 'Back 10 frames',
  'shortcut.forward10Frames': 'Forward 10 frames',
  'shortcut.goToStart': 'Go to start',
  'shortcut.goToEnd': 'Go to end',
  'shortcut.jkl': '-1s / Pause / +1s',
  'shortcut.undo': 'Undo',
  'shortcut.redo': 'Redo',
  'shortcut.selectAll': 'Select All',
  'shortcut.copy': 'Copy',
  'shortcut.paste': 'Paste',
  'shortcut.duplicate': 'Duplicate',
  'shortcut.delete': 'Delete',
  'shortcut.deleteWithGap': 'Delete and close gap',
  'shortcut.splitAtPlayhead': 'Split at playhead',
  'shortcut.clearSelection': 'Clear Selection',
  'shortcut.addToSelection': 'Add to selection',
  'shortcut.selectRange': 'Select range',
  'shortcut.toSelectionStart': 'To selection start',
  'shortcut.toSelectionEnd': 'To selection end',
  'shortcut.setInPoint': 'Set In point',
  'shortcut.setOutPoint': 'Set Out point',
  'shortcut.resetInOut': 'Reset In/Out points',
  'shortcut.toggleMarker': 'Add/remove marker',
  'shortcut.nextMarker': 'To next marker',
  'shortcut.prevMarker': 'To previous marker',
  'shortcut.move1Frame': 'Move 1 Frame',
  'shortcut.move10Frames': 'Move 10 Frames',
  'shortcut.goToStartEnd': 'Go to Start / End',
  'shortcut.zoomInOut': 'Zoom In / Out',
  'shortcut.fitTimeline': 'Fit to window',
  'shortcut.showShortcuts': 'Show shortcuts',

  // Canvas
  'canvas.zoomOut': 'Zoom out',
  'canvas.zoomIn': 'Zoom in',

  // Loading
  'loading.editor': 'Loading Editor...',

  // Layers - additional
  'layers.newText': 'New Text',

  // Generate Panel
  'generate.title': 'Generate',
  'generate.image': 'Image',
  'generate.video': 'Video',
  'generate.audio': 'Voice',
  'generate.lipsync': 'Lipsync',
  'generate.model': 'Model',
  'generate.prompt': 'Prompt',
  'generate.promptPlaceholder': 'Describe what you want to generate...',
  'generate.videoPromptPlaceholder': 'Describe the video scene...',
  'generate.textPlaceholder': 'Enter text to convert to speech...',
  'generate.aspectRatio': 'Aspect Ratio',
  'generate.duration': 'Duration',
  'generate.resolution': 'Resolution',
  'generate.voice': 'Voice',
  'generate.music': 'Music',
  'generate.text': 'Text',
  'generate.speed': 'Speed',
  'generate.audioUrl': 'Audio URL',
  'generate.imageUrl': 'Image URL',
  'generate.generating': 'Generating...',
  'generate.uploading': 'Uploading...',
  'generate.generateImage': 'Generate Image',
  'generate.generateVideo': 'Generate Video',
  'generate.generateAudio': 'Generate Audio',
  'generate.generateLipsync': 'Generate Lipsync',
  'generate.error': 'Generation failed. Please try again.',
  'tabs.generate': 'Generate',
  'generate.audioSource': 'Voice Audio',
  'generate.uploadAudio': 'Upload',
  'generate.recordAudio': 'Record',
  'generate.saveRecording': 'Save',
  'generate.imageSource': 'Avatar Image',
  'generate.uploadImage': 'Upload Photo',
  'generate.myPhotos': 'My photos — one photo, all content',
  'generate.myPhotosEmpty':
    'No saved photos yet: upload one and save it — lipsync will take the face from here',
  'generate.saveToAvatar': 'Save photo to avatar',
  'generate.savedToAvatar': 'Saved',
  'generate.results': 'Results',
  'generate.dragHint': 'Drag to timeline',
  'generate.addToTimeline': 'Add to timeline',
  'generate.remove': 'Remove',

  // Results Gallery
  'results.noImages': 'No images generated yet',
  'results.noVideos': 'No videos generated yet',
  'results.noAudio': 'No audio generated yet',
  'results.noLipsync': 'No lipsync videos generated yet',

  // Comments
  'comments.title': 'Comments',
  'comments.empty': 'No comments yet',
  'comments.be_first': 'Be the first to comment!',
  'comments.placeholder': 'Add a comment...',
  'comments.reply': 'Reply',
  'comments.replying_to': 'Replying to',
  'comments.delete': 'Delete',

  // Panels
  'panels.properties': 'Properties',

  // Profile
  'profile.edit': 'Edit',
  'profile.edit_template': 'Edit',
  'profile.delete_template': 'Delete',
  'profile.preview_template': 'Preview',
  'profile.pause_preview': 'Pause preview',
  'profile.delete_template_confirm': 'Remove this template from your profile?',
  'profile.template_action_failed':
    'Could not update the template. Sign in and try again.',
  'profile.edit_cover': 'Edit Cover',
  'profile.followers': 'Followers',
  'profile.following': 'Following',
  'profile.videos': 'Videos',
  'profile.views': 'Views',
  'profile.likes': 'Likes',
  'profile.templates': 'Templates',
  'profile.rooms': 'Rooms of the profile',
  'profile.room.work': 'Work',
  'profile.room.agent': 'Agent',
  'profile.room.money': 'Money',
  'profile.room.people': 'People',
  'profile.follow': 'Follow',
  'profile.following_btn': 'Following',
  'profile.unfollow': 'Unfollow',
  'profile.no_followers': 'No followers yet',
  'profile.no_followers_desc': 'Share your profile to get followers',
  'profile.no_following': 'Not following anyone',
  'profile.no_following_desc': 'Find creators to follow',
  'profile.no_templates': 'No videos yet',
  'profile.no_templates_desc': 'Create your first AI video to share',
  'profile.create_first_video': 'Create First Video',
  'profile.load_more': 'Load More',
  'profile.templates_failed': 'Could not load the templates',
  'profile.retry': 'Try again',
  'profile.loading': 'Loading profile...',
  'profile.not_found': 'User not found',
  'soul.title': 'My SOUL — the agent writes in my voice',
  'soul.hint':
    'This card is read by the agent before every answer: your posts are written in YOUR voice, not average. Edit here — or just ask the agent in chat («add to my SOUL…»).',
  'soul.save': 'Save',
  'soul.saved': 'Saved',
  'soul.fillTemplate': 'Fill template',
  'soul.skillsTitle': 'Agent skills (9)',
  'soul.skillsHint':
    'Everything the agent can do right now — the same list it uses itself. Skills marked with soul_ edit YOUR SOUL.',
  'soul.skill.whoami': 'who you are in the app',
  'soul.skill.feed_stats': 'feed summary: authors, reels, views, likes',
  'soul.skill.feed_list': 'latest reels (yours or public)',
  'soul.skill.feed_get': 'one reel in full with layers — for remix',
  'soul.skill.templates_list': 'reel templates from the render bundle',
  'soul.skill.my_assets': 'your files: photos, videos, voice',
  'soul.skill.feed_publish': 'publish a reel (text with hashtags required)',
  'soul.skill.soul_get': 'read your SOUL',
  'soul.skill.soul_edit': 'edit your SOUL on request — like a skill',
  'profile.not_found_desc': "This profile doesn't exist or has been deleted",
  'profile.gate.title': 'Connect your Telegram to open the profile',
  'profile.gate.body':
    'The agent writes and reads on your behalf, so it needs your own Telegram signed in by phone. One time; you can disconnect from the Agent tab later.',
  // ── Welcome road on the profile (value -> club -> Telegram -> SOUL) ──────
  'welcome.step': 'Step {n} of {total}',
  'welcome.next': 'Next',
  'welcome.admin.pass': 'Skip this step',
  'welcome.admin.note': 'Only admins see this. The step is not marked as done.',
  'welcome.value.title': 'A digital twin that works your Telegram for you',
  'welcome.value.lead':
    'Not a chatbot in one window. An agent that speaks in your voice, keeps your feed alive and knows what you sell.',
  'welcome.value.dm':
    'Answers in DMs and groups on your behalf, remembers the thread, never forgets a client',
  'welcome.value.reels':
    'Makes reels, images and voice-overs in your style — not stock, yours',
  'welcome.value.plan':
    'Keeps a content plan and publishes on schedule while you work',
  'welcome.value.blog':
    'Writes your blog and reads the analytics so the next post is better than the last',
  'welcome.value.note':
    'We do not promise reach or income figures: the numbers come from your content and your audience. What we promise is the time you get back.',
  'welcome.how.title': 'How it is built',
  'welcome.how.lead':
    'Three parts. Each one is yours and each one can be switched off.',
  'welcome.how.soul':
    'SOUL.md — who you are, what you sell, how you sound, what is forbidden. The twin is built on it.',
  'welcome.how.telegram':
    'Your Telegram, signed in by phone — so the twin writes as you, not as a bot.',
  'welcome.how.tokens':
    'Tokens on a balance — every answer, image, voice-over and reel is paid from it; a text answer costs the least, a video the most.',
  'welcome.how.note':
    'You see every charge in the chat. There are no hidden fees and no tariffs besides the club and token packs.',
  'welcome.club.title': 'Entering the club',
  'welcome.club.lead':
    'One payment in Telegram Stars opens the twin. Part of it comes straight back to you as tokens.',
  'welcome.club.per': 'per {days} days',
  'welcome.club.tokens':
    '{tokens} tokens land on your balance with every charge',
  'welcome.club.share': '(30% of the payment)',
  'welcome.club.badge': 'Club',
  'welcome.club.renew':
    'Renews inside Telegram every 30 days — no cards, no forms',
  'welcome.club.topup':
    'Tokens ran out early? Top up with an ordinary pack in the chat',
  'welcome.club.cancel':
    'Cancel any time: Telegram → Settings → My Stars → subscriptions',
  'welcome.club.loading': 'Asking the server for the price…',
  'welcome.club.retry': 'Ask the price again',
  'welcome.club.signedOut':
    'The app has stopped recognising you — your sign-in has lapsed. Sign in again and your membership comes back with you. Nothing needs to be bought twice.',
  'welcome.club.join': 'Join for {stars} Stars',
  'welcome.club.guestEnded': 'Your invitation to the club ended on {date}.',
  'welcome.club.signIn': 'Sign in to join',
  'welcome.club.signInNote':
    'The price is the same for everyone; to join, the app needs to know who you are. Owners and keepers enter free once signed in.',
  'welcome.club.going': 'Opening the invoice…',
  'welcome.club.pending':
    'Telegram says paid, but the ledger has not shown the charge yet. It is booked automatically within the hour — come back and the road continues.',
  'welcome.club.unsupported':
    'Stars invoices open only inside Telegram. Open this page from the Mini App.',
  'welcome.club.cancelled':
    'The invoice was closed without paying. Nothing was charged.',
  'welcome.club.failed':
    'Telegram could not complete the payment. Nothing was charged; try again.',
  'welcome.connect.title': 'Now sign in with your phone',
  'welcome.connect.body':
    'The twin needs your own Telegram to write as you. One time; you can disconnect later.',
  'welcome.connect.who':
    'Who: only you, the owner of this profile, on this device.',
  'welcome.connect.what':
    'What: a Telegram session in your name — phone, code from Telegram, your cloud password if set.',
  'welcome.connect.why':
    'Why: so the twin can answer your DMs and groups and publish to your channels.',
  'welcome.connect.howlong':
    'How long: until you disconnect. The session is stored encrypted; the code and password are typed only by you and are not kept.',
  'welcome.connect.off':
    'How to switch off: the Agent tab → Disconnect, or Telegram → Devices → end the session.',
  'welcome.connect.warn':
    'Telegram will send you a "new login" notice. That is this connection — not a stranger.',
  'welcome.soul.title': 'Your SOUL.md',
  'welcome.soul.lead': 'The twin is built on these four answers.',
  'welcome.soul.collecting': 'Collecting what your Telegram says about you…',
  'welcome.soul.drafted': 'Filled in from: {from}. Check and correct.',
  'welcome.soul.nothing': 'Your profile says little. Fill in what is missing.',
  'welcome.soul.from.profile': 'your Telegram profile',
  'welcome.soul.from.channel': 'your channel',
  'welcome.soul.from.bot': 'your answers to the bot',
  'welcome.soul.who': 'Who you are',
  'welcome.soul.who.hint': 'One line: what you do and what people know you for',
  'welcome.soul.sell': 'What you sell',
  'welcome.soul.sell.hint':
    'Service, product, partnerships — what your content is for',
  'welcome.soul.voice': 'Your voice',
  'welcome.soul.voice.hint': 'How to sound: "plain, friendly, no jargon"',
  'welcome.soul.forbidden': 'What is forbidden',
  'welcome.soul.forbidden.hint':
    'What the twin must never write: topics, words, promises',
  'welcome.soul.save': 'Save and continue',
  'welcome.soul.saving': 'Saving…',
  'welcome.connect.more': 'What is connected and how to switch it off',
  'welcome.photo.title': 'And one photo of you',
  'welcome.photo.lead':
    'The twin gets your face from it: for reels, covers and the passport.',
  'welcome.photo.how': 'Your face from the front, in daylight, no dark glasses',
  'welcome.photo.own': 'Only your own photo, not somebody else’s',
  'welcome.photo.pick': 'Choose a photo',
  'welcome.photo.again': 'Choose again',
  'welcome.photo.going': 'Uploading…',
  'welcome.photo.failed': 'The photo did not upload. Try again.',
  'road.open': 'The twin is not ready: step {n} of {total}',
  'road.go': 'Continue',
  'road.hide': 'Hide',
  'welcome.done.title': 'The twin is ready',
  'welcome.done.body':
    'Club, Telegram and SOUL are in place. From here the agent works; you steer.',
  'welcome.done.first':
    'Write to the agent in the chat — ask for a first reel, a plan for the week or a reply to a client.',
  'topup.balance': 'Balance',
  'topup.tokens': 'tokens',
  'topup.loading': 'Loading prices…',
  'topup.unavailable': 'The cashier is unavailable right now',
  'topup.best': 'best value',
  'topup.rubles': 'Rubles',
  'topup.crypto': 'Crypto',
  'topup.inTheBot':
    'Rubles and crypto are paid in the bot — the button opens it.',
  'welcome.voice.title': 'Now give it your voice',
  'welcome.voice.lead':
    'Your clone speaks in your own voice. Record one voice message in the bot and it is done -- everything made afterwards can use it.',
  'welcome.voice.how': 'One voice message in the bot, about fifteen seconds',
  'welcome.voice.open': 'Record in the bot',
  'welcome.voice.check': 'I recorded it',
  'welcome.done.soul':
    'The SOUL tab holds the full file; the twin re-reads it on every change.',
  'welcome.done.passport': 'Open my digital passport',
  'welcome.done.go': 'Open my profile',
  'welcome.done.play': 'Into the hive',
  'profile.edit_profile': 'Edit Profile',
  'profile.display_name': 'Display Name',
  'profile.display_name_placeholder': 'Your name',
  'profile.bio': 'Bio',
  'profile.bio_placeholder': 'Tell us about yourself...',
  'profile.social_links': 'Social Links',
  'profile.add_link': 'Add Link',
  'profile.public_profile': 'Public Profile',
  'profile.public_profile_hint': 'When disabled, only you can see your profile',
  'profile.viewProfile': 'View Profile',
  'profile.save_error': 'Failed to save profile. Please try again.',

  // Common
  'common.back': 'Back',
  'common.save': 'Save',
  'common.saving': 'Saving...',
  'common.cancel': 'Cancel',
  'common.delete': 'Delete',
  'common.go_home': 'Go Home',
  'common.undo': 'Undo',

  // Timeline Add Actions
  'timeline.addedTo': 'Added to {track}',
  'timeline.addToStart': 'Add to Start',
  'timeline.addToEnd': 'Add to End',
  'timeline.addAtPlayhead': 'Add at Playhead',
  'timeline.replaceSelected': 'Replace Selected',

  // Assets Batch Mode
  'assets.selectMode': 'Select Mode',
  'assets.addAll': 'Add All',
  'assets.selected': 'selected',
  'assets.clearSelection': 'Clear',

  // Bottom Navigation
  'nav.feed': 'Feed',
  'nav.search': 'Search',
  'nav.create': 'Editor',
  'nav.profile': 'Profile',
  'nav.learn': 'Learn',
  'nav.agent': 'Agent',
  'nav.agents': 'Agents',
  'nav.hive': 'Game',
  'nav.tasks': 'Tasks',
  'cardChat.label': 'Card #{n} -- conversation with the agent',
  'cardChat.untitled': 'Card #{n} (untitled on the board)',
  'cardChat.close': 'Close the card',
  'cardChat.loading': "Reading this card's history…",
  'cardChat.empty':
    'No conversation on this card yet. Ask the agent to carry it on.',
  'cardChat.starter.state': 'Where does this task stand?',
  'cardChat.starter.continue': 'Carry this task on',
  'cardChat.starter.lacks': 'What does the issue still lack?',
  'cardChat.placeholder': 'Write to the agent about this card…',
  'cardChat.send': 'Send',
  'cardChat.stop': 'Stop the agent',
  'cardChat.busy': 'working…',
  'cardChat.thinking': 'Thinking…',
  'cardChat.viaA2A': 'via another agent',
  'cardChat.verdict': 'The Queen sets the column from her registry',
  'cardChat.status.label': 'The work on this task',
  'cardChat.move.dropped': 'Not doing',
  'cardChat.move.backlog': 'Back to backlog',
  'cardChat.move.confirm': 'Tap again: {label}',
  'cardChat.move.sending': 'Asking the Queen…',
  'cardChat.move.failed': 'The Queen did not answer — nothing moved',
  'cardChat.col.backlog': 'Backlog',
  'cardChat.col.blocked': 'Blocked',
  'cardChat.col.running': 'In progress',
  'cardChat.col.review': 'In review',
  'cardChat.col.done': 'Done',
  'cardChat.col.dropped': 'Not doing',
  'cardChat.work.thinking': 'The agent is thinking…',
  'cardChat.work.tool': 'The agent is using {name}…',
  'cardChat.work.toolUnnamed': 'The agent is using a tool…',
  'cardChat.work.writing': 'The agent is writing the answer…',
  'cardChat.status.reading': 'Looking for pull requests…',
  'cardChat.status.none': 'No pull request names this issue yet',
  'cardChat.status.unmeasured':
    'GitHub did not answer: pull requests not checked',
  'cardChat.status.retryAt':
    "GitHub's limit: pull requests not checked, again after {time}",
  'cardChat.status.more': '+{n} on GitHub',
  'cardChat.status.moreAtLeast': 'at least {n} more on GitHub',
  'cardChat.status.moreUnread': 'more history on GitHub',
  'cardChat.pr.open': 'open',
  'cardChat.pr.draft': 'draft',
  'cardChat.pr.merged': 'merged',
  'cardChat.pr.closed': 'closed',
  'cardChat.checks.pass': 'checks passed',
  'cardChat.checks.fail': 'a check failed',
  'cardChat.checks.pending': 'checks running',
  'cardChat.checks.none': 'no checks',
  'cardChat.checks.unknown': 'checks not read',
  'cardChat.tab.label': 'What the card shows',
  'cardChat.tab.chat': 'Chat',
  'cardChat.tab.bee': 'Bee at work',
  'cardChat.bee.label': "The bee's log on this card",
  'cardChat.bee.running': 'The bee is working',
  'cardChat.bee.finished': 'The bee finished: {outcome}',
  'cardChat.bee.finishedBare': 'The bee finished',
  'cardChat.bee.calls': '{n} calls',
  'cardChat.bee.since': 'since {time}',
  'cardChat.bee.reading': "Reading the bee's log…",
  'cardChat.bee.off': "The bee's log is not connected on this server yet",
  'cardChat.bee.unmeasured': 'The Queen did not answer, asking again shortly',
  'cardChat.bee.stale': 'Connection lost: showing the last seen',
  'cardChat.bee.none': 'No bee has taken this card yet',
  'cardChat.bee.empty': 'The bee has started; its first steps are coming',
  'cardChat.bee.thinking': 'thinking…',
  'cardChat.bee.lines': '+{n} lines',
  'cardChat.bee.jump': 'To the latest',
  'hive.loading': 'Opening the hive on t27.ai…',
  'hive.frameTitle': 'The hive — t27.ai/#/queen',
  'hive.openOutside': 'Open in the browser: t27.ai/#/queen ↗',
  'hive.stuck': 'The board did not open here.',
  'hive.insideGame':
    'You are already inside the game: the hive is the page around this frame.',
  // Sign-in inside the game's TRI frame on t27.ai (LoginModal).
  'embed.signInTitle': 'Sign in inside the app',
  'embed.signInBody':
    'Telegram does not let its sign-in load inside another site, and a sign-in made in the app does not carry over into this frame. Open this screen in the app to use it under your name.',
  'embed.openApp': 'Open this screen in the app ↗',
  'nav.editor': 'Editor',
  'nav.generate': 'Generate',
  'nav.templates': 'Templates',

  // Search Page
  'search.placeholder': 'Search users, templates...',
  'search.no_results': 'No results found',
  'search.trending': 'Trending',
  'search.discover': 'Discover Creators',
  'search.discover_hint': 'Search to find creators and templates',

  // Quick Actions (Long Press Menu)
  'quickActions.addToTimeline': 'Add to Timeline',
  'quickActions.addToStart': 'Add to Start',
  'quickActions.preview': 'Preview',
  'quickActions.setAsBackground': 'Set as Background',
  'quickActions.delete': 'Delete',

  // Search
  'search.all': 'All',

  // Canvas Controls
  'canvas.grid': 'Grid',
  'canvas.safeZone': 'Safe Zone',
  'canvas.resetZoom': 'Reset Zoom',

  // Toast Messages
  'toast.addedToTimeline': 'Added to timeline',
  'toast.removedFromTimeline': 'Removed from timeline',
  'toast.copied': 'Copied',
  'toast.assetUploaded': 'Asset uploaded',
  'toast.uploadFailed': 'Upload failed',
  'toast.undo': 'Undo',

  // Collections
  'assets.collections': 'Collections',
  'assets.newCollection': 'New Collection',
  'assets.allAssets': 'All Assets',
  'assets.collectionName': 'Collection name...',
  'assets.noCollections': 'No collections yet',
  'assets.createFirst': 'Create your first collection',
  'assets.addToCollection': 'Add to Collection',
  'actions.rename': 'Rename',
  'actions.delete': 'Delete',
  'actions.clearAll': 'Clear all',

  // Recent & Favorites
  'assets.recent': 'Recent',
  'assets.favorites': 'Favorites',
  'assets.noRecent': 'No recent assets',
  'assets.noFavorites': 'No favorites yet',

  // Time
  'time.justNow': 'Just now',
  'time.minAgo': 'm ago',
  'time.hourAgo': 'h ago',
  'time.dayAgo': 'd ago',

  // Empty States
  'empty.feed.title': 'No videos yet',
  'empty.feed.description': 'Be the first to share something awesome!',
  'empty.feed.action': 'Explore',
  'empty.search.title': 'Search for videos',
  'empty.search.description': 'Find creators, templates, and sounds',
  'empty.search.noResults': 'No results found',
  'empty.search.tryDifferent': 'Try different keywords',
  'empty.messages.title': 'No messages yet',
  'empty.messages.description': 'Start a conversation with someone',
  'empty.messages.action': 'Start Chat',
  'empty.notifications.title': 'No notifications',
  'empty.notifications.description': "You're all caught up!",
  'empty.likes.title': 'No likes yet',
  'empty.likes.description': 'Videos you like will appear here',
  'empty.bookmarks.title': 'No saved videos',
  'empty.bookmarks.description': 'Save videos to watch later',
  'empty.bookmarks.action': 'Explore',
  'empty.followers.title': 'No followers yet',
  'empty.followers.description': 'Share your videos to get followers',
  'empty.following.title': 'Not following anyone',
  'empty.following.description': 'Discover creators to follow',
  'empty.following.action': 'Discover',
  'empty.drafts.title': 'No drafts',
  'empty.drafts.description': 'Your unfinished videos will appear here',
  'empty.drafts.action': 'Create Video',
  'empty.assets.title': 'No assets yet',
  'empty.assets.description': 'Upload images, videos, or audio',
  'empty.assets.action': 'Upload',
  'empty.trending.title': 'Nothing trending',
  'empty.trending.description': 'Check back later for trending content',
  'empty.sounds.title': 'No saved sounds',
  'empty.sounds.description': 'Save sounds to use in your videos',
  'empty.sounds.action': 'Browse Sounds',
  'empty.archive.title': 'Archive is empty',
  'empty.archive.description': 'Archived content will appear here',
  'empty.history.title': 'No watch history',
  'empty.history.description': 'Videos you watch will appear here',

  // Onboarding
  'onboarding.welcome.title': 'Welcome to Trinity S³AI',
  'onboarding.welcome.description':
    'Create amazing AI-powered videos in minutes',
  'onboarding.create.title': 'Create with AI',
  'onboarding.create.description':
    'Generate videos, images, and lipsync avatars',
  'onboarding.discover.title': 'Discover Content',
  'onboarding.discover.description': 'Explore trending videos and creators',
  'onboarding.share.title': 'Share & Grow',
  'onboarding.share.description': 'Share your creations with the world',
  'onboarding.community.title': 'Join Community',
  'onboarding.community.description': 'Connect with other creators',
  'onboarding.back': 'Back',
  'onboarding.next': 'Next',
  'onboarding.getStarted': 'Get Started',
  'onboarding.skip': 'Skip',

  // ===============================
  // Token Page (Investor Pitch)
  // ===============================

  // Header
  'token.nav.home': 'Home',
  'token.nav.editor': 'Editor',

  // Hero
  'token.hero.badge': 'Language for Safe Vibe Coding',
  'token.hero.title':
    'Trinity S³AI — Compile AI Code to Production-Ready Agents',
  'token.hero.tagline':
    'Compiler enforces @spec. Built-in payments. BEAM fault tolerance. Accept All without fear.',
  'token.hero.description':
    '45% of AI code has security vulnerabilities. Trinity S³AI compiles AI-generated code into reliable BEAM agents with mandatory @spec checks and built-in payment layer. 10 lines of Trinity S³AI vs 120 lines of Java.',
  'token.hero.stats.bugs': 'of AI code has vulnerabilities*',
  'token.hero.stats.vibee': 'with @spec enforcement',
  'token.hero.stats.safetyNet': '= compile-time safety',
  'token.hero.karpathy.quote':
    '"It\'s not really coding - I just see things, say things, run things, and copy-paste things, and it mostly works."',
  'token.hero.karpathy.cite':
    "— Andrej Karpathy (coined 'Vibe Coding', February 2025)",
  'token.hero.footnote': '*Veracode 2025 GenAI Code Security Report',
  'token.hero.cta.editor': 'Open Editor',
  'token.hero.cta.docs': 'Read Docs',
  'token.hero.cta.demo': 'Try Demo',

  // Killer Feature Section
  'token.killer.badge': 'KILLER FEATURE',
  'token.killer.title': 'spec.yml → Complete Plugin with 100% Test Coverage',
  'token.killer.subtitle':
    'One YAML file → Production-ready code automatically',
  'token.killer.description':
    'Write behaviors in plain English. Get complete plugins with tests, docs, and type safety. This is what makes Trinity S³AI worth billions.',
  'token.killer.stats.time': '5 minutes',
  'token.killer.stats.time_before': 'vs 40 hours',
  'token.killer.stats.cost': '$0',
  'token.killer.stats.cost_before': 'vs $2,000',
  'token.killer.stats.quality': '100% test coverage',
  'token.killer.stats.quality_before': 'Guaranteed',

  // Killer Feature - How It Works
  'token.killer.how.title': 'How It Works',
  'token.killer.how.step1.title': '1. Write spec.yml',
  'token.killer.how.step1.desc':
    'Describe behaviors in plain English with test cases',
  'token.killer.how.step2.title': '2. Run Generator',
  'token.killer.how.step2.desc': 'vibee generate honeycomb/your_plugin',
  'token.killer.how.step3.title': '3. Get Complete Plugin',
  'token.killer.how.step3.desc':
    'Functions, tests, docs, types - all generated',
  'token.killer.how.step4.title': '4. Implement & Test',
  'token.killer.how.step4.desc': 'Write implementation, tests already pass',

  // Killer Feature - Example
  'token.killer.example.title': 'Real Example: Telegram Bot',
  'token.killer.example.input': '400 lines YAML',
  'token.killer.example.output': '5,000+ lines code',
  'token.killer.example.behaviors': '15 behaviors',
  'token.killer.example.tests': '75 test cases',
  'token.killer.example.functions': '20 functions',
  'token.killer.example.coverage': '100% test coverage',

  // Market Comparison
  'token.comparison.title': 'Better Than Copilot, Cursor, Devin',
  'token.comparison.subtitle': '$10B code generation market',
  'token.comparison.copilot.name': 'GitHub Copilot',
  'token.comparison.copilot.price': '$100/month',
  'token.comparison.copilot.what': 'Code snippets',
  'token.comparison.copilot.tests': 'No',
  'token.comparison.copilot.docs': 'No',
  'token.comparison.cursor.name': 'Cursor AI',
  'token.comparison.cursor.price': '$20/month',
  'token.comparison.cursor.what': 'Code files',
  'token.comparison.cursor.tests': 'No',
  'token.comparison.cursor.docs': 'No',
  'token.comparison.devin.name': 'Devin AI',
  'token.comparison.devin.price': '$500/month',
  'token.comparison.devin.what': 'Full projects',
  'token.comparison.devin.tests': 'Sometimes',
  'token.comparison.devin.docs': 'Sometimes',
  'token.comparison.vibee.name': 'Trinity S³AI',
  'token.comparison.vibee.price': '$50/month',
  'token.comparison.vibee.what': 'Complete plugins',
  'token.comparison.vibee.tests': '100% guaranteed',
  'token.comparison.vibee.docs': 'Full documentation',

  // Savings Calculator
  'token.savings.title': 'Calculate Your Savings',
  'token.savings.subtitle': 'See how much time and money Trinity S³AI saves',
  'token.savings.plugins_per_month': 'Plugins per month',
  'token.savings.time_saved': 'Time saved',
  'token.savings.cost_saved': 'Cost saved',
  'token.savings.hours': 'hours/month',
  'token.savings.dollars': '$/month',
  'token.savings.cta': 'Start Saving Now',

  // spec.yml Example
  'token.spec.title': 'spec.yml Example',
  'token.spec.subtitle': 'See how simple it is',
  'token.spec.input.title': 'Input: spec.yml (400 lines)',
  'token.spec.input.code': `name: telegram_bot
version: 2.0.0
description: Telegram Bot with 45+ features

behaviors:
  - name: user_first_start
    given: New user sends /start command
    when: Create user record and show welcome
    then: User created, language selection shown
    test_cases:
      - name: new_user_no_ref
        input: {user_id: 123, username: "john"}
        expected: {created: true, scene: "welcome", bonus: 0}
      
      - name: new_user_with_ref
        input: {user_id: 123, ref: 456}
        expected: {created: true, referrer: 456, bonus: 100}

functions:
  - name: create_user
    params: {telegram_id: int, username: str?, language: str}
    returns: User

types:
  User:
    id: int
    telegram_id: int
    username: str?
    balance: int`,
  'token.spec.output.title': 'Output: Complete Plugin (5,000+ lines)',
  'token.spec.output.files': 'Generated files:',
  'token.spec.output.file1': 'src/telegram_bot.gleam - Function signatures',
  'token.spec.output.file2': 'test/telegram_bot_test.gleam - 75 unit tests',
  'token.spec.output.file3': 'README.md - Complete documentation',
  'token.spec.output.file4': 'manifest.json - Plugin metadata',
  'token.spec.output.file5': 'types.gleam - Type definitions',

  // Vibe Coding Section
  'token.vibe.title': 'What is Vibe Coding?',
  'token.vibe.definition':
    "Term coined by Andrej Karpathy (OpenAI, Tesla) in February 2025. Developers fully trust AI to write code, clicking 'Accept All' without reading diffs. Fast but risky: 45% of AI code has security vulnerabilities.",
  'token.vibe.stats.vulnerabilities': 'of AI code contains vulnerabilities',
  'token.vibe.stats.yc': 'of YC startups have 95%+ AI code',
  'token.vibe.stats.snippets.value': '1 in 3',
  'token.vibe.stats.snippets.label': 'AI snippets with vulnerabilities',
  'token.vibe.stats.source.veracode': 'Veracode 2025',
  'token.vibe.stats.source.yc': 'Y Combinator 2025',
  'token.vibe.stats.source.academic': 'Academic Research',
  'token.vibe.flow.without': 'Vibe Coding without Trinity S³AI',
  'token.vibe.flow.with': 'Vibe Coding with Trinity S³AI',
  'token.vibe.flow.acceptAll': '✓ Accept All',
  'token.vibe.flow.securityBugs': 'Security bugs',
  'token.vibe.flow.productionIncident': 'Production incident',
  'token.vibe.flow.specCheck': '@spec check',
  'token.vibe.flow.safeDeployment': 'Safe deployment',
  'token.vibe.conclusion.bold': 'Trinity S³AI is built for this reality.',
  'token.vibe.conclusion.text':
    'Rules are embedded in the language grammar, not in prompts.',

  // Origin Story
  'token.origin.title':
    'I understood the vibe coding problem before the term existed',
  'token.origin.ch1.title': 'Vibe coding = full trust in AI',
  'token.origin.ch1.quote':
    "\"I worked with LLM agents long before the term 'vibe coding'. And every time the same problem: AI ignores the rules you give it. I write 'tests first' — it forgets. Again and again.\"",
  'token.origin.ch1.explanation':
    "Prompts don't work. Context is lost. Rules are bypassed. This is the main problem with vibe coding — no enforcement.",
  'token.origin.ch2.title': '@spec = safety net for vibe coding',
  'token.origin.ch2.quote':
    '"When you click Accept All in Cursor or Claude Code, AI code goes to the Trinity S³AI compiler. No @spec — code won\'t compile. It\'s physically impossible to deploy an untested agent."',
  'token.origin.ch2.before': 'Vibe coding without Trinity S³AI',
  'token.origin.ch2.after': 'Vibe coding with Trinity S³AI',
  'token.origin.ch3.title': 'Accept All safely with decorators',
  'token.origin.ch3.quote':
    '"AI rarely adds retry, timeout, circuit breaker. In Trinity S³AI it\'s one line — a decorator. Accept All and get production-ready code."',
  'token.origin.conclusion':
    'Trinity S³AI is the only DSL where vibe coding becomes safe. Rules in grammar, not in prompts.',

  // Problem Section
  'token.problem.title': 'The vibe coding problem — AI code in production',
  'token.problem.security.title': '45% of AI code has vulnerabilities',
  'token.problem.security.text':
    'SQL Injection, XSS, Command Injection — top LLM errors. Veracode 2025: almost half of AI code is unsafe.',
  'token.problem.hangover.title': 'Vibe coding hangover',
  'token.problem.hangover.text':
    'SaaStr incident: AI agent deleted production database. Without checks, AI can do anything.',
  'token.problem.gap.title': 'Comprehension gap',
  'token.problem.gap.text':
    "Developers don't understand the AI code they deploy. When it breaks — they don't know how to fix it.",

  // Fail Section
  'token.fail.title': "Why current frameworks don't work",
  'token.fail.config.title': 'Config files without guarantees',
  'token.fail.config.text':
    "Chaining libraries don't provide formal behavior guarantees: prompt changes — everything breaks.",
  'token.fail.tests.title': 'Tests are optional',
  'token.fail.tests.text':
    'You can deploy an agent without a single check. No enforced TDD/BDD.',
  'token.fail.payments.title': 'Payments are separate',
  'token.fail.payments.text':
    'Payments and security are always "bolted on" separately, no unified transaction model.',

  // Solution Section
  'token.solution.title': 'Vibe code boldly — @spec catches errors',
  'token.solution.p1.bold': 'Trinity S³AI is a DSL for safe vibe coding.',
  'token.solution.p1.text':
    'When AI generates code, it goes to a compiler that requires @spec for every tool/agent.',
  'token.solution.p2.text':
    'You can click Accept All as much as you want — without a Given–When–Then specification,',
  'token.solution.p2.bold': "the code physically won't compile.",
  'token.solution.p3':
    'The output is a production-ready agent on BEAM VM with 99.9999999% uptime. Even vibe-coded.',

  // Code Comparison
  'token.code.title': 'Vibe code faster with Trinity S³AI',
  'token.code.subtitle':
    'Less code = fewer places for AI errors. 10 lines Trinity S³AI vs 120 lines Java.',
  'token.code.note':
    'Trinity S³AI automatically generates boilerplate, error handling, retry logic and types. Developer writes only business logic.',

  // Compilation
  'token.compilation.title': 'What Trinity S³AI compiles to',
  'token.compilation.subtitle':
    'Trinity S³AI DSL → Gleam → BEAM bytecode. See the transformation.',
  'token.compilation.step1': 'Declarative code',
  'token.compilation.step2': 'Type-safe code for BEAM',
  'token.compilation.step3': 'Erlang bytecode',
  'token.compilation.hotReload': 'Hot code reload',
  'token.compilation.supervision': 'Supervision trees',
  'token.compilation.ets': 'ETS caching',
  'token.compilation.distributed': 'Distributed actors',
  'token.compilation.persistent': 'Persistent state',
  'token.compilation.faultIsolation': 'Fault isolation',
  'token.compilation.note':
    '10 lines of Trinity S³AI become ~30 lines of typed Gleam code with retry, cache, timeout and error handling. Output: fault-tolerant BEAM process.',

  // Syntax Comparison
  'token.syntax.title': 'Trinity S³AI Language Syntax Comparison',
  'token.syntax.subtitle':
    'All 25 syntax features with real code examples - Click tabs to explore',
  'token.syntax.tabs.all': 'All (25)',
  'token.syntax.tabs.core': 'Core (5)',
  'token.syntax.tabs.operators': 'Operators (5)',
  'token.syntax.tabs.patterns': 'Patterns (5)',
  'token.syntax.tabs.advanced': 'Advanced (5)',
  'token.syntax.tabs.types': 'Types (5)',

  // Syntax Features Showcase
  'token.syntaxShowcase.badge': '7 Unique Features',
  'token.syntaxShowcase.title.unique': 'Unique Trinity S³AI',
  'token.syntaxShowcase.title.syntax': 'Syntax Features',
  'token.syntaxShowcase.subtitle':
    "Powerful features that exist only in Trinity S³AI - giving you superpowers other languages don't have",

  // All Features List
  'token.allFeatures.title':
    'Complete List: All 25 Trinity S³AI Syntax Features',
  'token.allFeatures.subtitle': 'Every feature that makes Trinity S³AI unique',
  'token.allFeatures.core': 'Core Features (5)',
  'token.allFeatures.operators': 'Operators (5)',
  'token.allFeatures.patterns': 'Patterns (5)',
  'token.allFeatures.advanced': 'Advanced (5)',
  'token.allFeatures.types': 'Types (5)',

  // 25 Syntax Features
  'token.feature.1.title': '1. Pipe Operator',
  'token.feature.2.title': '2. Pattern Matching with Guards',
  'token.feature.3.title': '3. List Comprehensions',
  'token.feature.4.title': '4. Extension Methods (55+)',
  'token.feature.5.title': '5. Try Operator (Error Handling)',
  'token.feature.6.title': '6. Decorators (52 Built-in)',
  'token.feature.7.title': '7. Smart Constructors',
  'token.feature.8.title': '8. SQL DSL',
  'token.feature.9.title': '9. Operator Sections',
  'token.feature.10.title': '10. With Statement',
  'token.feature.11.title': '11. Destructuring',
  'token.feature.12.title': '12. Optional Chaining',
  'token.feature.13.title': '13. Guard Clauses',
  'token.feature.14.title': '14. Context Managers',
  'token.feature.15.title': '15. Sigils',
  'token.feature.16.title': '16. Range Operator',
  'token.feature.17.title': '17. Elvis Operator',
  'token.feature.18.title': '18. Spread Operator',
  'token.feature.19.title': '19. Type Aliases',
  'token.feature.20.title': '20. Opaque Types',
  'token.feature.21.title': '21. Builder Pattern',
  'token.feature.22.title': '22. JSON Derive',
  'token.feature.23.title': '23. Async/Await',
  'token.feature.24.title': '24. Tap Operator (Debug)',
  'token.feature.25.title': '25. Conditional Pipe (Result)',

  // Unique Features
  'token.uniqueFeature.badge': 'Only in Trinity S³AI',
  'token.uniqueFeature.4pipes.title': '4 Pipe Operators',
  'token.uniqueFeature.4pipes.desc':
    'Most languages have 0-1 pipe operators. Trinity S³AI has 4 specialized variants for different use cases.',
  'token.uniqueFeature.4pipes.standard': 'Standard',
  'token.uniqueFeature.4pipes.tap': 'Tap (Debug)',
  'token.uniqueFeature.4pipes.conditional': 'Conditional',
  'token.uniqueFeature.4pipes.indexed': 'Indexed',
  'token.uniqueFeature.52decorators.title': '52 Built-in Decorators',
  'token.uniqueFeature.52decorators.desc':
    'Most languages have 0-10 decorators. Trinity S³AI has 52 production-ready decorators for AI agents.',
  'token.uniqueFeature.operatorSections.title': 'Operator Sections',
  'token.uniqueFeature.operatorSections.desc':
    'Partial application of operators - write (> 5) instead of fn(x) { x > 5 }',

  // Comparison Table
  'token.comparison.python': 'Python',
  'token.comparison.typescript': 'TypeScript',
  'token.comparison.rust': 'Rust',
  'token.comparison.go': 'Go',
  'token.comparison.gleam': 'Gleam',
  'token.comparison.typeSystem': 'Type System',
  'token.comparison.staticTypes': 'Static Types',
  'token.comparison.typeInference': 'Type Inference',
  'token.comparison.patternMatching': 'Pattern Matching',
  'token.comparison.algebraicTypes': 'Algebraic Types',
  'token.comparison.syntaxFeatures': 'Syntax Features',
  'token.comparison.decorators': 'Decorators',
  'token.comparison.pipeOperator': 'Pipe Operator',
  'token.comparison.tryOperator': 'Try Operator',
  'token.comparison.asyncAwait': 'Async/Await',
  'token.comparison.resilience': 'Resilience & Reliability',
  'token.comparison.builtinRetry': 'Built-in Retry',
  'token.comparison.circuitBreaker': 'Circuit Breaker',
  'token.comparison.timeout': 'Timeout',
  'token.comparison.caching': 'Caching',
  'token.comparison.supervisionTrees': 'Supervision Trees',
  'token.comparison.vectorSearch': 'Vector Search',
  'token.comparison.embeddings': 'Embeddings',
  'token.comparison.platformIntegrations': 'Platform Integrations',
  'token.comparison.telegramBot': 'Telegram Bot',
  'token.comparison.webhooks': 'Webhooks',
  'token.comparison.validationTesting': 'Validation & Testing',
  'token.comparison.runtimeValidation': 'Runtime Validation',
  'token.comparison.specTesting': 'Spec Testing',
  'token.comparison.propertyTesting': 'Property Testing',
  'token.comparison.performance': 'Performance',
  'token.comparison.compilation': 'Compilation',
  'token.comparison.hotReload': 'Hot Reload',
  'token.comparison.concurrency': 'Concurrency',
  'token.comparison.memorySafety': 'Memory Safety',
  'token.comparison.developerExperience': 'Developer Experience',
  'token.comparison.learningCurve': 'Learning Curve',
  'token.comparison.errorMessages': 'Error Messages',
  'token.comparison.tooling': 'Tooling',
  'token.comparison.productionReady': 'Production Ready',
  'token.comparison.faultTolerance': 'Fault Tolerance',
  'token.comparison.distributed': 'Distributed',
  'token.comparison.observability': 'Observability',
  'token.comparison.battleTested': 'Battle Tested',
  'token.comparison.fullSupport': 'Full Support / Excellent',
  'token.comparison.partialSupport': 'Partial Support / Limited',
  'token.comparison.summary': 'Summary',

  // Decorators
  'token.decorators.title': 'Accept All safely with decorators',
  'token.decorators.subtitle':
    "AI rarely adds retry, timeout, circuit breaker. In Trinity S³AI — it's one line. 12 decorators, 6,500+ usages.",
  'token.decorators.tabs.all': 'All',
  'token.decorators.tabs.core': 'Core',
  'token.decorators.tabs.resilience': 'Resilience',
  'token.decorators.tabs.types': 'Types',
  'token.decorators.tabs.integrations': 'Integrations',
  'token.decorators.spec.usage': '3,462 usages',
  'token.decorators.spec.desc':
    "TDD-first: code won't compile without specification (Given-When-Then)",
  'token.decorators.impl.usage': '1,484 usages',
  'token.decorators.impl.desc':
    'Implementation marker after @spec. Links specification to code.',
  'token.decorators.retry.usage': '188 usages',
  'token.decorators.retry.desc':
    'Automatic retries with exponential/linear/constant backoff',
  'token.decorators.timeout.usage': '170 usages',
  'token.decorators.timeout.desc':
    'Execution time limit. Protection from hanging calls.',
  'token.decorators.circuit.usage': '138 usages',
  'token.decorators.circuit.desc':
    '"Circuit breaker" pattern — protection from cascade failures',
  'token.decorators.cache.usage': '158 usages',
  'token.decorators.cache.desc':
    'ETS caching with TTL. Instant access to hot data.',
  'token.decorators.builder.usage': '403 usages',
  'token.decorators.builder.desc':
    'Builder pattern + automatic to_json() method',
  'token.decorators.derive.usage': '231 usages',
  'token.decorators.derive.desc':
    'Automatic JSON serialization/deserialization',
  'token.decorators.enum.usage': '137 usages',
  'token.decorators.enum.desc': 'Auto to_string() / from_string() for enums',
  'token.decorators.crud.usage': '64 usages',
  'token.decorators.crud.desc': 'Automatic CRUD operations for DB entities',
  'token.decorators.llm.usage': '200+ usages',
  'token.decorators.llm.desc':
    'LLM provider connection. Support for 19+ models.',
  'token.decorators.telegram.usage': '150+ usages',
  'token.decorators.telegram.desc':
    'Telegram MTProto integration. Bot API and UserBot modes.',
  'token.decorators.http.usage': '80+ usages',
  'token.decorators.http.desc':
    'Declarative HTTP requests. REST API in one line.',
  'token.decorators.paywall.usage': '50+ usages',
  'token.decorators.paywall.desc':
    'Payment gateway before action. Crypto + fiat + Telegram Stars.',
  'token.decorators.fullExampleTitle':
    'Full example: Escrow agent for marketplace',

  // Demo
  'token.demo.title': 'Example: marketplace agent in 15 minutes',
  'token.demo.intro':
    'Imagine a digital services marketplace. Sellers and buyers talk to an agent: it helps find a performer, agree on price, lock money in escrow and automatically pay after task completion.',
  'token.demo.step1.title': 'Describe logic in DSL',
  'token.demo.step1.text': 'Specifications + scenarios',
  'token.demo.step2.title': 'Compile',
  'token.demo.step2.text': 'Tests pass → agent ready',
  'token.demo.step3.title': 'Deploy to BEAM',
  'token.demo.step3.text': '99.9999999% uptime',
  'token.demo.step4.title': 'Connect payments',
  'token.demo.step4.text': 'Crypto + fiat + escrow',
  'token.demo.result':
    'Developer gets not a "chatbot" but an industrial component ready for production.',

  // Features
  'token.features.title': 'Product — what Trinity S³AI consists of',
  'token.features.dsl.title': 'Trinity S³AI DSL',
  'token.features.dsl':
    'Language for describing agent logic and constraints with mandatory specifications.',
  'token.features.beam.title': 'BEAM Runtime',
  'token.features.beam':
    'Cluster with auto-recovery, millions of lightweight processes and 99.9999999% uptime.',
  'token.features.mcp.title': 'MCP Native',
  'token.features.mcp':
    'Deep integrations with Claude, Cursor and developer tools.',
  'token.features.payments.title': 'Payments Layer',
  'token.features.payments':
    'Crypto, fiat, P2P escrow — managed by agent according to set rules.',
  'token.features.devex.title': 'Dev Experience',
  'token.features.devex':
    'CLI, SDK, one-command deploy, CI/CD and test runner integrations.',
  'token.features.rainbow.title': 'Rainbow Bridge',
  'token.features.rainbow':
    'E2E tests on real Telegram accounts. Not mocks — live checks.',

  // ICP
  'token.icp.title': "Who we're building Trinity S³AI for",
  'token.icp.saas.badge': 'B2B SaaS',
  'token.icp.saas':
    'Companies that want to embed agents in their product (support, sales, ops) with controlled behavior.',
  'token.icp.fintech.badge': 'Fintech & Marketplaces',
  'token.icp.fintech.text':
    'Platforms with transactions where agent must manage money by strict rules.',
  'token.icp.agencies.badge': 'Studios & Agencies',
  'token.icp.agencies.text':
    'Teams building custom AI agents for clients who want an industrial stack.',

  // Moat
  'token.moat.title': 'Why this is hard to replicate',
  'token.moat.dsl.title': 'Only compiled DSL for AI agents on BEAM',
  'token.moat.dsl.text':
    'Competitors are libraries and configs, not languages.',
  'token.moat.tdd.title': 'Enforced TDD/BDD',
  'token.moat.tdd.text':
    'Specification and test requirements are built into the architecture before compilation.',
  'token.moat.payments.title': 'Native payments and escrow layer',
  'token.moat.payments.text':
    'Not just "connect Stripe" but a unified money model in DSL.',
  'token.moat.templates.title': 'Accumulation of domain templates',
  'token.moat.templates.text':
    'Over time Trinity S³AI accumulates ready "agents by industry", strengthening moat.',

  // Business
  'token.business.title': 'How Trinity S³AI makes money',
  'token.business.saas.title': 'Subscription (SaaS)',
  'token.business.saas.text':
    'Plans by number of agents, integrations, transactions and environment (dev/prod).',
  'token.business.month': 'mo',
  'token.business.usage.title': 'Usage-based',
  'token.business.usage.text':
    'Small commission on payments and escrow operations passing through agents.',
  'token.business.enterprise.title': 'Enterprise',
  'token.business.enterprise.text':
    'On-prem/private clusters, SLA, consulting and custom integrations.',
  'token.business.custom': 'Custom',

  // Traction
  'token.traction.title': 'Where we are now',
  'token.traction.loc': 'LOC in codebase',
  'token.traction.mcp': 'MCP tools',
  'token.traction.ai': 'AI integrations',
  'token.traction.payments': 'Payment partners',
  'token.traction.scenes': 'Ready bot scenes',

  // Market
  'token.market.title': 'Market and timing',
  'token.market.p1':
    'AI agents market is growing at ~46% CAGR, with total volume estimated at $69 billion by 2034.',
  'token.market.p2':
    'Investors are shifting from "bare LLMs" to infrastructure and devtools that enable reliable products on top of models.',
  'token.market.vc': 'AI share in VC',

  // Competitors
  'token.competitors.title': 'Detailed competitor comparison',
  'token.competitors.subtitle': '8 leading AI Agent frameworks of 2025',
  'token.competitors.feature': 'Feature',
  'token.competitors.vibeSafe': 'Vibe Coding Safe',
  'token.competitors.specEnforced': '@spec enforced',
  'token.competitors.compileTime': 'Compile-time Checks',
  'token.competitors.typeSafety': 'Type Safety',
  'token.competitors.enforcedTests': 'Enforced Tests',
  'token.competitors.required': 'Required',
  'token.competitors.optional': 'Optional',
  'token.competitors.runtime': 'Runtime',
  'token.competitors.dynamic': 'Dynamic',
  'token.competitors.language': 'Language',
  'token.competitors.vmRuntime': 'VM / Runtime',
  'token.competitors.uptimeSla': 'Uptime SLA',
  'token.competitors.hotReload': 'Hot Code Reload',
  'token.competitors.dsl': 'DSL',
  'token.competitors.compiled': 'Compiled',
  'token.competitors.none': 'None',
  'token.competitors.minimal': 'Minimal',
  'token.competitors.config': 'Config',
  'token.competitors.pipeline': 'Pipeline',
  'token.competitors.visual': 'Visual',
  'token.competitors.multiAgent': 'Multi-Agent',
  'token.competitors.visualBuilder': 'Visual Builder',
  'token.competitors.ragSupport': 'RAG Support',
  'token.competitors.limited': 'Limited',
  'token.competitors.best': 'Best',
  'token.competitors.builtinPayments': 'Built-in Payments',
  'token.competitors.partners': '9 partners + escrow',
  'token.competitors.crypto': 'Crypto',
  'token.competitors.web3': 'Web3 / Blockchain',
  'token.competitors.full': 'Full',
  'token.competitors.telegramNative': 'Telegram Native',
  'token.competitors.mtproto': 'MTProto',
  'token.competitors.botApi': 'Bot API',
  'token.competitors.safetyReliability': 'Safety & Reliability',
  'token.competitors.runtimePerformance': 'Runtime & Performance',
  'token.competitors.featuresCategory': 'Features',
  'token.competitors.integration': 'Integration',
  'token.competitors.langchainDesc':
    'Most popular LLM framework. Great ecosystem, but no compile-time safety.',
  'token.competitors.autogenDesc':
    'Multi-agent conversations. Strong Azure integration, but Python runtime.',
  'token.competitors.crewaiDesc':
    'Role-based multi-agent. Simple API, but only sequential workflows.',
  'token.competitors.elizaosDesc':
    'Web3-first agents. Full blockchain integration, but no enforced tests.',
  'token.competitors.haystackDesc':
    'Best for RAG and search. Pipeline-based, but limited multi-agent support.',
  'token.competitors.difyDesc':
    'Visual builder for AI apps. No-code approach, but no type safety.',
  'token.competitors.conclusion':
    'Trinity S³AI is the only framework with compile-time safety for vibe coding. @spec enforcement + BEAM runtime = production-ready agents without fear.',

  // Roadmap
  'token.roadmap.title': 'Roadmap',
  'token.roadmap.q1.date': '0–6 months',
  'token.roadmap.q1.title': 'Public release',
  'token.roadmap.q1.text':
    'DSL, documentation, first agent templates, 2–3 pilots.',
  'token.roadmap.q2.date': '6–12 months',
  'token.roadmap.q2.title': 'Billing and marketplace',
  'token.roadmap.q2.text': 'Usage-based, template marketplace, active devrel.',
  'token.roadmap.q3.date': '12–24 months',
  'token.roadmap.q3.title': 'Enterprise and partnerships',
  'token.roadmap.q3.text':
    'Reach MRR, enterprise cases, partnerships with payment and AI platforms.',

  // Team
  'token.team.title': 'Team',
  'token.team.founder.name': 'Dmitry Vasiliev',
  'token.team.founder.bio':
    'Engineer and consultant in AI agents, devtools and digital clones. Experience building AI services, content marketing automation and DSL-based development approaches.',
  'token.team.hiring':
    'Planning to strengthen with expertise in fintech payments, enterprise sales and open-source community development.',

  // Ask
  'token.ask.title': 'Ask',
  'token.ask.use.title': 'Use of funds:',
  'token.ask.use.item1':
    'Trinity S³AI DSL core and BEAM infrastructure development',
  'token.ask.use.item2': 'Product packaging (CLI, SDK, documentation)',
  'token.ask.use.item3': 'B2B pilot program',
  'token.ask.use.item4':
    'Team strengthening (fintech, devrel, enterprise sales)',
  'token.ask.goal':
    'Round goal — reach sustainable MRR and 2–3 reference cases with real transactions within 18–24 months.',

  // CTA
  'token.cta.title': 'Contact us',
  'token.cta.subtitle': "Let's discuss a pilot, investment or partnership.",
  'token.cta.telegram': 'Telegram',
  'token.cta.twitter': 'X / Twitter',
  'token.cta.email': 'Email',

  // Footer
  'token.footer.back': '← Back to Home',
  'pay.title': 'Pay for the club',
  'pay.back': 'Back',
  'pay.lead':
    'The club is one 30-day period of paid course access. Pay it in Telegram Stars, in roubles, or in TON. There is no card form on this page: a rouble payment opens the payment page of our provider, and a TON payment is a plain transfer to our own wallet.',
  'pay.loading': 'Loading the price…',
  'pay.retry': 'Try again',
  'pay.not_configured':
    'Rouble and TON payments are not switched on on the server yet. Telegram Stars work today.',
  'pay.closed':
    'Payments are switched off on the server. This page opens when the owner turns them on.',
  'pay.stars_title': 'Telegram Stars',
  'pay.stars_desc':
    'One invoice inside Telegram: {stars} Stars for {days} days. This is the only method that works inside the mini app.',
  'pay.stars_pay': 'Pay with Stars',
  'pay.rub_title': 'Roubles',
  'pay.rub_desc':
    '{rub} roubles at the rate of {rateDate}. The amount is fixed when the order is made. Russian-language readers only.',
  'pay.ton_title': 'TON',
  'pay.ton_desc':
    '{amount} TON to our own wallet, with the order code {comment} as the transfer comment. The quote stands for {minutes} minutes.',
  'pay.ton_address': 'Wallet',
  'pay.ton_comment': 'Transfer comment',
  'pay.ton_expires': 'Quote valid until',
  'pay.ton_off': 'TON payment is not switched on on the server.',
  'pay.email': 'Your email',
  'pay.email_note':
    'The key is issued to this email; the receipt goes to the same address. We do not store a card number — we never see one.',
  'pay.route': 'Course',
  'pay.pay_rub': 'Go to the payment page',
  'pay.pay_ton': 'Get the TON quote',
  'pay.ton_open': 'Open in Tonkeeper',
  'pay.ton_copy': 'Copy',
  'pay.ton_network': 'Network',
  'pay.ton_rate':
    'About {rub} roubles at the rate {rate} roubles per dollar. The TON amount is fixed for {minutes} minutes.',
  'pay.ton_testnet_note':
    'Test network: send test TON from a testnet wallet only. The mainnet Tonkeeper link is not offered.',
  'pay.ton_left': 'Time left: {minutes} min.',
  'pay.pay': 'Pay',
  'pay.working': 'One moment…',
  'pay.off': 'Not switched on',
  'pay.usdc_note':
    'USDC on Base is not offered: the server cannot yet confirm a transfer on its own, so it would take your money without being able to open the club.',
  'pay.paid': 'Paid. Your access is open.',
  'pay.pending': 'Waiting for the payment to appear…',
  'pay.expired': 'The quote expired. Ask for a new one.',
  'pay.error.off': 'This method is not switched on on the server.',
  'pay.error.lang': 'Roubles are offered to Russian-language readers only.',
  'pay.error.bad_email': 'Check the email address.',
  'pay.error.bad_route': 'Check the course.',
  'pay.error.no_rate': 'The price could not be read right now. Try again.',
  'pay.error.busy': 'The order could not be made. Try again.',
  'pay.error.network': 'The server did not answer. Try again.',
  'pay.eyebrow': 'T27 CLUB',
  'pay.offer_title': 'Access to all T27 agents for 30 days',
  'pay.offer_lead':
    'One club period opens all agents on t27.ai for 30 days. Pay by card in roubles, in TON, or with Telegram Stars.',
  'pay.price_for': 'for {days} days',
  'pay.price_or_stars': 'or {stars} ★ in Telegram',
  'pay.cta_pay': 'Pay · {rub} ₽',
  'pay.included_title': 'What is included',
  'pay.included_all': 'All agents of the club for {days} days.',
  'pay.included_key': 'Your access key is sent to your email.',
  'pay.included_receipt': 'The receipt comes to the same email.',
  'pay.included_nocard':
    'Card details are entered only on the Robokassa payment page.',
  'pay.rub_method': 'Roubles by card',
  'pay.trust':
    'Secure payment via Robokassa. Card data never reaches this site.',
  'pay.faq_title': 'Questions',
  'pay.faq_access_q': 'When does access open?',
  'pay.faq_access_a':
    'Right after the payment is confirmed. The key comes to your email, and access lasts {days} days.',
  'pay.faq_refund_q': 'Can I get a refund?',
  'pay.faq_refund_a':
    'Under the Terms of Service, fees are non-refundable unless stated otherwise. If access did not open, email support.',
  'pay.faq_support_q': 'Where do I write if something goes wrong?',
  'pay.faq_support_a':
    'Email us and include the payment date and amount.',
  'pay.already_title': 'Club access is already open',
  'pay.already_until': 'Access is valid until {date}.',
  'pay.already_body': 'You do not need to pay again.',
  'pay.open_feed': 'Open the feed',
  'pay.paid_lead':
    'Your access is open. The key was sent to the email from the order.',
}

const ru: Translations = {
  'hiveAccount.title': 'Мои ключи',
  'hiveAccount.short': 'Мои ключи',
  'hiveAccount.back': 'Назад в игру',
  'hiveAccount.lead':
    'Ваши собственные ключи провайдеров моделей. Агент отвечает в вашем чате сначала на них.',
  'hiveAccount.refresh': 'Обновить',
  'hiveAccount.loading': 'Загружаю ключи…',
  'hiveAccount.signin': 'Войти',
  'hiveAccount.retry': 'Повторить',
  'hiveAccount.working': 'Секунду…',
  'hiveAccount.saved': 'Ключ сохранён. Результат проверки показан рядом.',
  'hiveAccount.checked': 'Проверка завершена.',
  'hiveAccount.updated': 'Ключ обновлён.',
  'hiveAccount.deleted': 'Ключ удалён.',
  'hiveAccount.keys': 'Сохранённые ключи',
  'hiveAccount.usedFor':
    'Используются только для чата: ваши сообщения агенту. Картинки, видео, голос, бизнес-чаты и автоматические обходы идут на наших ключах и стоят токенов, как раньше. Если ваш ключ не отвечает, отвечают общие модели.',
  'hiveAccount.empty': 'Ключей пока нет. Добавьте ниже.',
  'hiveAccount.enabled': 'Включён',
  'hiveAccount.disabled': 'Отключён',
  'hiveAccount.check': 'Проверить',
  'hiveAccount.enable': 'Включить',
  'hiveAccount.disable': 'Отключить',
  'hiveAccount.delete': 'Удалить',
  'hiveAccount.deleteSure': 'Удалить навсегда',
  'hiveAccount.add': 'Добавить или заменить ключ',
  'hiveAccount.secretNote':
    'Один ключ на провайдера: повторное сохранение заменяет его. Ключ хранится зашифрованным и больше не показывается, только 4 последних знака. Берите ключ с лимитом расходов.',
  'hiveAccount.provider': 'Провайдер',
  'hiveAccount.secret': 'API-ключ',
  'hiveAccount.save': 'Сохранить ключ',
  'hiveAccount.state.unchecked': 'Не проверен',
  'hiveAccount.state.ok': 'Работает',
  'hiveAccount.state.refused': 'Провайдер не принял ключ',
  'hiveAccount.state.unreachable': 'Провайдер не ответил',
  'hiveAccount.error.signin': 'Войдите, чтобы управлять своими ключами.',
  'hiveAccount.error.gone': 'Этот ключ уже не сохранён. Обновите список.',
  'hiveAccount.error.unreadable':
    'Этот ключ больше не читается. Введите его заново.',
  'hiveAccount.error.setup':
    'Хранилище ключей на сервере не настроено. Ничего не сохранено.',
  'hiveAccount.error.input':
    'Ключ не сохранён. Проверьте провайдера и ключ и введите его заново.',
  'hiveAccount.error.network':
    'Сервис не ответил. Обновите список, прежде чем пробовать снова.',

  // ── Remote browser ────────────────────────────────────────────────────────
  'nav.browser': 'Браузер',
  'browser.title': 'Мой браузер',
  'browser.agentWorking':
    'Здесь работает агент. Коснитесь экрана, чтобы взять управление.',
  'browser.youDrive': 'Управляете вы. Агент ждёт.',
  'browser.handBack': 'Вернуть агенту',
  'browser.takeTheWheel': 'Взять управление',
  'browser.type.open': '⌨ Ввести текст', // cyrillic-ok
  'browser.sheet.label': 'Управление браузером', // cyrillic-ok
  'chat.cards.label': 'Что предлагает агент', // cyrillic-ok
  'chat.cards.approve': '✓ Одобрить', // cyrillic-ok
  'chat.cards.decline': 'Не надо', // cyrillic-ok
  'chat.cards.approved': '✓ Одобрено', // cyrillic-ok
  'chat.cards.declined': 'Отклонено', // cyrillic-ok
  'chat.cards.skipped': 'Не выбрано', // cyrillic-ok
  'chat.cards.approveAll': 'Одобрить все · {n}', // cyrillic-ok
  'browser.choice.title': 'Агенту нужно ваше решение', // cyrillic-ok
  'browser.choice.actionTitle': 'Агенту нужна ваша рука', // cyrillic-ok
  'browser.choice.actionHint': 'Сделайте это в окне выше и нажмите «Готово».', // cyrillic-ok
  'browser.choice.done': '✓ Готово', // cyrillic-ok
  'browser.choice.cannot': 'Не получается', // cyrillic-ok
  'browser.keys.label': 'Клавиши для страницы', // cyrillic-ok
  'browser.tabs.label': 'Открытые вкладки', // cyrillic-ok
  'browser.tabs.new': 'Новая вкладка', // cyrillic-ok
  'browser.tabs.close': 'Закрыть вкладку {title}', // cyrillic-ok
  'browser.tabs.untitled': 'Без названия', // cyrillic-ok
  'browser.tabs.refused': 'Браузер не принял это', // cyrillic-ok
  'browser.tabs.agentDesk': 'Здесь работает агент по расписанию', // cyrillic-ok
  'browser.tabs.agentChat': 'Здесь работает агент по вашему чату', // cyrillic-ok
  'browser.tabs.confirmDesk':
    'В «{title}» работает агент по расписанию. Всё равно закрыть?', // cyrillic-ok
  'browser.tabs.confirmChat':
    'В «{title}» работает агент по вашему чату. Всё равно закрыть?', // cyrillic-ok
  'browser.tabs.closeAnyway': 'Закрыть', // cyrillic-ok
  'browser.tabs.keep': 'Оставить', // cyrillic-ok
  'browser.keys.up': 'Прокрутить вверх', // cyrillic-ok
  'browser.keys.down': 'Прокрутить вниз', // cyrillic-ok
  'browser.ask.title': 'Агент просит разрешения', // cyrillic-ok
  'browser.ask.allow': 'Разрешить', // cyrillic-ok
  'browser.ask.deny': 'Отклонить', // cyrillic-ok
  'browser.ask.note':
    '«Разрешить» даёт агенту действовать на этой странице несколько минут.', // cyrillic-ok
  'browser.ask.failed': 'Не получилось: вопрос мог устареть.', // cyrillic-ok
  'browser.type.ask.password': 'Агенту нужен ваш пароль', // cyrillic-ok
  'browser.type.ask.email': 'Агенту нужна ваша почта', // cyrillic-ok
  'browser.type.ask.code': 'Агенту нужен код', // cyrillic-ok
  'browser.type.ask.text': 'Агент просит ввести текст', // cyrillic-ok
  'browser.type.title': 'Ввод с телефона', // cyrillic-ok
  'browser.type.close': 'Закрыть', // cyrillic-ok
  'browser.type.noField': 'Нажмите в поле на странице выше — текст пойдёт туда', // cyrillic-ok
  'browser.type.target': 'в поле {kind}{label} на {host}', // cyrillic-ok
  'browser.type.kind.password': 'пароля', // cyrillic-ok
  'browser.type.kind.email': 'почты', // cyrillic-ok
  'browser.type.kind.text': 'текста', // cyrillic-ok
  'browser.type.placeholder': 'Напишите или вставьте', // cyrillic-ok
  'browser.type.show': 'Показать', // cyrillic-ok
  'browser.type.hide': 'Скрыть', // cyrillic-ok
  'browser.type.put': 'Ввести', // cyrillic-ok
  'browser.type.putEnter': 'Ввести + Enter', // cyrillic-ok
  'browser.type.done':
    '✓ Введено: {n} симв. Нажмите следующее поле и продолжайте.', // cyrillic-ok
  'browser.type.failed': 'Браузер не принял текст. Попробуйте ещё раз.', // cyrillic-ok
  'browser.type.privacy':
    'Идёт прямо в ваш браузер. Агент не видит, мы не храним.', // cyrillic-ok
  'browser.journal.show': 'Журнал · {n}', // cyrillic-ok
  'browser.journal.hide': 'Скрыть журнал', // cyrillic-ok
  'browser.journal': 'Что здесь делал агент',
  'browser.journal.pending': 'описание готовится',
  'browser.journal.chars': 'симв.',
  'browser.journal.verb.open': 'открыл',
  'browser.journal.verb.read': 'прочитал',
  'browser.journal.verb.screenshot': 'посмотрел',
  'browser.journal.verb.click': 'нажал',
  'browser.journal.verb.type': 'напечатал',
  'browser.journal.verb.evaluate': 'выполнил код',
  'browser.journal.verb.status': 'проверил вкладки',
  'browser.journal.verb.close_tab': 'закрыл вкладку',
  'browser.journal.verb.ask_permission': 'спросил разрешения',
  'browser.fullscreen': 'Во весь экран',
  'browser.classic': 'Показать меню приложения',
  'browser.wake.ask':
    'Возвращаю вам браузер, и мне нужна ваша помощь: посмотрите на экран, поймите, где мы остановились, и доведите задачу до конца. Если нужно что-то от меня — позовите кнопкой.',
  'browser.wake.steps': 'Ваши последние шаги:',
  'browser.wentOut':
    'Браузер погас, пока за ним никто не смотрел — так он перестаёт стоить денег. Ваши входы на месте, откройте его снова.',
  'browser.lead':
    'Свой браузер, работающий на нашей стороне. Вы его видите, в любой момент можете взять управление, и агент работает в этом же браузере.',
  'browser.loading': 'Ищу ваш браузер…',
  'browser.youSignIn':
    'В свои аккаунты вы заходите сами, прямо в картинке. Обратно идёт только видео, поэтому пароль не попадает ни к нам, ни к агенту. Никогда не присылайте пароль в переписке.',
  'browser.open': 'Открыть мой браузер',
  'browser.opening': 'Запускаю…',
  'browser.startsIn': 'Запуск занимает около десяти секунд.',
  'browser.openTab': 'Открыть мой браузер',
  'browser.whyTab':
    'Откроется отдельной вкладкой: внутри этой страницы браузеру не дадут запомнить, что это вы.',
  'browser.close': 'Закрыть браузер',
  'browser.closeKeeps':
    'Закрытие сохраняет ваши входы. «Стереть всё» удаляет их насовсем.',
  'browser.forget': 'Стереть всё',
  'browser.forget.sure': 'Да, стереть',
  'browser.sites.open': 'Мои сайты',
  'browser.sites.title': 'Где агент спрашивает или не бывает вовсе',
  'browser.sites.how':
    'Спрашивать: агент может открыть и прочитать сайт, но каждое нажатие, ввод или код там — только с вашего «да», как в банке. Никогда: агент не открывает, не читает и не снимает этот сайт вовсе. Банки, почта и страницы оплаты уже под защитой для всех. Агент может добавить сайт или сделать правило строже; убрать или смягчить — только вы.',
  'browser.sites.placeholder': 'bank.com или yandex.ru/mail',
  'browser.sites.ask': 'Спрашивать',
  'browser.sites.block': 'Никогда',
  'browser.sites.toAsk': 'Разрешить с «да»',
  'browser.sites.toBlock': 'Сделать «никогда»',
  'browser.sites.remove': 'Убрать',
  'browser.sites.byAgent': 'добавил агент',
  'browser.sites.loading': 'Читаю список…',
  'browser.sites.empty': 'Своих сайтов пока нет.',
  'browser.sites.unreadable':
    'Список сейчас не прочитать, поэтому агент ничего не открывает и не читает, пока не получится.',
  'browser.sites.fail': 'Не сохранилось: {error}',
  'browser.sites.readFail': 'Не удалось загрузить список: {error}',
  'browser.sites.badSite':
    'Не сохранилось: это не один адрес сайта. Пишите так: bank.com или yandex.ru/mail.',
  'browser.sites.full':
    'Не сохранилось: список полон. Сначала уберите какой-нибудь сайт.',
  'browser.sites.unreadableNow':
    'Не сохранилось: список сейчас не читается. Попробуйте через минуту.',
  'browser.import.open': 'Перенести входы',
  'browser.round': 'Обойти мои аккаунты',
  'browser.desks': 'Кабинеты агента',
  'browser.desks.all': 'Все кабинеты сразу',
  'browser.runs': 'Что агент умеет повторять',
  'browser.runs.about':
    'Сохранённые шаги — наведите, чтобы прочитать до запуска',
  'browser.desks.allAbout': 'Каждый в своём окне, рядом друг с другом',
  'browser.round.going': 'Обхожу…',
  'browser.round.done': 'Обошёл — отчёт в чате',
  'browser.round.failed': 'Обход не запустился',
  'browser.import.title': 'Перенести входы',
  'browser.import.passwords':
    'Пароли: откройте в браузере Bitwarden (значок на панели) и войдите в него. Дальше пароли подставляются сами, и ни один не проходит через нас.',
  'browser.import.cookiesHow':
    'Входы: на компьютере выгрузите cookies расширением Cookie-Editor (Export → JSON) или «Get cookies.txt LOCALLY» — сразу для всех сайтов — и загрузите файл сюда.',
  'browser.import.file': 'Выбрать файл',
  'browser.import.paste': 'или вставьте выгрузку сюда',
  'browser.import.go': 'Перенести',
  'browser.import.going': 'Переношу…',
  'browser.import.done': 'Готово: {n} cookies для {sites}.',
  'browser.import.signedIn': 'Вошли в {networks}.',
  'browser.import.signedInNone':
    'Пока ни в одну сеть не вошли — эти сайты могут попросить войти заново.',
  'browser.import.andMore': 'и ещё {n}',
  'browser.import.fail': 'Не удалось перенести: {error}',
  'browser.import.warn':
    'Cookies — это ключи от ваших аккаунтов: переносите только свои. Они уходят прямо в ваш браузер и у нас не хранятся. Google и банки всё равно могут попросить войти заново — это их защита.',
  'browser.closed':
    'Браузер пока открыт только владельцу. Вашего аккаунта нет в списке.',
  'browser.unavailable': 'На этой площадке удалённый браузер пока не настроен.',
  'browser.signInFirst':
    'Войдите, чтобы увидеть свой браузер: сначала нужно понять, кто вы.',
  // cyrillic-ok: UI dictionary, Russian half
  'profile.club_only': 'Профиль открыт участникам клуба',
  'profile.club_only_desc':
    'Оплаченный месяц или пропуск открывает все профили — и твой становится виден остальным.',
  'profile.club_only_cta': 'Открыть свой профиль',
  'crm.title': 'CRM',
  'crm.sections': 'Разделы CRM',
  'crm.section.work': 'Работа',
  'crm.section.map': 'Карта',
  'crm.section.contacts': 'Контакты',
  'crm.contacts.find': 'Найти контакт',
  'crm.summary.paid': 'Платил',
  'crm.summary.paid.yes': 'да',
  'crm.summary.paid.no': 'пока нет',
  'crm.summary.paid.last': 'последняя оплата {date}',
  'crm.summary.talk': 'Переписка',
  'crm.summary.talk.hint': '↓ от него, ↑ от вас',
  'crm.summary.groups': 'В группах',
  'crm.summary.since': 'Знакомы',
  'crm.feed.in': 'Написал(а)',
  'crm.feed.out': 'Вы написали',
  'crm.feed.group': 'В группе «{group}»',
  'crm.feed.touch.written': 'Отправлено предложение',
  'crm.feed.touch.replied': 'Ответил(а)',
  'crm.feed.touch.later': 'Попросил(а) позже',
  'crm.feed.touch.refused': 'Отказ',
  'crm.feed.touch.bought': 'Купил(а)',
  'crm.feed.touch.note': 'Заметка',
  'crm.feed.move': 'Нажат ход: {move}',
  'crm.feed.filter.all': 'Всё',
  'crm.feed.filter.in': 'Личка',
  'crm.feed.filter.group': 'Группы',
  'crm.feed.filter.touch': 'Касания',
  'crm.feed.more': 'Показать ещё ({n})',
  'crm.feed.empty':
    'Пока пусто: ни сообщений, ни строк в группах, ни касаний с этим человеком.',
  'crm.drafts.title': 'Ждут вашего «Отправить»',
  'crm.clientGroup.title': 'Группа клиента',
  'crm.clientGroup.members': 'участников: {n}',
  'crm.clientGroup.none': 'Группа не привязана',
  'crm.clientGroup.bind': 'Привязать группу',
  'crm.clientGroup.change': 'Сменить',
  'crm.clientGroup.unbind': 'Отвязать',
  'crm.clientGroup.open': 'Открыть',
  'crm.clientGroup.post': 'Подготовить пост',
  'crm.clientGroup.askPost':
    'Подготовь ОДНО сообщение для {name} в группу «{group}»: коротко, по делу, без давления. Помни, что его увидят все участники группы — покажи карточку, «Отправить» нажму сам.',
  'crm.clientGroup.rule':
    'Агент пишет сюда только через карточку: сообщение уходит, когда вы нажмёте «Отправить», и его видят все участники.',
  'crm.clientGroup.pick': 'Выберите группу',
  'crm.clientGroup.loading': 'Читаю ваши группы…',
  'crm.clientGroup.noGroups':
    'Групп в CRM пока нет — попросите агента сначала прочитать ваши группы.',
  'crm.clientGroup.failed': 'Не сохранилось. Попробуйте ещё раз.',
  'crm.map.title': 'Карта ваших людей',
  'crm.map.loading': 'Рисуем карту…',
  'crm.map.failed': 'Карта не загрузилась. Попробуйте через минуту.',
  'crm.map.empty':
    'Переписок пока нет — карта заполнится, когда люди начнут писать.',
  'crm.map.hint':
    'Нажмите на лицо — все действия с этим человеком. Линии соединяют тех, кто пишет в одной группе.',
  'crm.map.all': 'Все',
  'crm.map.you': 'Вы',
  'crm.map.zoomIn': 'Крупнее',
  'crm.map.zoomOut': 'Мельче',
  'crm.map.close': 'Закрыть',
  'crm.map.talk': 'сообщений: {n}',
  'crm.map.sphere.business': 'Бизнес',
  'crm.map.sphere.content': 'Контент',
  'crm.map.sphere.tech': 'Техно и ИИ',
  'crm.map.sphere.beauty': 'Красота и стиль',
  'crm.map.sphere.health': 'Здоровье и спорт',
  'crm.map.sphere.education': 'Обучение',
  'crm.map.sphere.art': 'Творчество',
  'crm.map.sphere.other': 'Другое',
  'crm.map.action.chat': 'Чат с агентом',
  'crm.map.action.card': 'Карточка клиента',
  'crm.map.action.links': 'Связи · {n}',
  'crm.map.action.autoOn': 'АВТО: включить',
  'crm.map.action.autoOff': 'АВТО: выключить',
  'crm.map.action.telegram': 'Открыть в Telegram',
  'crm.section.events': 'События',
  'crm.section.leads': 'Лиды',
  'crm.refresh': 'Обновить',
  'crm.refreshing': 'Обновляю…',
  'crm.unreachable': 'Не удалось загрузить',
  'crm.error.http': 'сервер ответил {status}',
  'crm.error.refused': 'отказ',
  'crm.error.empty': 'пустой ответ',
  'crm.error.network': 'нет связи с сервером',
  'crm.error.badReply': 'ответ не разобран',
  'crm.error.code.tool_failed': 'на сервере ошибка — попробуйте через минуту',
  'crm.error.code.no_identity':
    'сервер не знает, кто вы — откройте приложение из Telegram',
  'crm.error.code.no_bots':
    'CRM показывает аудиторию ваших ботов, а за вами не записано ни одного бота',
  'crm.error.code.no_seller_session':
    'подключите свой Telegram в приложении — CRM работает от вашего аккаунта',
  'crm.error.code.not_your_lead': 'такого человека нет: вы не переписывались',
  'crm.error.code.unknown_tool':
    'на сервере этого ещё нет — попробуйте после обновления',
  'crm.error.code.bad_tool_name':
    'запрос испортился по дороге — попробуйте ещё раз',
  'crm.error.code.unknown_method': 'сервер не понял запрос',
  'crm.error.code.editorial_scope': 'этим ключом CRM не открыть',
  'crm.error.code.t27_scope': 'этот инструмент вне t27-области этого ключа',
  'crm.error.code.game_token_scope':
    'вход из игры не открывает CRM — откройте приложение из Telegram',
  'sendCard.previewBroken':
    'Превью не открылось — проверьте вложение перед отправкой:', // cyrillic-ok
  'sendCard.previewOpen': 'открыть файл', // cyrillic-ok
  'crm.allRefused.signIn':
    'Сессия не принята — откройте приложение заново из бота, кнопкой «Открыть приложение».', // cyrillic-ok
  'crm.allRefused.server':
    'Данные не пришли: {reason}. Это сервер, не вы — нажмите «Обновить» через минуту.', // cyrillic-ok
  'crm.waiting.title': 'Ждут ответа',
  'crm.waiting.none':
    'Никто не ждёт ответа. Это хорошая новость, а не пустой экран.',
  'crm.waiting.count.ours': 'ждут нас: {n}',
  'crm.waiting.count.due': 'пора вернуться: {n}',
  'crm.waiting.count.theirs': 'ждём ответа: {n}',
  'crm.leads.title': 'Горячие лиды',
  'crm.leads.replyFailed':
    'Ответ не ушёл. Черновик сохранён — попробуйте ещё раз.',
  'crm.leads.counts': 'найдено {found}',
  'crm.leads.setAside': 'отложено недавно тронутых: {n}',
  'crm.leads.quiet': 'молчит {days} дн',
  'crm.audience.title': 'Аудитория',
  'crm.audience.total': 'всего',
  'crm.audience.paying': 'платят',
  'crm.audience.came7': 'за 7 дней',
  'crm.audience.came30': 'за 30 дней',
  'crm.act.written': 'Написал',
  'crm.act.replied': 'Ответил',
  'crm.act.refused': 'Отказался',
  'crm.act.later': 'Просил позже',
  'crm.act.bought': 'Купил',
  'crm.act.note': 'Заметка',
  'crm.note':
    'Кнопки записывают, что уже произошло, — они ничего никому не отправляют. Отправка подтверждается по одному сообщению в чате бота.',
  'crm.stage.client': 'клиент',
  'crm.stage.refused': 'отказался',
  'crm.stage.later': 'просил позже',
  'crm.stage.talking': 'разговариваем',
  'crm.stage.written': 'написали',
  'crm.stage.winback': 'вернуть',
  'crm.stage.new': 'новый',
  'crm.wait.ours': 'ждёт НАС',
  'crm.wait.prepare': 'Подготовить',
  'crm.wait.prepareAsk':
    'Подготовь следующее сообщение для {name}: {why}. Сделай карточкой на отправку — «Отправить» нажму сам.',
  'crm.funnel.title': 'Воронка по этапам',
  'crm.funnel.people': 'в переписке людей: {n}',
  'crm.winback.title': 'Вернуть бывших покупателей',
  'crm.winback.counts': 'Платили раньше, молчат {days}+ дней: {found}',
  'crm.winback.none': 'Никто из покупателей не пропал.',
  'crm.winback.quiet': 'молчит {days} дн.',
  'crm.winback.bought': 'покупал(а)',
  'crm.winback.return': '↩ Вернуть',
  'crm.winback.returnAsk':
    'Подготовь тёплое сообщение-возвращение для {name}: раньше покупал(а), молчит {days} дней. Начни с того, что нового появилось с последней покупки, а не с напоминания о нас. Сделай карточкой на отправку — «Отправить» нажму сам.',
  'crm.wait.theirs': 'ждём ответа',
  'crm.wait.due': 'пора вернуться',
  'crm.wait.days': '{n} дн.',
  'crm.why.we_wrote_last': 'мы написали последними, ответа нет',
  'crm.why.they_wrote': 'написал, а ответа не было',
  'crm.why.they_replied': 'ответил, а мы молчим',
  'crm.why.later_due': 'просил позже — позже настало',
  'crm.why.we_wrote': 'написали, ответа нет',
  'crm.why.refused': 'человек отказался — пишем только если напишет сам',
  'crm.why.promise_late': 'обещано и срок прошёл: {what}',
  'crm.why.promise_today': 'обещано, срок сегодня: {what}',
  'crm.why.waits_days': 'ждёт ответа {days} дн.',
  'crm.why.they_spoke_last': 'написал последним, ответа нет',
  'crm.why.later_until': 'просил вернуться позже: {date}',
  'crm.why.paid_serve': 'оплатил — есть что доставить, нечего продавать',
  'crm.why.paid_quiet': 'платил раньше и замолчал',
  'crm.why.no_talk_yet': 'разговора ещё не было',
  'crm.why.warm_offer':
    'разговор тёплый, человек видел результат, предложения не было',
  'crm.why.silence_after_us': 'молчание {days} дн. после нашего сообщения',
  'crm.why.we_wrote_days': 'мы написали {days} дн. назад, ответа нет',
  'crm.why.just_answered': 'мы ответили только что — очередь за человеком',
  // ── CRM: client list and per-client workspace ────────────────────────────
  'crm.clients.title': 'Клиенты',
  'crm.clients.none': 'Пока нет клиентов с профилем или перепиской.',
  'crm.clients.more': 'Ещё клиенты',
  'crm.clients.filter.groups': 'группы',
  'crm.groups.none':
    'Группы ещё не прочитаны. Попросите агента прочитать ваши группы (crm_ingest_chats с groups).',
  'crm.groups.row': 'участников: {members} · прочитано сообщений: {messages}',
  'crm.group.back': 'Назад в CRM',
  'crm.group.badId': 'Это не адрес группы.',
  'crm.group.readOnly':
    'Попросите агента подготовить пост сюда: он пришлёт карточку, и ничего не уйдёт, пока вы её не нажмёте.',
  'crm.group.members': 'Кто здесь пишет',
  'crm.group.noMembers': 'Здесь ещё никто не писал, или группа не прочитана.',
  'crm.group.memberMessages': 'сообщений: {n}',
  'crm.group.messages': 'Последние сообщения',
  'crm.group.signals': 'Признаки интереса: {list}',
  'crm.group.you': 'Вы',
  'crm.group.notFound': 'Такой группы нет в вашей CRM.',
  'crm.clients.loadingMore': 'Загружаю…',
  'crm.clients.profile': 'профиль',
  'crm.clients.soul': 'SOUL',
  'crm.clients.duets': 'дуэтов: {n}',
  'crm.clients.tasks': 'план: {done}/{n}',
  'crm.clients.faults': 'открытых ошибок: {n}',
  'crm.clients.bots': 'владеет ботами:',
  'crm.clients.paid': 'оплатил',
  'crm.clients.paidUnknown': 'платежи недоступны — стадия только по касаниям',
  'crm.clients.filter.all': 'все',
  'crm.clients.filter.clients': 'клиенты',
  'crm.clients.filter.leads': 'лиды',
  'crm.client.title': 'Клиент {id}',
  'crm.client.back': 'CRM',
  'crm.client.chatButton': 'Чат по клиенту',
  'crm.client.unreachable': 'недоступно',
  'crm.aside.title': 'Карточка клиента',
  'crm.aside.stage': 'Стадия',
  'crm.aside.balance': 'Токены',
  'crm.aside.waiting': 'Ждёт',
  'crm.aside.waiting.yes': 'нашего ответа',
  'crm.aside.package': 'Есть пакет клиента',
  'crm.aside.auto': 'AUTO может писать этому клиенту',
  'crm.aside.open': 'Экран клиента',
  'crm.aside.telegram': 'Открыть в Telegram',
  'crm.aside.close': 'Закрыть карточку',
  'aiFill.button': 'Написать это поле с ИИ',
  'chat.queue.add': 'В очередь',
  'chat.conv.title': 'Чаты',
  'chat.conv.new': 'Новый чат',
  'chat.conv.untitled': 'Новый чат',
  'chat.conv.search': 'Поиск по чатам',
  'chat.conv.rename': 'Переименовать',
  'chat.conv.delete': 'Удалить',
  'chat.conv.deleteConfirm': 'Удалить этот чат? Агент тоже его забудет.',
  'chat.conv.running': 'отвечает',
  'chat.conv.today': 'Сегодня',
  'chat.conv.yesterday': 'Вчера',
  'chat.conv.earlier': 'Раньше',
  'chat.conv.empty': 'Чатов пока нет — начните первый.',
  'chat.conv.nothingFound': 'Ничего не нашлось',
  'chat.conv.unavailable': 'Список не загрузился; сам чат работает.',
  'chat.conv.open': 'Чаты',
  'chat.conv.close': 'Закрыть список',
  'chat.stop': 'Стоп',
  'chat.copy': 'Копировать',
  'chat.copied': 'Скопировано',
  'chat.retry': 'Повторить',
  'chat.jump': 'К последнему',
  'chat.code.copy': 'Копировать код',
  'chat.composer.hint': 'Enter — отправить · Shift+Enter — новая строка',
  'queen.button': 'Королева',
  'queen.title': 'Королева',
  'queen.subtitle': 'Супервайзер продаж по этому клиенту',
  'queen.auto': 'Сразу отдавать её задачи агенту',
  'queen.empty':
    'Спроси, где застряла продажа — она видит карточку, SOUL, план, историю и работу агента и ставит агенту задачи.',
  'queen.ask.stuck': 'Где застряла продажа с этим клиентом?',
  'queen.ask.next': 'Что агенту делать дальше? Поставь задачи.',
  'queen.ask.review': 'Проверь, что агент сделал с этим клиентом — где ошибки?',
  'queen.placeholder': 'Спросить Королеву…',
  'queen.give': 'Отдать агенту',
  'queen.given': 'Отдано ✓',
  'queen.reset': 'Начать заново',
  'sendCard.title': 'Готово к отправке — нужно твоё нажатие',
  'sendCard.send': 'Отправить: {who}',
  'sendCard.cancel': 'Не отправлять',
  'sendCard.sent': 'Отправлено: {who}',
  'sendCard.cancelled': 'Не отправлено',
  'sendCard.expired': 'Карточка истекла — попроси агента подготовить заново',
  'sendCard.failed': 'Не отправлено',
  'sendCard.left': 'Карточку можно нажать ещё примерно {n} мин',
  'sendCard.file': 'файл',
  'picker.open': 'Все клиенты',
  'picker.title': 'Все клиенты',
  'picker.none': 'Никого не нашлось',
  'picker.more': 'Показать ещё',
  'picker.filter.all': 'Все',
  'picker.filter.paid': 'Оплатили',
  'picker.filter.leads': 'Ещё не купили',
  'chat.queue.title': 'Ждут отправки',
  'chat.photo.title': 'Действия с фото',
  'chat.photo.poster_plain': 'Афиша без людей',
  'chat.photo.poster_face': 'Афиша с лицом',
  'chat.photo.studio': 'Студия',
  'chat.photo.variant': 'Ещё вариант',
  'chat.photo.upscale': '⬆️ Чётче',
  'chat.photo.remove_bg': 'Без фона',
  'chat.photo.video': 'Оживить',
  'chat.photo.lipsync': 'Говорящее видео',
  'chat.queue.remove': 'Убрать из очереди',
  'chat.queue.hint': 'Уйдут по порядку, как только агент закончит ответ',
  'aiFill.short': 'ИИ',
  'aiFill.busy': 'пишу…',
  'aiFill.hint': 'Написать с ИИ — с нуля или улучшить то, что уже есть',
  'aiFill.undo': 'Вернуть',
  'aiFill.failed': 'ИИ не смог написать — попробуй ещё раз',
  'autoChip.on': 'AUTO вкл · до {until} · осталось {left}',
  'autoChip.off': 'AUTO выкл',
  'autoChip.turnOn': 'Включить',
  'autoChip.turnOff': 'Выключить',
  'autoChip.title': 'AUTO: подготовленные карточки уходят клиентам сами',
  'crm.aside.cardButton': 'Карточка',
  'crm.aside.waiting.no': 'нет',
  'crm.aside.silent': 'Писал',
  'crm.aside.ago.today': 'сегодня',
  'crm.aside.ago.days': '{n} дн. назад',
  'crm.aside.temp.hot': 'горячий',
  'crm.aside.temp.warm': 'тёплый',
  'crm.aside.temp.cold': 'холодный',
  'crm.aside.assistantOff': 'Попросил выключить ассистента. Пишешь только ты.',
  'crm.aside.next': 'Следующий ход',
  'crm.aside.askAgent': 'Спросить агента',
  'crm.aside.lastWords': 'Последние слова',
  'crm.aside.tab.soul': 'SOUL',
  'crm.aside.tab.package': 'Правила',
  'crm.aside.tab.plan': 'План',
  'crm.aside.tab.history': 'История',
  'crm.aside.soul.none': 'SOUL ещё не написан.',
  'crm.aside.soul.draft': 'черновик',
  'crm.aside.soul.readAll': 'Читать целиком',
  'crm.aside.soul.cut': 'Показано {shown} из {total} символов',
  'crm.aside.soul.withheld': 'SOUL закрыт: читать его не тебе.',
  'crm.aside.more': 'Ещё',
  'crm.aside.less': 'Свернуть',
  'crm.aside.memory': 'Память',
  'crm.aside.portrait': 'Портрет в подарок',
  'crm.aside.portrait.given': 'подарен',
  'crm.aside.portrait.ready': 'готов — ещё не отправлен',
  'crm.aside.portrait.drawing': 'рисуется',
  'crm.aside.portrait.none': 'ещё нет',
  'crm.aside.gifts': 'Подарки',
  'crm.aside.gift.portrait.give': 'Подарить',
  'crm.aside.gift.portrait.send': 'Отправить',
  'crm.aside.menu': 'Виджеты',
  'crm.aside.widget.moves': 'Ходы',
  'crm.aside.widget.group': 'Группа',
  'crm.aside.widget.content': 'Контент',
  'crm.aside.widget.templates': 'Шаблоны',
  'crm.aside.moves.none': 'Сейчас ходов не предложено.',
  'crm.aside.package.none': 'Пакета нет: правила не записаны.',
  'crm.aside.plan.none': 'Контент-плана пока нет.',
  'crm.aside.note.placeholder': 'Заметка о клиенте…',
  'crm.aside.note.save': 'Сохранить',
  'crm.aside.note.saved': 'Записано в историю',
  'crm.aside.note.failed': 'Не сохранилось',
  'crm.signal.price': 'спрашивал цену',
  'crm.signal.buy': 'хочет купить',
  'crm.signal.service': 'назвал услугу',
  'crm.signal.urgency': 'торопится',
  'crm.signal.objection': 'возражение',
  'crm.move.ownerOnly': 'Клиент выключил ассистента — пишешь сам или никак',
  'crm.move.refused': 'Отказался — ничего не предлагать',
  'crm.move.answer': 'Ждёт нас — сначала ответ, потом продажа',
  'crm.move.answer.ask':
    'Набросай ответ на последнее сообщение {name}. Сначала ответь на его вопрос; без предложения, если он не просил.',
  'crm.move.objection': 'Есть возражение — отработать',
  'crm.move.objection.ask':
    'Какое возражение у {name} и как честно на него ответить? Одно короткое сообщение.',
  'crm.move.close': 'Покупательские слова — предложить сделку',
  'crm.move.close.ask':
    '{name} спрашивает про цену или покупку. Какая наша услуга подходит лучше всего и за сколько? Набросай предложение со ссылкой на оплату.',
  'crm.move.portraitSend': 'Портрет готов — отправить',
  'crm.move.portraitSend.ask':
    'Портрет для {name} готов. Набросай сообщение, с которым его отправить.',
  'crm.move.portraitGive': 'Подарить портрет до любого предложения',
  'crm.move.portraitGive.ask':
    'Подготовь бесплатный портрет для {name}: какой стиль и что написать вместе с ним?',
  'crm.move.discovery': 'Пакета нет — выяснить, что нужно',
  'crm.move.discovery.ask':
    'Дай три вопроса для знакомства с {name} по тому, что он уже написал.',
  'crm.move.topUp': 'Токены на исходе — предложить пополнение',
  'crm.move.topUp.ask':
    'У {name} почти кончились токены. Набросай мягкое предложение пополнить, привязанное к его текущей задаче.',
  'crm.move.nextPlanItem': 'План в работе — следующая единица',
  'crm.move.nextPlanItem.ask':
    'Какой следующий пункт контент-плана {name} и что снимаем или делаем сегодня?',
  'crm.move.buildPlan': 'Оплатил, но плана нет',
  'crm.move.buildPlan.ask':
    'Составь контент-план для {name}: три цели и первые пять единиц.',
  'crm.move.experience': 'ответили {replied} из {used}',
  'crm.move.experienceHint':
    'После этого хода за 7 дней: купили {bought}, отказались {refused}. Ходы, которые работают у ваших клиентов, поднимаются выше.',
  'crm.move.nudge': 'Молчит после нашего сообщения — одно мягкое касание',
  'crm.move.nudge.ask':
    '{name} замолчал после нашего сообщения. Набросай ОДНО мягкое полезное касание — без давления.',
  'crm.move.winback': 'Платил, теперь молчит — вернуть',
  'crm.move.winback.ask': '{name} раньше платил и пропал. С чем его вернуть?',
  'crm.move.later': 'Просил позже — держать дату',
  'crm.move.later.ask': '{name} просил вернуться позже. Когда и с чем?',
  'crm.move.writeSoul': 'SOUL нет — собрать',
  'crm.move.writeSoul.ask':
    'Что мы уже знаем о {name}? Набросай его SOUL по переписке.',
  'crm.move.firstTouch': 'Ещё не писали — первое касание',
  'crm.move.firstTouch.ask':
    'Набросай первое сообщение для {name}: кто мы и одна полезная для него вещь.',
  'crm.auto.title': 'Режим AUTO',
  'crm.auto.off': 'Выключен — каждая карточка ждёт нажатия',
  'crm.auto.offShort': 'выключен',
  'crm.auto.onShort': 'до {until} · осталось {left}/{cap}',
  'crm.auto.stop': 'Выключить',
  'crm.auto.on': 'Включён до {until} · осталось сегодня {left} из {cap}',
  'crm.auto.turnOn': 'Включить AUTO',
  'crm.auto.turnOff': 'Выключить AUTO',
  'crm.auto.unreachable': 'состояние переключателя не прочитано',
  'crm.score.line':
    'За {days} дней: {answered} ответов в твоих чатах, {auto} карточек ушло само, {pressed} отправил ты — {share} без тебя',
  'crm.score.before': 'неделей раньше: ушло {left}, без тебя {share}',
  'crm.score.empty': 'За {days} дней ничего ещё не уходило',
  'crm.auto.scope': 'Кому можно писать',
  'crm.auto.scope.all': 'Всем',
  'crm.auto.scope.chosen': 'Выбранным',
  'crm.auto.chosen.none': 'никто не выбран — значит ничего не уходит',
  'crm.auto.chosen.some': 'выбрано {n}',
  'crm.auto.hint':
    'Подготовленные карточки уходят сами; о каждой отправке приходит отчёт с кнопкой «Выключить».',
  'crm.filter.search': 'Имя, @username или id',
  'crm.filter.segment': 'Сегмент',
  'crm.vip.title': 'В работе',
  'crm.vip.note': 'Оплатившие, с пакетом или с касанием на этой неделе',
  'crm.vip.empty': 'Пока никого нет в работе',
  'crm.waiting.pickAll': 'Отметить для AUTO всех, кто ждёт ({n})',
  'crm.row.auto': 'AUTO',
  'crm.row.drop': 'Удалить из CRM',
  'crm.row.dropAsk': 'Убрать {name} из CRM? Кэш переписки будет стёрт.',
  'crm.row.dropped': 'Убран из CRM',
  'crm.row.restore': 'Вернуть',
  'crm.row.open': 'Открыть',
  'crm.row.more': 'Подробнее и удаление',
  'crm.filter.clear': 'Очистить поиск',
  'crm.clients.searching': 'Ищу по всем контактам…',
  'crm.clients.notFound': 'По запросу «{q}» никого нет',
  'crm.clients.rest': 'Остальные',
  'crm.clients.recent': 'Недавние',
  'crm.client.empty': 'пока пусто',
  'crm.client.profile.title': 'Профиль / SOUL / скилы',
  'crm.client.profile.profile': 'профиль',
  'crm.client.profile.soul': 'SOUL',
  'crm.client.profile.skills': 'скилы',
  'crm.client.profile.updated': 'обновлён',
  'crm.client.plan.title': 'Контент-план',
  'crm.client.plan.progress': 'готово {done} из {total}',
  'crm.client.plan.goal': 'цель',
  'crm.client.story.title': 'Рилс-история',
  'crm.client.story.face': 'лицо',
  'crm.client.story.voice': 'голос',
  'crm.client.story.vip': 'VIP',
  'crm.client.story.topic':
    'Тема — любая. Пусто = следующий пункт плана или новая',
  'crm.client.story.start': 'Сделать рилс',
  'crm.client.story.framesShort': 'кадров: {n} + призыв',
  'crm.client.story.frames': 'Кадры',
  'crm.client.story.frames.less': 'На кадр меньше',
  'crm.client.story.frames.more': 'На кадр больше',
  'crm.client.story.frames.hint': '{n} × лицо в новой обстановке, затем призыв',
  'crm.client.story.board.cta': 'Призыв к действию',
  'crm.client.story.more': 'Настройки: призыв, стиль, концовка',
  'crm.client.story.cta': 'Призыв на последнем кадре',
  'crm.client.story.style': 'Стиль кадров (свет, тон)',
  'crm.client.story.quick': 'Быстрые темы',
  'crm.client.story.toDm': 'Готовый рилс — сразу клиенту в личку',
  'crm.client.story.photo.avatar': 'Фото: аватарка клиента',
  'crm.client.story.photo.own': 'Фото: своё',
  'crm.client.story.photo.avatarSelf': 'Фото: ваша аватарка',
  'crm.client.story.photo.replace': 'Заменить фото',
  'crm.client.story.scene.title': 'Кадр {n}',
  'crm.client.story.scene.open': 'Кадр {n}: выбрать фото',
  'crm.client.story.scene.pick': 'Выберите фото для этого кадра',
  'crm.client.story.scene.option': 'Фото {n}',
  'crm.client.story.scene.upload': 'Загрузить',
  'crm.client.story.scene.back': '↺ Как по умолчанию',
  'crm.client.story.scene.picked': 'Ваш выбор',
  'crm.client.story.scene.default': 'По умолчанию',
  'crm.client.story.scene.hint':
    'Нажмите на кадр, чтобы выбрать фото · аватарок клиента: {n}',
  'crm.client.story.scene.resetAll': '↺ Вернуть аватарки',
  'crm.client.story.photo.reset': '↺ Вернуть аватарку',
  'crm.client.story.photo.uploading': 'Загружаю…',
  'crm.client.story.photo.failed': 'Фото не загрузилось, попробуйте другое',
  'crm.client.story.tips':
    'Агент пишет по правилам сильного рилса: крючок в первые 2 с, одна мысль от проблемы к результату, лицо крупно, один призыв в конце.',
  'crm.client.story.quick.1': 'Мой день в работе',
  'crm.client.story.quick.2': 'Как я помогаю клиентам',
  'crm.client.story.quick.3': 'До и после',
  'crm.client.story.quick.4': 'Почему выбирают меня',
  'crm.client.story.price': 'Около {n} токенов за рилс — с вашего баланса',
  'crm.client.story.gallery': 'Готовые сценарии',
  'crm.client.story.gallery.hint':
    'Нажмите сценарий: его строки, кадры и призыв заполнят поля ниже.',
  'crm.client.story.gallery.lang.ru': 'RU',
  'crm.client.story.gallery.lang.en': 'EN',
  'crm.client.story.gallery.name.hook_studio': 'Хук: мой голос, моя нейросеть',
  'crm.client.story.gallery.price': '≈ {n} токенов',
  'crm.client.story.gallery.noPrice': 'цена при запуске',
  'crm.client.story.gallery.chosen': 'Выбран',
  'crm.client.story.gallery.clear': 'Без сценария',
  'crm.client.story.gallery.line': 'Строка {n}',
  'crm.client.story.starting': 'Запускаю…',
  'crm.client.story.started':
    'Запущен: «{topic}». Придёт тебе в бот через 5–10 минут — проверь и перешли клиенту.',
  'crm.client.story.notStarted': 'не запущен',
  'crm.client.story.link': 'Ссылка клиенту: следующий рилс одним нажатием',
  'crm.client.story.none': 'рилсов ещё нет',
  'crm.client.story.watch': 'смотреть',
  'crm.client.story.state.done': 'готов',
  'crm.client.story.state.running': 'делается',
  'crm.client.story.state.failed': 'не вышел',
  'crm.client.story.palette': 'Концовка рилса',
  'crm.client.story.palette.none': 'концовки нет — рилс закончится стоп-кадром',
  'crm.client.story.field.bg': 'фон',
  'crm.client.story.field.title': 'призыв',
  'crm.client.story.field.text': 'текст',
  'crm.client.story.field.accent': 'кнопка',
  'crm.client.story.field.button': 'строка кнопки',
  'crm.client.story.from.kept': 'палитра клиента',
  'crm.client.story.from.profile': 'профиль',
  'crm.client.story.from.default': 'по умолчанию',
  'crm.client.story.kept':
    'Палитра сохранена клиенту: каждый следующий рилс — в ней',
  'crm.client.story.edit': 'Изменить палитру',
  'crm.client.story.check': 'Проверить (бесплатно)',
  'crm.client.story.checking': 'Проверяю…',
  'crm.client.story.readable': 'Читается',
  'crm.client.story.fix': 'Читается так:',
  'crm.client.story.take': 'Взять',
  'crm.client.story.fixPalette': 'Или её же цвет:',
  'crm.client.story.fixBg': 'Или фон:',
  'crm.client.story.keep': 'Запомнить клиенту',
  'crm.client.story.clear': 'Снять палитру',
  'crm.client.story.checkFirst':
    'Сначала проверьте: запомнить можно только проверенную палитру',
  'story.title': 'Мои рилсы',
  'story.toChat': 'Спросить агента',
  'story.lead':
    'Три сцены с вашим лицом — каждая в новой обстановке, вашим голосом, около 15 секунд, в конце — ваш призыв. Готовый рилс придёт в бот через 5–10 минут.',
  'story.face': 'ваше лицо',
  'story.voice': 'ваш голос',
  'story.next': 'Следующая тема по вашему плану: «{topic}»',
  'story.topic': 'Тема — любая. Пусто = следующая из вашего плана',
  'story.price': 'Около {n} токенов за рилс',
  'story.gift': 'Ваши рилсы — подарок: их оплачивает владелец',
  'story.make': 'Сделать рилс',
  'story.making': 'Запускаю…',
  'story.started':
    'Запущен: «{topic}». Рилс придёт в ваш бот через 5–10 минут.',
  'story.notStarted': 'Не запущен',
  'story.mine': 'Мои рилсы',
  'story.none': 'Рилсов ещё нет — первый в одно нажатие',
  'story.unreachable': 'Не удалось загрузить ваши рилсы',
  'crm.client.duets.title': 'Дуэты',
  'crm.client.duets.none': 'прогонов ещё нет',
  'crm.client.duets.paid': 'платных вызовов',
  'crm.client.duets.media': 'медиа отправлено',
  'crm.client.duets.turns': 'ходов',
  'crm.client.duets.violations': 'нарушений',
  'crm.client.duets.voice': 'голосовых флагов',
  'crm.client.duets.coverage': 'покрытие',
  'crm.client.duets.dry': 'сухой прогон',
  'crm.client.duets.start': 'Запустить дуэт',
  'crm.client.duets.starting': 'Запускаю…',
  'crm.client.duets.confirm':
    'Сухой прогон выключен: агент отправит НАСТОЯЩИЕ сообщения этому клиенту в Telegram. Всё равно запустить?',
  'crm.client.duets.confirmYes': 'Да, отправлять по-настоящему',
  'crm.client.duets.confirmNo': 'Отмена',
  'crm.client.duets.started': 'дуэт {id} запущен · {state}',
  'crm.client.duets.notStarted': 'не запущен',
  'crm.client.duets.error': 'не удалось запустить',
  'crm.client.duets.lines': 'реплик',
  'crm.client.duets.state.done': 'завершён',
  'crm.client.duets.state.running': 'идёт',
  'crm.client.duets.state.failed': 'упал',
  'crm.client.duets.state.lost': 'потерян',
  'crm.client.touches.title': 'Касания и стадия',
  'crm.client.touches.stage': 'стадия',
  'crm.client.touches.none': 'касаний не записано',
  'crm.client.media.title': 'Медиа',
  'crm.client.media.none': 'файлами не обменивались',
  'crm.client.media.ours': 'наше',
  'crm.client.media.theirs': 'его',
  'crm.client.messages.title': 'Последние сообщения',
  'crm.client.messages.none': 'сообщений пока нет',
  'crm.client.messages.waitingOnUs': 'ждёт нас',
  'crm.client.messages.us': 'мы',
  'crm.client.messages.them': 'клиент',
  'crm.client.chat.title': 'Разговор о клиенте {id}',
  'chat.threads.label': 'Разговоры',
  'chat.team.label': 'Ваша команда агентов',
  'chat.team.hire': 'Позвать в команду: {name}',
  'chat.threads.agent': 'Агент',
  'chat.threads.all': 'Все',
  'chat.threads.allTitle': 'Все клиенты: поиск и страницы',
  'crm.client.chat.back': 'К клиенту',
  'crm.client.chat.welcome':
    'Это разговор о клиенте {id}. Я уже держу его профиль, план и последние сообщения — спроси, что делать дальше.',

  // cyrillic-ok: UI dictionary, Russian half
  'connect.title': 'Подключить Telegram',
  'connect.lead':
    'Ассистент работает с вашей перепиской: читает её, готовит ответы и отправляет только то, что вы подтвердили.',
  'connect.can.read': 'Читает ваши диалоги, контакты и историю сообщений.',
  'connect.can.write': 'Пишет кому-либо только после вашего подтверждения.',
  'connect.can.secret':
    'Код и пароль двухфакторной защиты не сохраняются — они уходят в Telegram.',
  'connect.can.phone':
    'Номер сохраняется, чтобы не вводить его снова; при отключении удаляется.',
  'connect.can.off': 'Отключить можно здесь же, в одно нажатие.',
  'connect.step': 'Шаг {n} из {total}',
  'connect.back': 'Назад',
  'connect.phone.title': 'Ваш номер телефона',
  'connect.phone.hint': 'Тот, на который зарегистрирован ваш Telegram.',
  'connect.phone.fromTelegram': 'Номер из Telegram — можно исправить',
  'connect.phone.go': 'Получить код',
  'connect.phone.going': 'Отправляю код…',
  'connect.code.title': 'Введите код',
  'connect.code.viaApp':
    'Telegram прислал код сообщением — ищите чат «Telegram»',
  'connect.code.appHint':
    'Он приходит только на устройства, где этот номер уже вошёл в Telegram. Другой аккаунт на этом телефоне его не получит.',
  'connect.code.openChat': 'Открыть чат «Telegram»',
  'connect.code.openChatHint':
    'Этот экран вас подождёт: прочитайте код там, вернитесь и введите его.',
  'connect.code.viaSms': 'Код отправлен вам по SMS',
  'connect.code.viaCall': 'Telegram звонит вам — голос продиктует код',
  'connect.code.viaMissedCall':
    'Telegram позвонит и сбросит — код в последних цифрах номера, с которого звонили',
  'connect.code.viaEmail':
    'Telegram отправил код на вашу почту для входа {email}',
  'connect.code.viaEmailSetup':
    'Telegram не отправил код: он просит сначала задать почту для входа. В Telegram откройте Настройки → Конфиденциальность → Почта для входа, затем вернитесь сюда.',
  'connect.code.viaFragment':
    'Код лежит на fragment.com — войдите там кошельком, которому принадлежит этот номер',
  'connect.code.viaUnknown':
    'Telegram отправил код, но не сказал как — проверьте приложение Telegram и SMS',
  'connect.code.to': 'на {phone}',
  'connect.code.change': 'Изменить номер',
  'connect.code.label': 'Код из Telegram',
  'connect.code.warn': 'Не пересылайте этот код никому, включая нас.',
  'connect.code.go': 'Подтвердить',
  'connect.code.going': 'Проверяю…',
  'connect.code.resend': 'Запросить новый код',
  'connect.code.resendIn': 'Новый код можно запросить через {sec} с',
  'connect.code.useQr': 'Код не приходит? Подключите по QR-коду',
  'connect.qr.offer': 'Подключить по QR-коду',
  'connect.qr.offerHint':
    'Без номера и без кода: вход подтверждается в вашем Telegram. Нужен второй экран.',
  'connect.qr.title': 'Отсканируйте телефоном',
  'connect.qr.alt': 'QR-код для подключения вашего Telegram',
  'connect.qr.step1':
    'На телефоне откройте Telegram → Настройки → Устройства → Подключить устройство.',
  'connect.qr.step2': 'Наведите камеру на этот код.',
  'connect.qr.step3': 'Подтвердите вход в Telegram. Этот экран продолжит сам.',
  'connect.qr.secondScreen':
    'Код должен быть на другом экране, не на том телефоне, которым сканируют. Если это тот самый телефон, откройте app.t27.ai на компьютере или этого бота в Telegram Desktop.',
  'connect.qr.openHere': 'Подтвердить на этом телефоне',
  'connect.qr.waiting': 'Жду сканирования…',
  'connect.done.account': 'Подключён аккаунт: {name}',
  'connect.code.noOtherWay':
    'У Telegram нет другого способа доставить код на этот номер. Откройте Telegram на устройстве, где этот номер уже вошёл, или вернитесь и проверьте номер.',
  'connect.pass.title': 'Пароль двухфакторной защиты',
  'connect.pass.hint':
    'У вас включена двухфакторная защита. Пароль не сохраняется.',
  'connect.pass.label': 'Пароль',
  'connect.pass.go': 'Войти',
  'connect.pass.going': 'Проверяю…',
  'connect.done.title': 'Telegram подключён',
  'connect.done.body':
    'Ассистент видит ваши диалоги и контакты и может искать по переписке. Он ничего не отправляет от вашего имени без вашего подтверждения.',
  'connect.done.off': 'Отключить',

  // Header
  'nav.features': 'Возможности',
  'nav.pricing': 'Цены',
  'nav.docs': 'Документация',
  'nav.getStarted': 'Начать',

  // Hero
  // CRM console entry, own profile only (components/Profile/CrmCard.tsx)
  'bots.card.title': 'Мои боты',
  'bots.card.alive': 'отвечает',
  'bots.card.down': 'не отвечает',
  'bots.card.queue': 'отвечает, {n} сообщений ждут разбора',
  'crm.card.title': 'Клиенты и план',
  'crm.card.note':
    'Кто написал и ждёт, кто горячий, контент-план и задачи запуска.',
  'crm.card.open': 'Открыть CRM',
  'story.card.title': 'Мои рилсы-истории',
  'story.card.note':
    'Моё лицо, мой голос, любая тема: рилс одним нажатием, когда обе половины готовы.',
  'story.card.open': 'Открыть рилсы',
  'story.card.recent': 'Последние рилсы',
  'story.watch': 'Смотреть рилс: {topic}',
  'plan.reel.make': 'Рилс',
  'plan.reel.making': 'делается…',
  'plan.reel.trial':
    'Рилс по карточке: твоё лицо, твой голос, шаблон рилса-истории. Первый — пробный: {scenes} сцена · {price}',
  'plan.reel.full':
    'Рилс по карточке: твоё лицо, твой голос, шаблон рилса-истории. {scenes} сцены · {price}',
  'plan.reel.tokens': '{n} ток.',
  'plan.reel.noCharge': 'без списания',
  'plan.reel.started': 'Делаю «{topic}»: 5–10 минут, придёт в бот',
  'plan.reel.refused': 'Не начат: {why}',
  'plan.course.add': '+ Курс t27',
  'plan.course.added': 'Курс в плане: новых карточек {n}',
  'plan.course.refused': 'Курс не добавлен: {why}',
  'clone.networks.title': 'Сети моего клона',
  'clone.networks.note':
    'Где ваш браузер уже вошёл — по его входам. Пароли не видит никто, даже агент.',
  'clone.networks.count': 'подключено: {n}',
  'clone.networks.in': 'вошёл',
  'clone.networks.out': 'не подключена',
  'clone.networks.unknown': 'откройте, чтобы проверить',
  'clone.networks.off':
    'Браузер выключен — его входы не прочитать. Откройте его и загляните снова.',
  'clone.networks.ask':
    'Чтобы подключить остальные, скажите агенту: «подключи мои сети». Пароли вводите вы сами.',
  'clone.networks.open': 'Открыть браузер',
  'meta.card.title': 'Threads, Instagram, Facebook, LinkedIn, X через API',
  'meta.card.note':
    'Подключите каждую сеть один раз через её собственный вход — и блог будет публиковаться там через API, с номером поста как квитанцией. Токен остаётся на сервере.',
  'meta.card.connect': 'Подключить',
  'meta.card.again': 'Переподключить',
  'meta.card.out': 'не подключено',
  'meta.card.noApp': 'приложение на сервере ещё не задано',
  'meta.card.days': 'осталось дней: {n}',
  'meta.card.soon': 'LinkedIn закончится через {n} дн. — переподключите',
  'meta.card.renews': 'продлевается сам',
  'meta.card.waiting': 'Ждём подтверждения от {name} — строка обновится сама',
  'tri.wallet.title': 'Кошелёк TRI',
  'tri.wallet.note':
    'Куда приходят ваши TRI, во всех сетях, где у вас есть кошелёк: TON, EVM (Ethereum, Base, BNB Chain, Polygon, Arbitrum и остальные), Solana и TRON. Каждый адрес подтверждён подписью самого кошелька. Сейчас TRI выплачиваются только в тестовой сети TON; в остальные сети они придут, когда заработает мост.',
  'tri.wallet.bind': 'Привязать TON-кошелёк',
  'tri.wallet.rebind': 'Привязать другой TON-кошелёк',
  'tri.wallet.unbind': 'Отвязать',
  'tri.wallet.testnet': 'TON testnet',
  'tri.wallet.err.elsewhere':
    'Этот кошелёк уже привязан к другому аккаунту. Сначала отвяжите его там.',
  'tri.wallet.err.expired': 'Запрос устарел. Нажмите «привязать» ещё раз.',
  'tri.wallet.err.domain':
    'Кошелёк подписал запрос для другого сайта. Откройте app.t27.ai и попробуйте снова.',
  'tri.wallet.err.workchain':
    'Привязать можно только обычный кошелёк (workchain 0).',
  'tri.wallet.err.signin': 'Войдите через Telegram, чтобы привязать кошелёк.',
  'tri.wallet.err.busy':
    'Слишком много открытых запросов. Подождите несколько минут.',
  'tri.wallet.err.noproof':
    'Кошелёк подключился, но не подписал подтверждение, поэтому ничего не привязано.',
  'tri.wallet.err.generic': 'Не удалось привязать кошелёк. Попробуйте ещё раз.',
  'tri.wallet.err.signature':
    'Подпись не совпала с адресом. Подпишите ещё раз в том же кошельке.',
  'tri.wallet.err.proposal': 'Подтверждать уже нечего. Начните заново.',
  'tri.wallet.chain.evm': 'EVM, все EVM-сети',
  'tri.wallet.bind.evm': 'Привязать EVM-кошелёк',
  'tri.wallet.bind.solana': 'Привязать Solana-кошелёк',
  'tri.wallet.bind.tron': 'Привязать TRON-кошелёк',
  'tri.wallet.paid': 'Сюда приходят TRI',
  'tri.wallet.bridge': 'TRI придут сюда, когда заработает мост',
  'tri.wallet.open.note':
    'Внутри Telegram нет {chain}-кошелька. Откройте страницу в приложении кошелька, подпишите там, затем вернитесь сюда и подтвердите.',
  'tri.wallet.open.copy': 'Скопировать ссылку',
  'tri.wallet.open.copied': 'Скопировано',
  'tri.wallet.open.waiting': 'Ждём подпись кошелька — строка обновится сама',
  'tri.wallet.proposal': '{chain}-кошелёк подписал: {address}',
  'tri.wallet.proposal.confirm': 'Да, это мой кошелёк',
  'tri.wallet.proposal.note': 'Не ваш? Не подтверждайте: запрос истечёт сам.',
  'tri.bind.title': 'Привязать {chain}-кошелёк к TRI',
  'tri.bind.note':
    'Подпись не двигает монеты и не даёт права тратить. Кошелёк покажет точный текст до подписи.',
  'tri.bind.sign': 'Подключить и подписать',
  'tri.bind.done':
    'Подписано. Вернитесь в Telegram и нажмите «Да, это мой кошелёк».',
  'tri.bind.nowallet':
    'В этом браузере нет {chain}-кошелька. Откройте эту страницу в браузере приложения кошелька.',
  'tri.bind.broken': 'Ссылка неполная. Начните заново из профиля.',
  'tri.claim.title': 'TRI за принятые спеки',
  'tri.claim.status':
    'Только тестовая сеть TON. V1, кворум подписантов, НЕ trustless: независимые аттесторы проверяют каждую спеку и подписывают выпуск; отправляет его ваш кошелёк и платит газ.',
  'tri.claim.github.why':
    'Привяжите GitHub-аккаунт, на который засчитаны ваши принятые .t27-спеки.',
  'tri.claim.github.link': 'Привязать GitHub',
  'tri.claim.github.enter':
    'Откройте страницу ниже, войдите в GitHub и введите этот код:',
  'tri.claim.github.as': 'GitHub: @{login}',
  'tri.claim.github.unlink': 'Отвязать',
  'tri.claim.needWallet':
    'Чтобы вывести, привяжите выше TON-кошелёк тестовой сети.',
  'tri.claim.all': 'Вывести всё ({n})',
  'tri.claim.all.note':
    'Каждая спека несёт минтеру 0,1 TON тестовой сети, всего около {ton} TON; лишнее минтер возвращает. Кошелёк спросит один раз на пачку.',
  'tri.claim.all.progress': 'Отправлено {done} из {total}',
  'tri.claim.empty': 'На этот аккаунт пока не засчитано ни одной спеки.',
  'tri.claim.withdraw': 'Вывести',
  'tri.claim.working': 'Ждём кошелёк…',
  'tri.claim.sent': 'Отправлено',
  'tri.claim.sentNote':
    'Отправлено с вашего кошелька. Минтер начислит TRI в течение минуты; неизрасходованные TON вернутся.',
  'tri.claim.err.github': 'Сначала привяжите GitHub.',
  'tri.claim.err.wallet': 'Сначала привяжите TON-кошелёк тестовой сети.',
  'tri.claim.err.notyours': 'Эта спека засчитана другому GitHub-аккаунту.',
  'tri.claim.err.minted': 'За эту спеку TRI уже выпущены.',
  'tri.claim.err.notmerged':
    'Аттесторы не нашли эту спеку в смёрженном pull request.',
  'tri.claim.err.revoked': 'Принятие этой спеки отозвано.',
  'tri.claim.err.denied':
    'Доступ в GitHub не подтверждён, ничего не привязано.',
  'tri.claim.err.expired': 'Код устарел. Нажмите «Привязать GitHub» ещё раз.',
  'tri.claim.err.unavailable':
    'Ответило недостаточно аттесторов. Попробуйте через несколько минут.',
  'tri.claim.err.generic': 'Что-то пошло не так. Попробуйте ещё раз.',
  'chat.agentSkills.on': 'Навыки подключены: {own} · и общих: {general}',
  'chat.agentSkills.none':
    'Ваших правил для него пока нет: напишите правило ниже — оно подключится со следующего сообщения (сохранится как «{prefix}: …»).',
  'agents.dash.market': 'Все агенты',
  'agents.dash.switch': 'Сменить агента',
  'agents.dash.clientsTitle': 'С вашими клиентами',
  'agents.dash.clientRow': 'Клиент {id} · ходов: {n} — позвать снова →',
  'agents.dash.noClients':
    'Пока не звали к клиенту: откройте чат клиента и выберите его в строке «Специалист».',
  'agents.dash.face.make':
    'Сделать аватар из моего фото (GPT Image 2.5, 12 токенов)',
  'agents.dash.face.drawing': 'Рисую…',
  'chat.specialist.dashboard': 'Дашборд',
  'chat.templates.reel': 'Повторить мой рилс по шаблону',
  'chat.templates.photo': 'Нейро-фото по моему шаблону',
  'chat.templates.gift': 'Снова подарок клиенту',
  'chat.templates.reply': 'Повторить мой отклик по шаблону',
  'chat.templates.recruiters': 'Кто ждёт моего ответа',
  'chat.templates.demand': 'Повторить анализ спроса',
  'chat.templates.hook': 'Повторить мой лучший хук',
  'chat.templates.claim': 'Проверить по моему чек-листу',
  'chat.templates.build': 'Повторить маршрут сборки',
  'chat.templates.module': 'Модуль по моему шаблону',
  'chat.templates.fix': 'Повторить мой рецепт фикса',
  'chat.agentAside.label': 'Панель агента',
  'chat.agentAside.open': 'Панель',
  'chat.agentAside.clients': 'Клиенты этого агента',
  'chat.agentAside.noClients': 'Через этого агента с клиентами ещё не работали',
  'chat.agentAside.dash': 'Полный дашборд',
  'agents.dash.status.live': 'работает',
  'agents.dash.status.training': 'учится',
  'agents.dash.status.earned': 'нанимается по доказательствам',
  'agents.dash.check': 'Ежедневная проверка',
  'agents.dash.bench': 'Рабочий стол',
  'agents.dash.bench.tool': 'Запускает {tool}',
  'agents.dash.bench.ran': 'последняя проверка это прогнала ✓',
  'agents.dash.bench.notRan': 'последняя проверка этого не прогоняла',
  'agents.dash.bench.repo': 'Репозиторий: {repo}',
  'agents.dash.passed': 'Прошёл на реальном аккаунте · {day}',
  'agents.dash.failed': 'Последняя проверка не пройдена · {day} · {codes}',
  'agents.dash.streak':
    'Проверок подряд: {n} из {of} — найм откроется на {of}-й',
  'agents.dash.tools': 'Инструменты: {tools}',
  'agents.dash.noCheck':
    'Ещё не проверялся: первый ежедневный прогон появится здесь.',
  'agents.dash.skills': 'Навыки и ваши правила',
  'agents.dash.recent': 'Последняя работа',
  'agents.dash.noWork': 'В его чате пока пусто.',
  'agents.dash.promises': 'Чего он никогда не делает',
  'agents.dash.open': 'Открыть его чат',
  'agents.dash.wait': 'Откроется после проверок',
  'agents.dash.clients': 'Позвать к клиенту →',
  'chat.agentSkills.builtin': 'Умеет: {skills}',
  'crm.client.helper.label': 'Специалист:',
  'crm.client.helper.none': 'Ассистент',
  'crm.traffic.title': 'Откуда люди',
  'crm.traffic.per100': ' · {n} запусков на 100 переходов',
  'crm.traffic.days': '{n} дн.',
  'crm.traffic.row': 'переходов: {visits} · запусков бота: {starts}',
  'crm.traffic.total':
    'Всего: переходов {visits}, запусков бота {starts}. Только счётчики: кто за числом — неизвестно.',
  'crm.traffic.empty':
    'Помеченных переходов пока нет. Каждая ссылка, которую публикуют агенты, несёт свой канал — первый переход появится здесь.',
  'crm.revenue.title': 'Выручка',
  'crm.revenue.total': '★ за всё время',
  'crm.revenue.last30': '★ за 30 дней',
  'crm.revenue.paying': 'Платящих клиентов',
  'crm.revenue.ltv': '★ на платящего клиента',
  'crm.revenue.top': 'Лучшие клиенты',
  'crm.revenue.stars': '{n} ★',
  'crm.revenue.none': 'Покупок от ваших клиентов пока нет.',
  'crm.social.title': 'Соцсети',
  'crm.social.connected': 'подключено',
  'crm.social.expired': 'токен истёк: переподключите',
  'crm.social.noApp': 'на сервере нет ключей приложения',
  'crm.social.off': 'не подключено',
  'crm.social.days': 'осталось {n} дн.',
  'crm.social.connect': 'Подключить соцсети',
  'crm.social.hint':
    'Агент публикует только в подключённые сети и только после вашего «Разрешить».',
  'chat.agentSkills.add.placeholder':
    'Правило для него, например «отвечай коротко, с цифрами»',
  'chat.agentSkills.add.button': 'Добавить',
  'chat.agentSkills.add.saved': 'Подключено: {name}',
  'chat.agentSkills.add.failed': 'Не сохранилось: {reason}',

  'hero.badge': 'AGI-игра',
  'hero.title': 'AGI-игра, которую строят цифровые двойники реальных людей',
  'hero.subtitle':
    'Двойник — это вы: ваше лицо, ваш голос, ваша манера говорить. Он делает картинки, видео и речь, отвечает за вас и остаётся вами, когда вас нет рядом. Игра идёт открыто — видно, что делается, что проверено и чем измерено.',
  'cta.try': 'Попробовать',
  'cta.demo': 'Смотреть демо',
  'cta.createReel': 'Создать первый рилс',
  'hero.stat.creators': 'Креаторов',
  'hero.stat.reels': 'Рилсов создано',
  'hero.stat.minUnit': 'мин',
  'hero.stat.avgTime': 'Среднее время создания',
  'hero.stat.views': 'Просмотров',
  'hero.video.createdWith': 'Создано в Trinity S³AI',
  'hero.trust.label': 'Делись на любимых платформах',

  // Feed Preview
  'feedPreview.badge': 'Сообщество',
  'feedPreview.title': 'Смотри ленту креаторов',
  'feedPreview.subtitle':
    'Смотри, лайкай и вдохновляйся лучшими рилсами нашего сообщества',
  'feedPreview.cta': 'Смотреть ленту',

  // Features
  'features.badge': 'Платформа',
  'features.title': 'Всё для создания рилс',
  'features.subtitle': 'От идеи до вирусного видео в несколько кликов',
  'features.reels.title': 'AI Рилс Создатель',
  'features.reels.desc':
    'Опиши идею — получи сценарий, видео и озвучку за 2 минуты',
  'features.feed.title': 'Лента креаторов',
  'features.feed.desc':
    'Смотри, лайкай и вдохновляйся лучшими рилсами сообщества',
  'features.avatars.title': 'Говорящие аватары',
  'features.avatars.desc':
    'Создай цифрового двойника, который говорит твоим голосом',
  'features.analytics.title': 'Аналитика',
  'features.analytics.desc':
    'Отслеживай охваты, вовлечённость и рост аудитории',

  // Creator Showcase
  'creatorShowcase.badge': 'Креаторы',
  'creatorShowcase.title': 'Присоединяйся к топ-креаторам',
  'creatorShowcase.subtitle':
    'Тысячи креаторов уже зарабатывают с Trinity S³AI',
  'creatorShowcase.followers': 'Подписчики',
  'creatorShowcase.reels': 'Рилсы',
  'creatorShowcase.quote1':
    'Trinity S³AI изменил мой контент. Теперь я делаю 5 рилсов в день!',
  'creatorShowcase.quote2':
    'AI-аватары просто невероятные. Моя аудитория в восторге.',
  'creatorShowcase.quote3':
    'Наконец инструмент, который делает профессиональное видео доступным всем.',

  // Testimonials
  'testimonials.badge': 'Отзывы',
  'testimonials.title': 'Что говорят пользователи',
  'testimonials.subtitle': 'Реальные отзывы от настоящих креаторов',
  'testimonials.role1': 'Контент-креатор',
  'testimonials.role2': 'Маркетинг-менеджер',
  'testimonials.role3': 'Блогер',
  'testimonials.role4': 'SMM-специалист',
  'testimonials.quote1':
    'Раньше я тратила часы на монтаж. Теперь создаю рилс за 2 минуты. Это меняет всё!',
  'testimonials.quote2':
    'Продуктивность нашей команды выросла втрое. Trinity S³AI экономит время и бюджет.',
  'testimonials.quote3':
    'AI-аватары выглядят так реалистично! Мои подписчики не могут отличить.',
  'testimonials.quote4':
    'Простой интерфейс, мощный результат. Рекомендую всем, кто создаёт контент.',

  // Integrations
  'integrations.title': 'На базе лучших AI',
  'integrations.subtitle':
    'Интеграция с лучшими AI сервисами на одной платформе',

  // How it Works
  'howItWorks.badge': 'Просто',
  'howItWorks.title': 'Как это работает',
  'howItWorks.subtitle': 'От идеи до готового рилса за 3 простых шага',
  'howItWorks.step1.title': 'Опиши идею',
  'howItWorks.step1.desc': 'Расскажи, что хочешь создать. AI напишет сценарий.',
  'howItWorks.step2.title': 'Выбери стиль',
  'howItWorks.step2.desc':
    'Подбери аватар, голос, музыку и визуальный стиль рилса.',
  'howItWorks.step3.title': 'Публикуй',
  'howItWorks.step3.desc':
    'Делись в Instagram, TikTok, YouTube или ленте Trinity S³AI.',

  // Pricing
  'pricing.badge': 'Цены',
  'pricing.title': 'Плати за то, что сделал',
  'pricing.subtitle':
    'Никаких тарифов и подписок: пополняешь баланс токенами и тратишь его',
  'pricing.pro.popular': 'Популярный',
  'pricing.pack.name': '{n} токенов',
  'pricing.pack.period': 'звёздами Telegram',
  'pricing.pack.cta': 'Пополнить',
  'pricing.tokens.feature1': 'Картинки, озвучка, видео, сборка рилса',
  'pricing.tokens.feature2': 'Один баланс на всё, без мест и участников',
  'pricing.tokens.feature3': 'Цена каждого действия видна до нажатия',
  'pricing.tokens.feature4':
    'Неистраченные токены сгорают через 30 дней; напомним за 7, 3 и 1 день',
  'pricing.tokens.note':
    'Первые токены — при входе, без карты. Счёт на любое количество выпишет агент в боте.',

  // Errors
  'errors.title': 'Что-то пошло не так',
  'errors.subtitle': 'Произошла непредвиденная ошибка',
  'errors.tryAgain': 'Попробовать снова',
  'errors.reload': 'Перезагрузить страницу',
  'errors.clearAndReload': 'Очистить данные и перезагрузить',
  'errors.showDetails': 'Показать детали ошибки',
  'errors.support': 'Если проблема сохраняется, обратитесь в поддержку',
  'error.panel_crashed': 'Ошибка панели',
  'error.panel_desc':
    'Эта панель столкнулась с ошибкой. Попробуйте перезагрузить.',
  'error.retry': 'Повторить',

  // Accessibility
  'a11y.skipToContent': 'Перейти к основному содержимому',

  // Newsletter
  'newsletter.title': 'Будьте в курсе',
  'newsletter.subtitle':
    'Получайте советы по созданию видео с ИИ и обновления продукта',
  'newsletter.placeholder': 'Введите email',
  'newsletter.subscribe': 'Подписаться',
  'newsletter.success': 'Спасибо за подписку!',
  'newsletter.error': 'Ошибка подписки. Попробуйте ещё раз.',
  'newsletter.invalidEmail': 'Введите корректный email адрес',

  // Footer
  'footer.tagline': 'Соцсеть для создания рилсов с AI',
  'footer.product': 'Продукт',
  'footer.features': 'Возможности',
  'footer.pricing': 'Цены',
  'footer.feed': 'Лента',
  'footer.company': 'Компания',
  'footer.about': 'О нас',
  'footer.blog': 'Блог',
  'footer.careers': 'Карьера',
  'footer.support': 'Поддержка',
  'footer.docs': 'Документация',
  'footer.help': 'Центр помощи',
  'footer.contact': 'Контакты',
  'footer.legal': 'Правовая информация',
  'footer.privacy': 'Политика конфиденциальности',
  'footer.terms': 'Условия использования',
  'footer.rights': 'Все права защищены.',

  // Editor Header
  'editor.export': 'Экспорт',
  'editor.exporting': 'Рендеринг...',
  'editor.settings': 'Настройки',
  'editor.save': 'Сохранить проект',
  'editor.saveTemplate': 'Сохранить как шаблон',
  'editor.load': 'Загрузить проект',
  'editor.reset': 'Сбросить настройки',
  'editor.undo': 'Отменить',
  'editor.redo': 'Повторить',
  'editor.projectName': 'Название проекта',
  'editor.history': 'История',
  'editor.fileOps': 'Операции с файлами',

  // Settings Modal
  'settings.title': 'Настройки',
  'settings.export': 'Экспорт',
  'settings.codec': 'Кодек',
  'settings.quality': 'Качество',
  'settings.shortcuts': 'Горячие клавиши',
  'settings.project': 'Проект',
  'settings.name': 'Название',
  'settings.resolution': 'Разрешение',
  'settings.fps': 'FPS',
  'settings.duration': 'Длительность',
  'settings.connections': 'Соцсети',
  'settings.notConnected': 'Не подключено',
  'settings.connect': 'Подключить',
  'settings.disconnect': 'Отключить',

  // Dialogs
  'dialog.reset.title': 'Сбросить настройки?',
  'dialog.reset.text':
    'Все изменения будут потеряны. Таймлайн, ассеты и настройки будут восстановлены к исходному состоянию.',
  'dialog.reset.warning': 'Это действие нельзя отменить.',
  'dialog.cancel': 'Отмена',
  'dialog.reset': 'Сбросить',
  'dialog.exportAnyway': 'Экспортировать',

  // Blob Warning
  'blob.title': 'Обнаружены локальные файлы',
  'blob.text':
    'Следующие файлы хранятся локально и будут пропущены при экспорте:',
  'blob.hint':
    'Чтобы включить эти файлы, удалите их и загрузите заново. Они будут сохранены в облаке.',
  'blob.criticalTitle': 'Невозможно экспортировать',
  'blob.criticalText':
    'Следующие обязательные файлы хранятся локально и недоступны серверу рендеринга:',
  'blob.criticalHint':
    'Сначала загрузите lipsync видео в облако. Откройте панель Assets, удалите локальный файл и загрузите его заново.',
  'dialog.ok': 'OK',

  // Login Modal
  'login.title': 'Войдите через Telegram',
  'login.exportTitle': 'Войдите для экспорта',
  'login.generateTitle': 'Войдите, чтобы сгенерировать',
  'login.rendersBody':
    'Войдите через Telegram — первые три видеорендера бесплатны.',
  'login.generateBody':
    'Войдите через Telegram — генерация идёт на вашем аккаунте и балансе.',
  'login.followTitle': 'Войдите, чтобы подписаться',
  'login.followBody': 'Для подписок нужен аккаунт. Telegram подходит.',
  'login.boardTitle': 'Вход на вашу доску',
  'login.boardBody':
    'Войдите через Telegram — доска откроется под вашим именем: ваши клиенты и ваши задачи.',
  'login.chatTitle': 'Войдите, чтобы поговорить с агентом',
  'login.chatBody':
    'Агент отвечает тем, кого знает. Войдите через Telegram — переписка бесплатна.',
  'login.tgSignedTitle': 'Вы уже вошли',
  'login.tgSignedBody':
    'Telegram уже определил вас — отдельного входа внутри мини-аппа не существует.',
  'login.tgContinue': 'Продолжить',
  'templates.canons': 'Шаблоны сервера',
  'templates.noneOnServer': 'На сервере пока нет шаблонов, готовых к рендеру.',
  'common.close': 'Закрыть',
  'common.loading': 'Загрузка...',
  'login.tgUnsignedTitle': 'Откройте приложение кнопкой меню',
  'login.tgUnsignedBody':
    'Этот запуск не несёт подписанных данных, и сервер не может подтвердить, кто вы. Откройте приложение через кнопку меню бота или инлайн-кнопку — и всё заработает.',
  'login.subtitle': 'Один вход — студия, ваши клиенты и доска.',
  'embed.guest.title': 'Этот экран работает в приложении',
  'embed.guest.body':
    'Здесь, в игре, вы гость, а этому экрану нужен ваш аккаунт. Откройте его на app.t27.ai и войдите там через Telegram.',
  'embed.guest.open': 'Открыть в приложении',
  'embed.guest.bodyBoard':
    'Этому экрану нужен ваш аккаунт. Войдите через Telegram — и вы сразу вернётесь сюда.',
  'embed.guest.signIn': 'Войти через Telegram',
  'login.button': 'Войти',
  'login.openFeed': 'Открыть ленту',
  'login.noNameTitle': 'Профиль открывается по имени',
  'login.noNameBody':
    'Мы вас узнали, но у вашего аккаунта Telegram нет @имени, а страница профиля живёт по нему. Задайте имя в Telegram: «Настройки», «Имя пользователя», и вернитесь сюда.',
  'login.buttonFull': 'Войти через Telegram',
  'login.opensInTelegram':
    'Открываю @{bot} в Telegram: нажмите «Старт», затем кнопку',

  // Quota
  'quota.unlimited': 'Безлимит',
  'quota.left': 'осталось',
  'quota.free': 'бесплатно',

  // Properties Panel
  'props.properties': 'Свойства',
  'props.batchEdit': 'Групповое редактирование',
  'props.items': 'элементов',
  'props.adjustDuration': 'Изменить длительность',
  'props.makeSameDuration': 'Сделать одинаковыми',
  'props.setsAllToShortest': 'Установить минимальную',
  'props.selectionInfo': 'Информация о выборке',
  'props.content': 'Контент',
  'props.style': 'Стиль',
  'props.fontSize': 'Размер шрифта',
  'props.color': 'Цвет',
  'props.weight': 'Насыщенность',
  'props.align': 'Выравнивание',
  'props.left': 'Слева',
  'props.center': 'По центру',
  'props.right': 'Справа',
  'props.position': 'Позиция',
  'props.rotation': 'Поворот',
  'props.opacity': 'Прозрачность',
  'props.timing': 'Тайминг',
  'props.start': 'Начало',
  'props.duration': 'Длительность',
  'props.media': 'Медиа',
  'props.lipsyncVideo': 'Lipsync видео',
  'props.coverImage': 'Обложка',
  'props.backgroundMusic': 'Фоновая музыка',
  'props.effects': 'Эффекты',
  'props.musicVolume': 'Громкость музыки',
  'props.coverDuration': 'Длительность обложки',
  'props.vignette': 'Виньетка',
  'props.colorCorrection': 'Цветокоррекция',
  'props.avatarCircle': 'Круг аватара',
  'props.size': 'Размер',
  'props.bottom': 'Снизу',
  'props.backgrounds': 'Фоны',
  'props.videos': 'видео',
  'props.dragVideosHint': 'Перетащите видео на дорожку Video для смены фона',
  'props.enterText': 'Введите текст...',

  // Duration adjustment buttons
  'props.minus1s': '-1 секунда',
  'props.minus05s': '-0.5 секунды',
  'props.plus05s': '+0.5 секунды',
  'props.plus1s': '+1 секунда',
  'props.pathPlaceholder': '/путь/к/файлу',

  // Section headers
  'section.text': 'Текст',
  'section.style': 'Стиль',
  'section.position': 'Позиция',
  'section.timing': 'Тайминг',
  'section.layout': 'Макет',
  'section.media': 'Медиа',
  'section.effects': 'Эффекты',
  'section.avatar': 'Круг аватара',
  'section.backgrounds': 'Фоны',
  'section.audio': 'Аудио',

  // Properties - Volume
  'props.volume': 'Громкость',

  // Font weights
  'font.light': 'Тонкий',
  'font.regular': 'Обычный',
  'font.medium': 'Средний',
  'font.semibold': 'Полужирный',
  'font.bold': 'Жирный',
  'font.extrabold': 'Сверхжирный',

  // TrackItem
  'track.clickToAdjustVolume': 'Нажмите для настройки громкости',

  // Auth
  'auth.logout': 'Выйти',
  'auth.logoutAll': 'Выйти на всех устройствах, включая это',
  'auth.logoutAllShort': 'Выйти везде',

  // Captions preview
  'captions.previewText': 'Привет',

  // Layers Panel
  'layers.addText': 'Добавить текст',
  'layers.hideTrack': 'Скрыть дорожку',
  'layers.showTrack': 'Показать дорожку',
  'layers.lockTrack': 'Заблокировать дорожку',
  'layers.unlockTrack': 'Разблокировать дорожку',
  'layers.selected': 'выбрано',
  'layers.delete': 'Удалить',

  // Captions Panel
  'captions.title': 'Субтитры',
  'captions.style': 'Стиль',
  'captions.hide': 'Скрыть субтитры',
  'captions.show': 'Показать субтитры',
  'captions.addAt': 'Добавить в',
  'captions.add': 'Добавить',
  'captions.uploadHint': 'Загрузить .srt или .vtt файл',
  'captions.import': 'Импорт',
  'captions.transcribeHint': 'Авто-транскрибация русской речи через Whisper',
  'captions.transcribing': 'Транскрибация...',
  'captions.transcribe': 'Транскрибировать',
  'captions.empty': 'Нет субтитров',
  'captions.emptyHint': 'Добавьте вручную или импортируйте .srt/.vtt файл',
  'captions.text': 'Текст',
  'captions.fontSize': 'Размер шрифта',
  'captions.fontWeight': 'Насыщенность',
  'captions.font': 'Шрифт',
  'captions.cyrillic': 'Кириллица',
  'captions.searchFonts': 'Поиск шрифтов...',
  'captions.popular': 'Популярные',
  'captions.allFonts': 'Все шрифты',
  'captions.noFonts': 'Шрифты не найдены',
  'captions.colors': 'Цвета',
  'captions.textColor': 'Цвет текста',
  'captions.highlight': 'Подсветка',
  'captions.background': 'Фон',
  'captions.position': 'Позиция',
  'captions.bottomPercent': 'Отступ снизу %',
  'captions.maxWidth': 'Макс. ширина %',
  'captions.effects': 'Эффекты',
  'captions.textShadow': 'Тень текста',
  'captions.animation': 'Анимация',
  'captions.current': 'Текущий',
  'captions.noVideoLoaded':
    'Видео не загружено. Сначала добавьте lipsync видео.',
  'captions.noVideo': 'Видео не загружено. Сначала добавьте lip-sync видео.',
  'captions.transcriptionFailed': 'Ошибка транскрипции:',
  'captions.parseError':
    'Не удалось разобрать субтитры. Проверьте формат файла.',

  // Assets Panel
  'assets.dropOrClick': 'Перетащите файлы или нажмите для загрузки',
  'assets.uploadsToCloud': 'Загрузка в облако S3',
  'assets.uploading': 'Загрузка...',
  'assets.done': 'Готово',
  'assets.error': 'Ошибка',
  'assets.videos': 'Видео',
  'assets.images': 'Изображения',
  'assets.audio': 'Аудио',
  'assets.localWarning':
    'Локальный файл - будет пропущен при экспорте!\nПерезагрузите для исправления.',
  'assets.doubleClickHint': 'Двойной клик или перетащите на таймлайн',
  'assets.localNoExport': 'Локальный файл - не экспортируется',
  'assets.noVideos': 'Пока нет видео',
  'assets.noImages': 'Пока нет изображений',
  'assets.noAudio': 'Пока нет аудио файлов',
  'assets.noVoice': 'Голосовые файлы появятся здесь после AI генерации',
  'assets.noMusic': 'Пока нет музыки. Загрузите или сгенерируйте музыку.',
  'assets.upload': 'Загрузить файлы',
  'assets.search': 'Искать в материалах',
  'assets.searchPlaceholder': 'Поиск...',
  'assets.empty': 'Здесь пока пусто',

  // Chat Panel
  'chat.offlineMessage':
    'Я сейчас офлайн. AI сервер подключится автоматически, когда будет доступен. Пока можете изучить настройки шаблона в левой панели.',
  'chat.applied': 'Применено:',
  'chat.failedToApply': 'Ошибка применения:',
  'chat.unknownError': 'Неизвестная ошибка',
  'chat.agent': 'Trinity S³AI Агент',
  'chat.connected': 'Подключен',
  'chat.offline': 'Офлайн',
  'chat.clearChat': 'Очистить чат',
  'chat.chat': 'Чат',
  'chat.logs': 'Логи',
  'chat.capturedLogs': 'логов',
  'chat.templateProps': 'свойств шаблона',
  'chat.errors': 'ошибок',
  'chat.placeholder': 'Опишите, что хотите создать...',
  // Поле ввода 240px — длинная подсказка обрезалась на «или за…».
  // Короткая читается целиком, а про файлы человек узнаёт из кнопки рядом.
  'chat.messagePlaceholder': 'Сообщение агенту…',
  'chat.attachAny': 'Прикрепить файл: фото, видео, голос, PDF, документ',
  'chat.send': 'Отправить',
  // -- Voice mode -------------------------------------------------------------
  'voice.open': 'Говорить с агентом голосом',
  'voice.title': 'Голосовой режим',
  'voice.close': 'Закрыть голосовой режим',
  'voice.end': 'Завершить',
  'voice.expand': 'На весь экран',
  'voice.toChat': 'Вернуться в чат',
  'voice.mute': 'Выключить микрофон',
  'voice.unmute': 'Включить микрофон',
  'voice.muted': 'Микрофон выключен',
  'voice.phase.off': 'Выключено',
  'voice.phase.starting': 'Запускаю...',
  'voice.phase.listening': 'Слушаю',
  'voice.phase.hearing': 'Слышу вас',
  'voice.phase.thinking': 'Думаю',
  'voice.phase.speaking': 'Говорю. Перебейте голосом или нажмите «Остановить»',
  'voice.phase.error': 'Голосовой режим остановлен',
  'voice.error.mic':
    'Нет доступа к микрофону. Разрешите его в браузере и нажмите на логотип.',
  'voice.error.mic.denied':
    'Микрофон запрещён для этого сайта. Нажмите на замок рядом с адресом, разрешите микрофон и нажмите на логотип.',
  'voice.error.mic.none':
    'Микрофон не найден. Подключите его и нажмите на логотип.',
  'voice.error.mic.busy':
    'Микрофон занят другим приложением (звонок, диктофон). Закройте его и нажмите на логотип.',
  'voice.error.mic.unsupported':
    'В этом окне микрофон недоступен. Откройте голосовой режим в браузере.',
  'voice.mic.inTelegram':
    'Telegram может не передавать микрофон приложению. Разрешите Telegram доступ к микрофону в настройках телефона или откройте голосовой режим в браузере.',
  'voice.openBrowser': 'Открыть в браузере',
  'voice.retry': 'Попробовать снова',
  'voice.type.label': 'Напишите — агент ответит голосом',
  'voice.type.placeholder': 'Спросите агента…',
  'voice.type.send': 'Отправить',
  'voice.stop': 'Остановить',
  'voice.options': 'Можно выбрать: {list}.',
  'voice.filler.first':
    'Сейчас посмотрю.|Так, дайте подумать.|Сейчас разберусь.',
  'voice.filler.still': 'Ещё работаю над этим.|Всё ещё занимаюсь этим.',
  'voice.error.recorder': 'Этот браузер не умеет записывать звук.',
  'voice.error.hear': 'Не разобрал слова. Повторите, пожалуйста.',
  'voice.you': 'Вы',
  'voice.agent': 'Агент',
  'voice.mode': 'Визуал',
  'voice.mode.pulse': 'Пульс',
  'voice.mode.spectrum': 'Спектр',
  'voice.mode.orbit': 'Орбита',
  'voice.mode.hologram': 'Голограмма',
  'voice.mode.shatter': 'Осколки',
  'voice.voice': 'Голос',
  'voice.deviceVoice':
    'Наш голосовой сервер недоступен, ответ читает голос устройства.',
  'voice.orb': 'Нажмите, чтобы перебить агента',
  'chat.welcome':
    'Привет! Я Trinity S³AI AI ассистент. Могу помочь создать и отредактировать видео шаблоны. Что хотите сделать?',
  'chat.cleared': 'Чат очищен. Чем могу помочь?',

  // Templates Panel
  'templates.title': 'Шаблоны',
  'templates.pageSubtitle': 'Ваши сохранённые шаблоны и пресеты',
  'templates.saveTitle': 'Сохранить как шаблон',
  'templates.saveDescription':
    'Сохранить текущие настройки со всеми ассетами как шаблон.',
  'templates.namePlaceholder': 'Название шаблона',
  'templates.save': 'Сохранить',
  'templates.delete': 'Удалить шаблон',
  'templates.confirmDelete': 'Вы уверены, что хотите удалить этот шаблон?',

  // Timeline
  'timeline.skipToStart': 'В начало',
  'timeline.pause': 'Пауза',
  'timeline.play': 'Воспроизвести',
  'timeline.skipToEnd': 'В конец',
  'timeline.slower': 'Медленнее',
  'timeline.faster': 'Быстрее',
  'timeline.unmute': 'Включить звук',
  'timeline.mute': 'Выключить звук',
  'timeline.volume': 'Громкость',
  'timeline.snapToGrid': 'Привязка к сетке',
  'timeline.on': 'ВКЛ',
  'timeline.off': 'ВЫКЛ',
  'timeline.zoomOut': 'Уменьшить',
  'timeline.zoomIn': 'Увеличить',
  'timeline.fitToView': 'По размеру окна',
  'timeline.title': 'Таймлайн',
  'timeline.controls': 'Управление воспроизведением',
  'timeline.speed': 'Скорость воспроизведения',
  'timeline.zoom': 'Масштаб таймлайна',
  'timeline.currentTime': 'Текущее время',
  'timeline.in': 'Вход',
  'timeline.out': 'Выход',
  'timeline.assetNotCompatible': 'Тип файла несовместим с дорожкой',
  'timeline.solo': 'Соло дорожки',
  'timeline.unsolo': 'Отменить соло',
  'timeline.reorderTrack': 'Перетащите для перемещения',

  // Volume Popup
  'volume.musicVolume': 'Громкость музыки',
  'volume.avatarVolume': 'Громкость аватара',
  'volume.videoVolume': 'Громкость видео',
  'volume.mute': 'Без звука',
  'volume.clickToAdjust': 'Нажмите для настройки громкости',

  // Canvas
  'canvas.fullscreenNotSupported':
    'Полноэкранный режим не поддерживается или заблокирован',
  'canvas.exitFullscreen': 'Выйти из полноэкранного режима',
  'canvas.fullscreen': 'Полноэкранный режим',
  'canvas.transcribingAudio': 'Транскрибация аудио...',
  'canvas.loadingCaptions': 'Загрузка субтитров...',
  'canvas.dropToAdd': 'Перетащите сюда',

  // Paywall
  'paywall.junior': 'JUNIOR',
  'paywall.middle': 'MIDDLE',
  'paywall.senior': 'SENIOR',
  'paywall.rendersMonth': 'рендеров/месяц',
  'paywall.hdQuality': 'HD качество',
  'paywall.4kQuality': '4K качество',
  'paywall.emailSupport': 'Email поддержка',
  'paywall.prioritySupport': 'Приоритетная поддержка',
  'paywall.premiumSupport': 'Премиум поддержка',
  'paywall.customFonts': 'Кастомные шрифты',
  'paywall.apiAccess': 'API доступ',
  'paywall.unlimitedRenders': 'Безлимитные рендеры',
  'paywall.card': 'Карта',
  'paywall.stars': 'Stars',
  'paywall.ton': 'TON',
  'paywall.freeUsedUp': 'Бесплатные рендеры закончились!',
  'paywall.subscribeMessage':
    'Вы использовали все бесплатные рендеры. Подпишитесь, чтобы продолжить создавать видео.',
  'paywall.mostPopular': 'Популярный',
  'paywall.perMonth': '/месяц',
  'paywall.perPeriod': '/30 дней',
  'paywall.club': 'КЛУБ',
  'paywall.clubDays': '30 дней клуба',
  'paywall.clubCashback': '30% каждого списания возвращается токенами',
  'paywall.clubAllAgents': 'Все агенты и ваш собственный браузер',
  'paywall.securePayments':
    'Все платежи безопасны и обрабатываются через Telegram',

  // Auth
  'auth.login': 'Войти',
  'auth.signInTelegram': 'Войти через Telegram',

  // Context Menu
  'menu.copy': 'Копировать',
  'menu.paste': 'Вставить',
  'menu.duplicate': 'Дублировать',
  'menu.color': 'Цвет',
  'menu.delete': 'Удалить',
  'menu.noColor': 'Без цвета',
  'color.red': 'Красный',
  'color.orange': 'Оранжевый',
  'color.yellow': 'Жёлтый',
  'color.green': 'Зелёный',
  'color.blue': 'Синий',
  'color.purple': 'Фиолетовый',
  'color.pink': 'Розовый',

  // Header Alerts
  'editor.invalidFormat': 'Неверный формат файла проекта',
  'editor.importSuccess': 'Проект успешно импортирован!',
  'editor.importFailed': 'Ошибка импорта. Неверный формат JSON.',
  'editor.exportFailed': 'Ошибка экспорта',
  'editor.connectionLost': 'Потеряно соединение с сервером рендеринга',
  'editor.unknownError': 'Неизвестная ошибка',

  // Tab Tooltips
  'tabs.feed': 'Лента',
  'tabs.blog': 'Блог',
  'tabs.agents': 'Агенты',
  'tabs.search': 'Поиск',
  'tabs.profile': 'Профиль',
  'tabs.script': 'Сценарий',
  'tabs.templates': 'Шаблоны',
  'tabs.assets': 'Ассеты',
  'tabs.player': 'Плеер',
  'tabs.editor': 'Редактор',
  'tabs.ai': 'ИИ',
  'tabs.avatar': 'Липсинк',
  'tabs.layers': 'Слои',
  'tabs.properties': 'Свойства',
  'tabs.captions': 'Субтитры',

  // Feed
  'feed.title': 'Лента сообщества',
  'feed.recent': 'Новые',
  'feed.popular': 'Популярные',
  'feed.refresh': 'Обновить',
  'feed.loading': 'Загрузка...',
  'feed.empty': 'Пока нет шаблонов',
  'feed.remixInfo': 'О ремиксе',
  'feed.basedOn': 'Сделано на основе шаблона автора',
  'feed.unknownCreator': 'Автор неизвестен',
  'feed.loadMore': 'Загрузить ещё',
  'feed.retry': 'Повторить',
  'feed.useTemplate': 'Использовать',
  'feed.using': 'Загрузка...',
  'feed.like': 'Нравится',
  'feed.star': 'Отправить звезду автору — на его баланс',
  'feed.today': 'Сегодня',
  'feed.yesterday': 'Вчера',
  'feed.remixing': 'Загрузка шаблона...',
  'feed.remixHint': 'Запишите свой голос и камео, чтобы сделать видео своим!',
  'feed.for_you': 'Для вас',
  'feed.following': 'Подписки',
  'feed.justNow': 'Только что',
  // Единицы намеренно БЕЗ точки: «36 мин», «3 ч», «1 д». Точка после
  // сокращения в плотной подписи ленты читается как конец предложения.
  //
  // Ведущий пробел — часть строки, а не кода: по-русски «36 мин» пишется
  // раздельно, по-английски «36m» слитно. Отдельный ключ-разделитель был бы
  // невидимкой, о которую спотыкается следующий переводчик.
  'feed.ageMin': ' мин',
  'feed.ageHour': ' ч',
  'feed.ageDay': ' д',
  'feed.ageWeek': ' нед',
  'feed.ageMonth': ' мес',
  'feed.remix': 'Ремикс',
  'feed.remixBasedOn': 'Сделано на основе другого шаблона',
  'app.title': 'TRINITY S³AI — AGI-игра — играй, управляй, зарабатывай',
  'feed.videoError': 'Не удалось загрузить видео',
  'feed.deleteConfirm': 'Удалить это видео?',

  // Publish Modal
  'publish.title': 'Поделиться в ленте',
  'publish.subtitle': 'Опубликуйте своё творение в ленте сообщества',
  'publish.name': 'Название',
  'publish.namePlaceholder': 'Введите название видео',
  'publish.nameRequired': 'Введите название',
  'publish.description': 'Описание',
  'publish.descPlaceholder': 'Расскажите о своём творении...',
  'publish.share': 'Опубликовать',
  'publish.publishing': 'Публикация...',
  'publish.success': 'Опубликовано!',
  'publish.successDesc': 'Ваше творение теперь в ленте сообщества',
  'publish.failed': 'Не удалось опубликовать. Попробуйте ещё раз.',
  'publish.noVideo': 'Нет видео для публикации',
  'publish.remixOf': 'Ремикс',
  'publish.postToTelegram': 'Также опубликовать в Telegram',
  'publish.postToInstagram': 'Также опубликовать в Instagram',
  'publish.connectInstagram': 'Подключить Instagram',
  'publish.instagramUnavailable':
    'Публикация в Instagram пока не настроена на сервере',
  'publish.captionPreview': 'Превью поста',

  // Instagram callback
  'instagram.connecting': 'Подключение Instagram...',
  'instagram.success': 'Instagram успешно подключён!',
  'instagram.successMessage': 'Теперь вы можете публиковать видео в Instagram.',
  'instagram.done': 'Готово!',
  'instagram.openingShare': 'Открываю окно публикации...',
  'instagram.failed': 'Ошибка подключения',
  'instagram.missingCode': 'Отсутствует код авторизации',
  'instagram.networkError': 'Ошибка сети. Попробуйте ещё раз.',
  'instagram.backToEditor': 'Вернуться в редактор',
  'publish.generateAI': 'AI Caption',
  'publish.captionPlaceholder': 'Напишите текст поста...',
  'publish.resetCaption': 'Сбросить',

  // Notifications
  'notifications.title': 'Уведомления',
  'notifications.all': 'Все',
  'notifications.unread': 'Непрочитанные',
  'notifications.empty': 'Пока нет уведомлений',
  'notifications.mark_read': 'Отметить прочитанным',
  'notifications.mark_all_read': 'Прочитать все',
  'notifications.clear_all': 'Очистить все уведомления',
  'notifications.liked_video': 'понравилось ваше видео',
  'notifications.commented': 'прокомментировал ваше видео',
  'notifications.followed': 'подписался на вас',
  'notifications.mentioned': 'упомянул вас',
  'notifications.video_ready': 'Ваше видео готово',

  // Stories
  'stories.your_story': 'Ваша история',
  'stories.add': 'Добавить историю',

  // Messages
  'messages.title': 'Сообщения',
  'messages.search': 'Поиск сообщений...',
  'messages.empty': 'Пока нет сообщений',
  'messages.placeholder': 'Сообщение...',

  // Analytics
  'analytics.title': 'Аналитика',
  'analytics.overview': 'Обзор',
  'analytics.content': 'Контент',
  'analytics.audience': 'Аудитория',
  'analytics.last7days': 'Последние 7 дней',
  'analytics.last30days': 'Последние 30 дней',
  'analytics.last90days': 'Последние 90 дней',
  'analytics.allTime': 'За всё время',
  'analytics.views': 'Просмотры',
  'analytics.likes': 'Лайки',
  'analytics.comments': 'Комментарии',
  'analytics.followers': 'Подписчики',
  'analytics.videos': 'видео',
  'analytics.avgWatch': 'среднее время',
  'analytics.shares': 'репостов',
  'analytics.viewsOverTime': 'Просмотры по времени',
  'analytics.topVideos': 'Топ видео',
  'analytics.ageDistribution': 'Возраст аудитории',
  'analytics.topCountries': 'Топ стран',

  // Sound
  'sound.original': 'Оригинальный звук',
  'sound.use': 'Использовать',
  'sound.useThis': 'Использовать этот звук',
  'sound.save': 'Сохранить',
  'sound.saved': 'Сохранено',
  'sound.videos': 'видео',
  'sound.originalSound': 'Оригинальный звук',

  // Remix Badge
  'remix.badge': 'Ремикс',
  'remix.of': 'Ремикс',
  'remix.by': 'от',
  'remix.original': 'Оригинал от',

  // Player
  'player.pause': 'Пауза',
  'player.play': 'Воспроизвести',

  // Player Panel Settings
  'player.music': 'Музыка',
  'player.musicVolume': 'Громкость',
  'player.effects': 'Эффекты',
  'player.vignette': 'Виньетка',
  'player.colorCorrection': 'Цвет',
  'player.avatar': 'Аватар',
  'player.autoDetect': 'Авто-лицо',
  'player.detect': 'Найти',
  'player.detecting': 'Поиск...',
  'player.circle': 'Круг',
  'player.borderRadius': 'Радиус',
  'player.avatarSize': 'Размер',
  'player.positionX': 'Позиция X',
  'player.positionY': 'Позиция Y',
  'player.faceScale': 'Масштаб лица',
  'player.captions': 'Субтитры',
  'player.showCaptions': 'Показать',
  'player.playback': 'Воспроизведение',
  'player.playbackSpeed': 'Скорость',
  'player.split': 'Сплит',
  'player.fullscreen': 'На весь экран',
  'player.reset': 'Сбросить',
  'player.animation': 'Анимация',
  'player.avatarEffect': 'Эффект аватара',
  'player.none': 'Без эффекта',

  // Border Effect
  'player.borderEffect': 'Эффект обводки',
  'player.effectType': 'Тип эффекта',
  'player.solid': 'Сплошная',
  'player.neon': 'Неон',
  'player.rainbow': 'Радуга',
  'player.glass': 'Стекло',
  'player.gradient': 'Градиент',
  'player.pulse': 'Пульс',
  'player.glow': 'Мягкое свечение',
  'player.double': 'Двойная',
  'player.neonPulse': 'Неон + Пульс',
  'player.fire': 'Огонь',
  'player.ocean': 'Океан',
  'player.sunset': 'Закат',
  'player.electric': 'Электро',
  'player.holographic': 'Голография',
  'player.borderColor': 'Цвет обводки',
  'player.borderColor2': 'Цвет 2',
  'player.borderWidth': 'Ширина обводки',
  'player.borderIntensity': 'Интенсивность',

  // WebSocket
  'ws.syncActive': 'Синхронизация активна',
  'ws.connecting': 'Подключение к серверу синхронизации...',

  // Codec Options
  'codec.h264': 'H.264 (MP4) - Лучшая совместимость',
  'codec.h265': 'H.265 (HEVC) - Меньший размер',
  'codec.vp9': 'VP9 (WebM) - Для веба',
  'codec.prores': 'ProRes - Профессиональный',

  // Quality Options
  'quality.high': 'Высокое (1080p)',
  'quality.medium': 'Среднее (720p)',
  'quality.low': 'Низкое (480p)',

  // Keyboard Shortcuts
  'shortcuts.title': 'Горячие клавиши',
  'shortcuts.playback': 'Воспроизведение',
  'shortcuts.editing': 'Редактирование',
  'shortcuts.selection': 'Выделение',
  'shortcuts.navigation': 'Навигация',
  'shortcuts.view': 'Вид',
  'shortcut.playPause': 'Плей / Пауза',
  'shortcut.rewind1s': 'Назад на 1 секунду',
  'shortcut.pause': 'Пауза',
  'shortcut.forward1s': 'Вперёд на 1 секунду',
  'shortcut.prevFrame': 'Предыдущий кадр',
  'shortcut.nextFrame': 'Следующий кадр',
  'shortcut.back1Frame': 'Назад на 1 кадр',
  'shortcut.forward1Frame': 'Вперёд на 1 кадр',
  'shortcut.back10Frames': 'Назад на 10 кадров',
  'shortcut.forward10Frames': 'Вперёд на 10 кадров',
  'shortcut.goToStart': 'Перейти в начало',
  'shortcut.goToEnd': 'Перейти в конец',
  'shortcut.jkl': '-1с / Пауза / +1с',
  'shortcut.undo': 'Отменить',
  'shortcut.redo': 'Повторить',
  'shortcut.selectAll': 'Выделить всё',
  'shortcut.copy': 'Копировать',
  'shortcut.paste': 'Вставить',
  'shortcut.duplicate': 'Дублировать',
  'shortcut.delete': 'Удалить',
  'shortcut.deleteWithGap': 'Удалить с закрытием gap',
  'shortcut.splitAtPlayhead': 'Разрезать на playhead',
  'shortcut.clearSelection': 'Снять выделение',
  'shortcut.addToSelection': 'Добавить к выделению',
  'shortcut.selectRange': 'Выделить диапазон',
  'shortcut.toSelectionStart': 'К началу выделения',
  'shortcut.toSelectionEnd': 'К концу выделения',
  'shortcut.setInPoint': 'Установить In point',
  'shortcut.setOutPoint': 'Установить Out point',
  'shortcut.resetInOut': 'Сбросить In/Out points',
  'shortcut.toggleMarker': 'Добавить/удалить маркер',
  'shortcut.nextMarker': 'К следующему маркеру',
  'shortcut.prevMarker': 'К предыдущему маркеру',
  'shortcut.move1Frame': 'Сдвиг на 1 кадр',
  'shortcut.move10Frames': 'Сдвиг на 10 кадров',
  'shortcut.goToStartEnd': 'В начало / конец',
  'shortcut.zoomInOut': 'Увеличить / Уменьшить',
  'shortcut.fitTimeline': 'Вместить в окно',
  'shortcut.showShortcuts': 'Показать горячие клавиши',

  // Canvas
  'canvas.zoomOut': 'Уменьшить',
  'canvas.zoomIn': 'Увеличить',

  // Loading
  'loading.editor': 'Загрузка редактора...',

  // Layers - additional
  'layers.newText': 'Новый текст',

  // Generate Panel
  'generate.title': 'Генерация',
  'generate.image': 'Фото',
  'generate.video': 'Видео',
  'generate.audio': 'Голос',
  'generate.lipsync': 'Липсинк',
  'generate.model': 'Модель',
  'generate.prompt': 'Промпт',
  'generate.promptPlaceholder': 'Опишите, что хотите сгенерировать...',
  'generate.videoPromptPlaceholder': 'Опишите видео сцену...',
  'generate.textPlaceholder': 'Введите текст для озвучки...',
  'generate.aspectRatio': 'Соотношение',
  'generate.duration': 'Длительность',
  'generate.resolution': 'Разрешение',
  'generate.voice': 'Голос',
  'generate.music': 'Музыка',
  'generate.text': 'Текст',
  'generate.speed': 'Скорость',
  'generate.audioUrl': 'URL аудио',
  'generate.imageUrl': 'URL картинки',
  'generate.generating': 'Генерация...',
  'generate.uploading': 'Загрузка...',
  'generate.generateImage': 'Сгенерировать фото',
  'generate.generateVideo': 'Сгенерировать видео',
  'generate.generateAudio': 'Сгенерировать аудио',
  'generate.generateLipsync': 'Сгенерировать липсинк',
  'generate.error': 'Ошибка генерации. Попробуйте еще раз.',
  'tabs.generate': 'Генерация',
  'generate.audioSource': 'Голосовое аудио',
  'generate.uploadAudio': 'Загрузить',
  'generate.recordAudio': 'Записать',
  'generate.saveRecording': 'Сохранить',
  'generate.imageSource': 'Фото аватара',
  'generate.uploadImage': 'Загрузить фото',
  'generate.myPhotos': 'Мои фото — одно фото, весь контент',
  'generate.myPhotosEmpty':
    'Сохранённых фото пока нет: загрузите одно и сохраните — липсинк будет брать лицо отсюда',
  'generate.saveToAvatar': 'Сохранить фото в аватар',
  'generate.savedToAvatar': 'Сохранено',
  'generate.results': 'Результаты',
  'generate.dragHint': 'Перетащите на таймлайн',
  'generate.addToTimeline': 'Добавить на таймлайн',
  'generate.remove': 'Удалить',

  // Results Gallery
  'results.noImages': 'Изображения ещё не сгенерированы',
  'results.noVideos': 'Видео ещё не сгенерированы',
  'results.noAudio': 'Аудио ещё не сгенерировано',
  'results.noLipsync': 'Липсинк видео ещё не сгенерированы',

  // Comments
  'comments.title': 'Комментарии',
  'comments.empty': 'Пока нет комментариев',
  'comments.be_first': 'Будьте первым!',
  'comments.placeholder': 'Добавить комментарий...',
  'comments.reply': 'Ответить',
  'comments.replying_to': 'Ответ для',
  'comments.delete': 'Удалить',

  // Panels
  'panels.properties': 'Свойства',

  // Profile
  'profile.edit': 'Редактировать',
  'profile.edit_template': 'Редактировать',
  'profile.delete_template': 'Удалить',
  'profile.preview_template': 'Воспроизвести',
  'profile.pause_preview': 'Пауза',
  'profile.delete_template_confirm': 'Удалить шаблон из профиля?',
  'profile.template_action_failed':
    'Не удалось изменить шаблон. Войдите и попробуйте ещё раз.',
  'profile.edit_cover': 'Изменить обложку',
  'profile.followers': 'Подписчики',
  'profile.following': 'Подписки',
  'profile.videos': 'Видео',
  'profile.views': 'Просмотры',
  'profile.likes': 'Лайки',
  'profile.templates': 'Шаблоны',
  'profile.rooms': 'Разделы профиля',
  'profile.room.work': 'Работы',
  'profile.room.agent': 'Агент',
  'profile.room.money': 'Деньги',
  'profile.room.people': 'Люди',
  'profile.follow': 'Подписаться',
  'profile.following_btn': 'Подписан',
  'profile.unfollow': 'Отписаться',
  'profile.no_followers': 'Пока нет подписчиков',
  'profile.no_followers_desc':
    'Поделитесь профилем, чтобы получить подписчиков',
  'profile.no_following': 'Нет подписок',
  'profile.no_following_desc': 'Найдите интересных авторов',
  'profile.no_templates': 'Пока нет видео',
  'profile.no_templates_desc': 'Создайте своё первое AI-видео',
  'profile.create_first_video': 'Создать видео',
  'profile.load_more': 'Загрузить ещё',
  'profile.templates_failed': 'Не удалось загрузить шаблоны',
  'profile.retry': 'Повторить',
  'profile.loading': 'Загрузка профиля...',
  'profile.not_found': 'Пользователь не найден',
  'soul.title': 'Мой SOUL — агент пишет моим голосом',
  'soul.hint':
    'Эту карточку агент читает перед каждым ответом: посты пишутся твоим голосом, а не средним. Редактируй здесь — или просто попроси агента в чате («добавь в мой SOUL…»).',
  'soul.save': 'Сохранить',
  'soul.saved': 'Сохранено',
  'soul.fillTemplate': 'Заполнить шаблон',
  'soul.skillsTitle': 'Скиллы агента (9)',
  'soul.skillsHint':
    'Всё, что агент умеет прямо сейчас — тот же список, которым он пользуется сам. Скиллы soul_ редактируют ТВОЙ SOUL.',
  'soul.skill.whoami': 'кто ты в приложении',
  'soul.skill.feed_stats': 'сводка ленты: авторы, ролики, просмотры, лайки',
  'soul.skill.feed_list': 'последние ролики (свои или публичные)',
  'soul.skill.feed_get': 'один ролик целиком со слоями — для ремикса',
  'soul.skill.templates_list': 'шаблоны рилсов из бандла рендера',
  'soul.skill.my_assets': 'твои файлы: фото, видео, озвучка',
  'soul.skill.feed_publish': 'опубликовать ролик (нужен текст с хештегами)',
  'soul.skill.soul_get': 'прочитать твой SOUL',
  'soul.skill.soul_edit': 'править твой SOUL по просьбе — как скилл',
  'profile.not_found_desc': 'Этот профиль не существует или был удалён',
  'profile.gate.title': 'Подключите Telegram, чтобы открыть профиль',
  'profile.gate.body':
    'Агент пишет и читает от вашего имени, поэтому ему нужен ваш Telegram, вход по номеру телефона. Один раз; отключить можно потом во вкладке «Агент».',
  // ── Welcome road on the profile (value -> club -> Telegram -> SOUL) ──────
  'welcome.step': 'Шаг {n} из {total}',
  'welcome.next': 'Дальше',
  'welcome.admin.pass': 'Пропустить этот шаг',
  'welcome.admin.note': 'Видно только админам. Шаг не считается выполненным.',
  'welcome.value.title':
    'Цифровой двойник, который ведёт твой Telegram за тебя',
  'welcome.value.lead':
    'Не чат-бот в одном окне. Агент, который говорит твоим голосом, держит ленту живой и знает, что ты продаёшь.',
  'welcome.value.dm':
    'Отвечает в личке и группах от твоего имени, помнит разговор, не теряет клиента',
  'welcome.value.reels':
    'Делает рилсы, картинки и озвучку в твоём стиле — не стоковые, твои',
  'welcome.value.plan':
    'Ведёт контент-план и публикует по расписанию, пока ты работаешь',
  'welcome.value.blog':
    'Пишет блог и читает аналитику, чтобы следующий пост был лучше прошлого',
  'welcome.value.note':
    'Цифры охватов и дохода не обещаем: их даёт твой контент и твоя аудитория. Обещаем время, которое к тебе вернётся.',
  'welcome.how.title': 'Как это устроено',
  'welcome.how.lead': 'Три части. Каждая — твоя, каждую можно выключить.',
  'welcome.how.soul':
    'SOUL.md — кто ты, что продаёшь, как звучишь, что запрещено. На нём строится двойник.',
  'welcome.how.telegram':
    'Твой Telegram, вход по номеру — чтобы двойник писал как ты, а не как бот.',
  'welcome.how.tokens':
    'Токены на балансе — каждый ответ, картинка, озвучка и рилс списываются с него; текст дешевле всего, видео дороже всего.',
  'welcome.how.note':
    'Каждое списание видно в чате. Скрытых платежей нет, тарифов кроме клуба и пакетов токенов нет.',
  'welcome.club.title': 'Вход в клуб',
  'welcome.club.lead':
    'Один платёж звёздами Telegram открывает двойника. Часть сразу возвращается тебе токенами.',
  'welcome.club.per': 'за {days} дней',
  'welcome.club.tokens':
    '{tokens} токенов приходят на баланс с каждого платежа',
  'welcome.club.share': '(30% от платежа)',
  'welcome.club.badge': 'Клуб',
  'welcome.club.renew':
    'Продление внутри Telegram каждые 30 дней — без карт и форм',
  'welcome.club.topup':
    'Токены кончились раньше? Пополни обычным пакетом в чате',
  'welcome.club.cancel':
    'Отменить можно всегда: Telegram → Настройки → Мои звёзды → подписки',
  'welcome.club.loading': 'Спрашиваю цену у сервера…',
  'welcome.club.retry': 'Спросить цену ещё раз',
  'welcome.club.signedOut':
    'Приложение перестало вас узнавать — вход истёк. Войдите снова, и членство вернётся вместе с вами. Второй раз покупать ничего не нужно.',
  'welcome.club.join': 'Вступить за {stars} звёзд',
  'welcome.club.guestEnded': 'Ваше приглашение в клуб закончилось {date}.',
  'welcome.club.signIn': 'Войти, чтобы вступить',
  'welcome.club.signInNote':
    'Цена одна для всех; чтобы вступить, приложению нужно знать, кто вы. Владельцы и хранители после входа проходят бесплатно.',
  'welcome.club.going': 'Открываю счёт…',
  'welcome.club.pending':
    'Telegram сказал «оплачено», но в реестре платёж ещё не виден. Он зачислится сам в течение часа — вернись, и дорога продолжится.',
  'welcome.club.unsupported':
    'Счёт в звёздах открывается только внутри Telegram. Открой эту страницу из мини-аппа.',
  'welcome.club.cancelled': 'Счёт закрыт без оплаты. Ничего не списано.',
  'welcome.club.failed':
    'Telegram не смог провести платёж. Ничего не списано; попробуй ещё раз.',
  'welcome.connect.title': 'Теперь войди по номеру телефона',
  'welcome.connect.body':
    'Двойнику нужен твой собственный Telegram, чтобы писать как ты. Один раз; отключить можно потом.',
  'welcome.connect.who':
    'Кто: только ты, владелец этого профиля, на этом устройстве.',
  'welcome.connect.what':
    'Что: сессия Telegram от твоего имени — номер, код из Telegram, облачный пароль, если он есть.',
  'welcome.connect.why':
    'Зачем: чтобы двойник отвечал в твоей личке и группах и публиковал в твои каналы.',
  'welcome.connect.howlong':
    'Срок: пока не отключишь. Сессия хранится в зашифрованном виде; код и пароль вводишь только ты, мы их не сохраняем.',
  'welcome.connect.off':
    'Как отключить: вкладка «Агент» → Отключить, или Telegram → Устройства → завершить сеанс.',
  'welcome.connect.warn':
    'Telegram пришлёт уведомление о новом входе. Это и есть подключение — не чужой.',
  'welcome.soul.title': 'Твой SOUL.md',
  'welcome.soul.lead': 'На этих четырёх ответах строится двойник.',
  'welcome.soul.collecting': 'Собираю данные из твоего Telegram…',
  'welcome.soul.drafted': 'Заполнено из: {from}. Проверь и поправь.',
  'welcome.soul.nothing': 'В профиле мало данных. Допиши, чего не хватает.',
  'welcome.soul.from.profile': 'профиль Telegram',
  'welcome.soul.from.channel': 'твой канал',
  'welcome.soul.from.bot': 'твои ответы боту',
  'welcome.soul.who': 'Кто ты',
  'welcome.soul.who.hint': 'Одной строкой: чем занимаешься и за что тебя знают',
  'welcome.soul.sell': 'Что продаёшь',
  'welcome.soul.sell.hint':
    'Услуга, продукт, партнёрки — ради чего твой контент',
  'welcome.soul.voice': 'Твой голос',
  'welcome.soul.voice.hint': 'Как звучать: «просто, по-дружески, без жаргона»',
  'welcome.soul.forbidden': 'Что запрещено',
  'welcome.soul.forbidden.hint':
    'Чего двойник не должен писать никогда: темы, слова, обещания',
  'welcome.soul.save': 'Сохранить и продолжить',
  'welcome.soul.saving': 'Сохраняю…',
  'welcome.connect.more': 'Что подключается и как отключить',
  'welcome.photo.title': 'И одно твоё фото',
  'welcome.photo.lead':
    'С него двойник получает твоё лицо: для рилсов, обложек и паспорта.',
  'welcome.photo.how': 'Лицо прямо, дневной свет, без тёмных очков',
  'welcome.photo.own': 'Только своё фото, не чужое',
  'welcome.photo.pick': 'Выбрать фото',
  'welcome.photo.again': 'Выбрать другое',
  'welcome.photo.going': 'Загружаю…',
  'welcome.photo.failed': 'Фото не загрузилось. Попробуй ещё раз.',
  'road.open': 'Двойник не готов: шаг {n} из {total}',
  'road.go': 'Продолжить',
  'road.hide': 'Скрыть',
  'welcome.done.title': 'Двойник готов',
  'welcome.done.body':
    'Клуб, Telegram и SOUL на месте. Дальше работает агент, а ты рулишь.',
  'welcome.done.first':
    'Напиши агенту в чате — попроси первый рилс, план на неделю или ответ клиенту.',
  'topup.balance': 'Баланс',
  'topup.tokens': 'токенов',
  'topup.loading': 'Загружаю цены…',
  'topup.unavailable': 'Касса сейчас недоступна',
  'topup.best': 'выгоднее всех',
  'topup.rubles': 'Рублями',
  'topup.crypto': 'Криптой',
  'topup.inTheBot': 'Рубли и крипта оплачиваются в боте — кнопка его откроет.',
  'welcome.voice.title': 'Теперь голос',
  'welcome.voice.lead':
    'Двойник говорит твоим голосом. Запиши одно голосовое в боте, этого достаточно: дальше он звучит как ты.',
  'welcome.voice.how': 'Одно голосовое в боте, секунд пятнадцать',
  'welcome.voice.open': 'Записать в боте',
  'welcome.voice.check': 'Я записал',
  'welcome.done.soul':
    'Во вкладке SOUL лежит полный файл; двойник перечитывает его при каждом изменении.',
  'welcome.done.passport': 'Открыть цифровой паспорт',
  'welcome.done.go': 'Открыть мой профиль',
  'welcome.done.play': 'В улей',
  'profile.edit_profile': 'Редактировать профиль',
  'profile.display_name': 'Отображаемое имя',
  'profile.display_name_placeholder': 'Ваше имя',
  'profile.bio': 'О себе',
  'profile.bio_placeholder': 'Расскажите о себе...',
  'profile.social_links': 'Социальные сети',
  'profile.add_link': 'Добавить ссылку',
  'profile.public_profile': 'Публичный профиль',
  'profile.public_profile_hint':
    'Когда выключено, только вы видите свой профиль',
  'profile.viewProfile': 'Открыть профиль',
  'profile.save_error': 'Не удалось сохранить профиль. Попробуйте ещё раз.',

  // Common
  'common.back': 'Назад',
  'common.save': 'Сохранить',
  'common.saving': 'Сохранение...',
  'common.cancel': 'Отмена',
  'common.delete': 'Удалить',
  'common.go_home': 'На главную',
  'common.undo': 'Отменить',

  // Timeline Add Actions
  'timeline.addedTo': 'Добавлено на {track}',
  'timeline.addToStart': 'В начало',
  'timeline.addToEnd': 'В конец',
  'timeline.addAtPlayhead': 'На playhead',
  'timeline.replaceSelected': 'Заменить выбранное',

  // Assets Batch Mode
  'assets.selectMode': 'Режим выбора',
  'assets.addAll': 'Добавить все',
  'assets.selected': 'выбрано',
  'assets.clearSelection': 'Очистить',

  // Bottom Navigation
  'nav.feed': 'Лента',
  'nav.search': 'Поиск',
  'nav.create': 'Редактор',
  'nav.profile': 'Профиль',
  'nav.learn': 'Обучение',
  'nav.agent': 'Агент',
  'nav.agents': 'Агенты',
  'nav.hive': 'Игра', // cyrillic-ok
  'nav.tasks': 'Задачи', // cyrillic-ok
  'cardChat.label': 'Карточка #{n} — разговор с агентом',
  'cardChat.untitled': 'Карточка #{n} (на доске без названия)',
  'cardChat.close': 'Закрыть карточку',
  'cardChat.loading': 'Читаем историю карточки…',
  'cardChat.empty':
    'По этой карточке ещё не говорили. Попросите агента продолжить.',
  'cardChat.starter.state': 'Где сейчас эта задача?',
  'cardChat.starter.continue': 'Продолжи эту задачу',
  'cardChat.starter.lacks': 'Чего ещё не хватает в задаче?',
  'cardChat.placeholder': 'Напишите агенту про эту карточку…',
  'cardChat.send': 'Отправить',
  'cardChat.stop': 'Остановить агента',
  'cardChat.busy': 'работает…',
  'cardChat.thinking': 'Думаю…',
  'cardChat.viaA2A': 'через другого агента',
  'cardChat.verdict': 'Колонку ставит Королева по своему реестру',
  'cardChat.status.label': 'Работа по задаче',
  'cardChat.move.dropped': 'Не делаем',
  'cardChat.move.backlog': 'Вернуть в бэклог',
  'cardChat.move.confirm': 'Ещё раз: {label}',
  'cardChat.move.sending': 'Спрашиваю королеву…',
  'cardChat.move.failed': 'Королева не ответила — ничего не сдвинуто',
  'cardChat.col.backlog': 'Бэклог',
  'cardChat.col.blocked': 'Заблокирована',
  'cardChat.col.running': 'В работе',
  'cardChat.col.review': 'На ревью',
  'cardChat.col.done': 'Готово',
  'cardChat.col.dropped': 'Не делаем',
  'cardChat.work.thinking': 'Агент думает…',
  'cardChat.work.tool': 'Агент работает с {name}…',
  'cardChat.work.toolUnnamed': 'Агент работает с инструментом…',
  'cardChat.work.writing': 'Агент пишет ответ…',
  'cardChat.status.reading': 'Ищу PR по задаче…',
  'cardChat.status.none': 'Пока ни один PR не ссылается на задачу',
  'cardChat.status.unmeasured': 'GitHub не ответил — PR не проверены',
  'cardChat.status.retryAt':
    'Лимит GitHub — PR не проверены, снова после {time}',
  'cardChat.status.more': 'ещё {n} на GitHub',
  'cardChat.status.moreAtLeast': 'ещё не меньше {n} на GitHub',
  'cardChat.status.moreUnread': 'остальная история — на GitHub',
  'cardChat.pr.open': 'открыт',
  'cardChat.pr.draft': 'черновик',
  'cardChat.pr.merged': 'влит',
  'cardChat.pr.closed': 'закрыт',
  'cardChat.checks.pass': 'проверки прошли',
  'cardChat.checks.fail': 'проверка упала',
  'cardChat.checks.pending': 'проверки идут',
  'cardChat.checks.none': 'проверок нет',
  'cardChat.checks.unknown': 'проверки не прочитаны',
  'cardChat.tab.label': 'Что показать по карточке',
  'cardChat.tab.chat': 'Чат',
  'cardChat.tab.bee': 'Пчела в работе',
  'cardChat.bee.label': 'Журнал пчелы по карточке',
  'cardChat.bee.running': 'Пчела работает',
  'cardChat.bee.finished': 'Пчела закончила: {outcome}',
  'cardChat.bee.finishedBare': 'Пчела закончила',
  'cardChat.bee.calls': 'вызовов: {n}',
  'cardChat.bee.since': 'с {time}',
  'cardChat.bee.reading': 'Читаю журнал пчелы…',
  'cardChat.bee.off': 'Журнал пчелы на этом сервере ещё не подключён',
  'cardChat.bee.unmeasured': 'Королева не ответила — спрошу ещё раз',
  'cardChat.bee.stale': 'Связь пропала — показано последнее',
  'cardChat.bee.none': 'Пчела на эту карточку ещё не выходила',
  'cardChat.bee.empty': 'Пчела вышла, первые шаги вот-вот появятся',
  'cardChat.bee.thinking': 'думает…',
  'cardChat.bee.lines': '+{n} строк',
  'cardChat.bee.jump': 'К последним',
  'hive.loading': 'Открываем улей на t27.ai…',
  'hive.frameTitle': 'Улей — t27.ai/#/queen',
  'hive.openOutside': 'Открыть в браузере: t27.ai/#/queen ↗',
  'hive.stuck': 'Доска здесь не открылась.',
  'hive.insideGame':
    'Вы уже внутри игры: улей — это страница вокруг этого фрейма.',
  // Sign-in inside the game's TRI frame on t27.ai (LoginModal).
  'embed.signInTitle': 'Вход — в самом приложении',
  'embed.signInBody':
    'Telegram не пускает свой вход внутрь чужого сайта, а вход, сделанный в приложении, сюда не переносится. Откройте этот экран в приложении, чтобы работать под своим именем.',
  'embed.openApp': 'Открыть этот экран в приложении ↗',
  'nav.editor': 'Редактор',
  'nav.generate': 'Генерация',
  'nav.templates': 'Шаблоны',

  // Search Page
  'search.placeholder': 'Поиск пользователей, шаблонов...',
  'search.no_results': 'Ничего не найдено',
  'search.trending': 'Популярное',
  'search.discover': 'Найти авторов',
  'search.discover_hint': 'Ищите авторов и шаблоны',

  // Quick Actions (Long Press Menu)
  'quickActions.addToTimeline': 'На таймлайн',
  'quickActions.addToStart': 'В начало',
  'quickActions.preview': 'Превью',
  'quickActions.setAsBackground': 'Как фон',
  'quickActions.delete': 'Удалить',

  // Search
  'search.all': 'Все',

  // Canvas Controls
  'canvas.grid': 'Сетка',
  'canvas.safeZone': 'Безопасная зона',
  'canvas.resetZoom': 'Сбросить зум',

  // Toast Messages
  'toast.addedToTimeline': 'Добавлено на таймлайн',
  'toast.removedFromTimeline': 'Удалено с таймлайна',
  'toast.copied': 'Скопировано',
  'toast.assetUploaded': 'Файл загружен',
  'toast.uploadFailed': 'Ошибка загрузки',
  'toast.undo': 'Отменить',

  // Collections
  'assets.collections': 'Коллекции',
  'assets.newCollection': 'Новая коллекция',
  'assets.allAssets': 'Все ассеты',
  'assets.collectionName': 'Название коллекции...',
  'assets.noCollections': 'Пока нет коллекций',
  'assets.createFirst': 'Создайте первую коллекцию',
  'assets.addToCollection': 'Добавить в коллекцию',
  'actions.rename': 'Переименовать',
  'actions.delete': 'Удалить',
  'actions.clearAll': 'Очистить всё',

  // Recent & Favorites
  'assets.recent': 'Недавние',
  'assets.favorites': 'Избранное',
  'assets.noRecent': 'Нет недавних ассетов',
  'assets.noFavorites': 'Нет избранного',

  // Time
  'time.justNow': 'Только что',
  'time.minAgo': ' мин',
  'time.hourAgo': ' ч',
  'time.dayAgo': ' д',

  // Empty States
  'empty.feed.title': 'Пока нет видео',
  'empty.feed.description': 'Будьте первым, кто поделится чем-то классным!',
  'empty.feed.action': 'Исследовать',
  'empty.search.title': 'Поиск видео',
  'empty.search.description': 'Находите авторов, шаблоны и звуки',
  'empty.search.noResults': 'Ничего не найдено',
  'empty.search.tryDifferent': 'Попробуйте другие ключевые слова',
  'empty.messages.title': 'Нет сообщений',
  'empty.messages.description': 'Начните разговор с кем-нибудь',
  'empty.messages.action': 'Начать чат',
  'empty.notifications.title': 'Нет уведомлений',
  'empty.notifications.description': 'Вы в курсе всех событий!',
  'empty.likes.title': 'Нет лайков',
  'empty.likes.description': 'Видео, которые вам понравились, появятся здесь',
  'empty.bookmarks.title': 'Нет сохранённых видео',
  'empty.bookmarks.description': 'Сохраняйте видео для просмотра позже',
  'empty.bookmarks.action': 'Исследовать',
  'empty.followers.title': 'Пока нет подписчиков',
  'empty.followers.description': 'Делитесь видео, чтобы получить подписчиков',
  'empty.following.title': 'Вы ни на кого не подписаны',
  'empty.following.description': 'Найдите интересных авторов',
  'empty.following.action': 'Найти',
  'empty.drafts.title': 'Нет черновиков',
  'empty.drafts.description': 'Незаконченные видео появятся здесь',
  'empty.drafts.action': 'Создать видео',
  'empty.assets.title': 'Нет ассетов',
  'empty.assets.description': 'Загрузите изображения, видео или аудио',
  'empty.assets.action': 'Загрузить',
  'empty.trending.title': 'Нет трендов',
  'empty.trending.description': 'Загляните позже за трендовым контентом',
  'empty.sounds.title': 'Нет сохранённых звуков',
  'empty.sounds.description': 'Сохраняйте звуки для использования в видео',
  'empty.sounds.action': 'Обзор звуков',
  'empty.archive.title': 'Архив пуст',
  'empty.archive.description': 'Архивированный контент появится здесь',
  'empty.history.title': 'Нет истории просмотров',
  'empty.history.description': 'Просмотренные видео появятся здесь',

  // Onboarding
  'onboarding.welcome.title': 'Добро пожаловать в Trinity S³AI',
  'onboarding.welcome.description': 'Создавайте потрясающие AI-видео за минуты',
  'onboarding.create.title': 'Создавайте с AI',
  'onboarding.create.description':
    'Генерируйте видео, изображения и липсинк-аватары',
  'onboarding.discover.title': 'Открывайте контент',
  'onboarding.discover.description': 'Исследуйте трендовые видео и авторов',
  'onboarding.share.title': 'Делитесь и растите',
  'onboarding.share.description': 'Показывайте свои работы всему миру',
  'onboarding.community.title': 'Присоединяйтесь к сообществу',
  'onboarding.community.description': 'Общайтесь с другими авторами',
  'onboarding.back': 'Назад',
  'onboarding.next': 'Далее',
  'onboarding.getStarted': 'Начать',
  'onboarding.skip': 'Пропустить',

  // ===============================
  // Token Page (Investor Pitch)
  // ===============================

  // Header
  'token.nav.home': 'Главная',
  'token.nav.editor': 'Редактор',

  // Hero
  'token.hero.badge': 'Язык для безопасного Vibe Coding',
  'token.hero.title': 'Trinity S³AI — Компилируй AI-код в продакшн-агентов',
  'token.hero.tagline':
    'Компилятор проверяет @spec. Встроенные платежи. BEAM fault tolerance. Accept All без страха.',
  'token.hero.description':
    '45% AI-кода содержит уязвимости. Trinity S³AI компилирует AI-генерированный код в надёжных BEAM-агентов с обязательными @spec проверками и встроенным платёжным слоем. 10 строк Trinity S³AI вместо 120 строк Java.',
  'token.hero.stats.bugs': 'AI-кода с уязвимостями*',
  'token.hero.stats.vibee': 'с проверкой @spec',
  'token.hero.stats.safetyNet': '= безопасность на этапе компиляции',
  'token.hero.karpathy.quote':
    '"Это даже не кодинг - я просто вижу, говорю, запускаю и копирую-вставляю, и это в основном работает."',
  'token.hero.karpathy.cite':
    "— Андрей Карпатый (придумал термин 'Vibe Coding', февраль 2025)",
  'token.hero.footnote': '*Veracode 2025 GenAI Security Report',
  'token.hero.cta.editor': 'Открыть редактор',
  'token.hero.cta.docs': 'Документация',
  'token.hero.cta.demo': 'Попробовать демо',

  // Killer Feature Section
  'token.killer.badge': 'KILLER FEATURE',
  'token.killer.title': 'spec.yml → Готовый плагин со 100% покрытием тестами',
  'token.killer.subtitle': 'Один YAML файл → Продакшн-код автоматически',
  'token.killer.description':
    'Опишите поведение на простом языке. Получите готовый плагин с тестами, документацией и типобезопасностью. Это то, что делает Trinity S³AI стоящим миллиарды.',
  'token.killer.stats.time': '5 минут',
  'token.killer.stats.time_before': 'vs 40 часов',
  'token.killer.stats.cost': '$0',
  'token.killer.stats.cost_before': 'vs $2,000',
  'token.killer.stats.quality': '100% покрытие тестами',
  'token.killer.stats.quality_before': 'Гарантировано',

  // Killer Feature - How It Works
  'token.killer.how.title': 'Как Это Работает',
  'token.killer.how.step1.title': '1. Напишите spec.yml',
  'token.killer.how.step1.desc':
    'Опишите поведение на простом языке с тест-кейсами',
  'token.killer.how.step2.title': '2. Запустите генератор',
  'token.killer.how.step2.desc': 'vibee generate honeycomb/ваш_плагин',
  'token.killer.how.step3.title': '3. Получите готовый плагин',
  'token.killer.how.step3.desc':
    'Функции, тесты, документация, типы - всё сгенерировано',
  'token.killer.how.step4.title': '4. Реализуйте и тестируйте',
  'token.killer.how.step4.desc': 'Напишите реализацию, тесты уже проходят',

  // Killer Feature - Example
  'token.killer.example.title': 'Реальный пример: Telegram Bot',
  'token.killer.example.input': '400 строк YAML',
  'token.killer.example.output': '5,000+ строк кода',
  'token.killer.example.behaviors': '15 поведений',
  'token.killer.example.tests': '75 тест-кейсов',
  'token.killer.example.functions': '20 функций',
  'token.killer.example.coverage': '100% покрытие тестами',

  // Market Comparison
  'token.comparison.title': 'Лучше чем Copilot, Cursor, Devin',
  'token.comparison.subtitle': 'Рынок генерации кода $10B',
  'token.comparison.copilot.name': 'GitHub Copilot',
  'token.comparison.copilot.price': '$100/месяц',
  'token.comparison.copilot.what': 'Сниппеты кода',
  'token.comparison.copilot.tests': 'Нет',
  'token.comparison.copilot.docs': 'Нет',
  'token.comparison.cursor.name': 'Cursor AI',
  'token.comparison.cursor.price': '$20/месяц',
  'token.comparison.cursor.what': 'Файлы кода',
  'token.comparison.cursor.tests': 'Нет',
  'token.comparison.cursor.docs': 'Нет',
  'token.comparison.devin.name': 'Devin AI',
  'token.comparison.devin.price': '$500/месяц',
  'token.comparison.devin.what': 'Полные проекты',
  'token.comparison.devin.tests': 'Иногда',
  'token.comparison.devin.docs': 'Иногда',
  'token.comparison.vibee.name': 'Trinity S³AI',
  'token.comparison.vibee.price': '$50/месяц',
  'token.comparison.vibee.what': 'Готовые плагины',
  'token.comparison.vibee.tests': '100% гарантия',
  'token.comparison.vibee.docs': 'Полная документация',

  // Savings Calculator
  'token.savings.title': 'Рассчитайте вашу экономию',
  'token.savings.subtitle':
    'Посмотрите сколько времени и денег экономит Trinity S³AI',
  'token.savings.plugins_per_month': 'Плагинов в месяц',
  'token.savings.time_saved': 'Сэкономлено времени',
  'token.savings.cost_saved': 'Сэкономлено денег',
  'token.savings.hours': 'часов/месяц',
  'token.savings.dollars': '$/месяц',
  'token.savings.cta': 'Начать экономить',

  // spec.yml Example
  'token.spec.title': 'Пример spec.yml',
  'token.spec.subtitle': 'Посмотрите как это просто',
  'token.spec.input.title': 'Вход: spec.yml (400 строк)',
  'token.spec.input.code': `name: telegram_bot
version: 2.0.0
description: Telegram бот с 45+ функциями

behaviors:
  - name: user_first_start
    given: Новый пользователь отправляет /start
    when: Создать запись пользователя и показать приветствие
    then: Пользователь создан, показан выбор языка
    test_cases:
      - name: new_user_no_ref
        input: {user_id: 123, username: "john"}
        expected: {created: true, scene: "welcome", bonus: 0}
      
      - name: new_user_with_ref
        input: {user_id: 123, ref: 456}
        expected: {created: true, referrer: 456, bonus: 100}

functions:
  - name: create_user
    params: {telegram_id: int, username: str?, language: str}
    returns: User

types:
  User:
    id: int
    telegram_id: int
    username: str?
    balance: int`,
  'token.spec.output.title': 'Выход: Готовый плагин (5,000+ строк)',
  'token.spec.output.files': 'Сгенерированные файлы:',
  'token.spec.output.file1': 'src/telegram_bot.gleam - Сигнатуры функций',
  'token.spec.output.file2': 'test/telegram_bot_test.gleam - 75 юнит-тестов',
  'token.spec.output.file3': 'README.md - Полная документация',
  'token.spec.output.file4': 'manifest.json - Метаданные плагина',
  'token.spec.output.file5': 'types.gleam - Определения типов',

  // Vibe Coding Section
  'token.vibe.title': 'Что такое Vibe Coding?',
  'token.vibe.definition':
    "Термин придумал Андрей Карпатый (OpenAI, Tesla) в феврале 2025. Разработчики полностью доверяют AI писать код, нажимая 'Accept All' не читая диффы. Быстро, но рискованно: 45% AI-кода содержит уязвимости.",
  'token.vibe.stats.vulnerabilities': 'AI-кода содержит уязвимости',
  'token.vibe.stats.yc': 'стартапов YC имеют 95%+ AI-кода',
  'token.vibe.stats.snippets.value': '1 из 3',
  'token.vibe.stats.snippets.label': 'AI-сниппетов с уязвимостями',
  'token.vibe.stats.source.veracode': 'Veracode 2025',
  'token.vibe.stats.source.yc': 'Y Combinator 2025',
  'token.vibe.stats.source.academic': 'Исследования',
  'token.vibe.flow.without': 'Vibe Coding без Trinity S³AI',
  'token.vibe.flow.with': 'Vibe Coding с Trinity S³AI',
  'token.vibe.flow.acceptAll': '✓ Accept All',
  'token.vibe.flow.securityBugs': 'Уязвимости',
  'token.vibe.flow.productionIncident': 'Авария в проде',
  'token.vibe.flow.specCheck': '@spec проверка',
  'token.vibe.flow.safeDeployment': 'Безопасный деплой',
  'token.vibe.conclusion.bold': 'Trinity S³AI создан для этой реальности.',
  'token.vibe.conclusion.text':
    'Правила встроены в грамматику языка, не в промпты.',

  // Origin Story
  'token.origin.title':
    'Я понял проблему vibe coding раньше, чем появился термин',
  'token.origin.ch1.title': 'Vibe coding = полное доверие AI',
  'token.origin.ch1.quote':
    "\"Я работал с LLM-агентами задолго до термина 'vibe coding'. И каждый раз одна проблема: AI игнорирует правила, которые ты ему даёшь. Пишу 'сначала тесты' — он забывает. Снова и снова.\"",
  'token.origin.ch1.explanation':
    'Промпты не работают. Контекст теряется. Правила обходятся. Это и есть главная проблема vibe coding — нет enforcement.',
  'token.origin.ch2.title': '@spec = страховка для vibe coding',
  'token.origin.ch2.quote':
    '"Когда ты нажимаешь Accept All в Cursor или Claude Code, AI-код попадает в компилятор Trinity S³AI. Если нет @spec — код не скомпилируется. Физически невозможно задеплоить непротестированный агент."',
  'token.origin.ch2.before': 'Vibe coding без Trinity S³AI',
  'token.origin.ch2.after': 'Vibe coding с Trinity S³AI',
  'token.origin.ch3.title': 'Accept All безопасно с декораторами',
  'token.origin.ch3.quote':
    '"AI редко добавляет retry, timeout, circuit breaker. В Trinity S³AI это одна строка — декоратор. Accept All и получи production-ready код."',
  'token.origin.conclusion':
    'Trinity S³AI — единственный DSL, где vibe coding становится безопасным. Правила в грамматике, не в промптах.',

  // Problem Section
  'token.problem.title': 'Проблема vibe coding — AI-код в продакшене',
  'token.problem.security.title': '45% AI-кода с уязвимостями',
  'token.problem.security.text':
    'SQL Injection, XSS, Command Injection — топ ошибок LLM. Veracode 2025: почти половина AI-кода небезопасна.',
  'token.problem.hangover.title': 'Vibe coding hangover',
  'token.problem.hangover.text':
    'SaaStr инцидент: AI-агент удалил production базу данных. Без проверок AI может сделать что угодно.',
  'token.problem.gap.title': 'Comprehension gap',
  'token.problem.gap.text':
    'Разработчики не понимают AI-код, который деплоят. Когда ломается — не знают как чинить.',

  // Fail Section
  'token.fail.title': 'Почему текущие фреймворки не подходят',
  'token.fail.config.title': 'Config-файлы без гарантий',
  'token.fail.config.text':
    'Chaining-библиотеки не дают формальных гарантий поведения: промпт меняется — всё ломается.',
  'token.fail.tests.title': 'Тесты не обязательны',
  'token.fail.tests.text':
    'Можно выкатить агента без единой проверки. Нет enforced TDD/BDD.',
  'token.fail.payments.title': 'Платежи — отдельно',
  'token.fail.payments.text':
    'Платежи и безопасность всегда «прикручиваются» отдельно, нет единой модели для транзакций.',

  // Solution Section
  'token.solution.title': 'Vibe-кодь смело — @spec поймает ошибки',
  'token.solution.p1.bold':
    'Trinity S³AI — это DSL для безопасного vibe coding.',
  'token.solution.p1.text':
    'Когда AI генерирует код, он попадает в компилятор, который требует @spec для каждого tool/agent.',
  'token.solution.p2.text':
    'Ты можешь нажимать Accept All сколько угодно — если нет спецификации Given–When–Then,',
  'token.solution.p2.bold': 'код физически не скомпилируется.',
  'token.solution.p3':
    'На выходе — production-ready агент на BEAM VM с 99.9999999% uptime. Даже vibe-coded.',

  // Code Comparison
  'token.code.title': 'Vibe-кодь быстрее на Trinity S³AI',
  'token.code.subtitle':
    'Меньше кода = меньше мест для AI-ошибок. 10 строк Trinity S³AI vs 120 строк Java.',
  'token.code.note':
    'Trinity S³AI автоматически генерирует boilerplate, обработку ошибок, retry-логику и типы. Разработчик пишет только бизнес-логику.',

  // Compilation
  'token.compilation.title': 'Во что компилируется Trinity S³AI',
  'token.compilation.subtitle':
    'Trinity S³AI DSL → Gleam → BEAM bytecode. Посмотрите трансформацию.',
  'token.compilation.step1': 'Декларативный код',
  'token.compilation.step2': 'Type-safe код для BEAM',
  'token.compilation.step3': 'Erlang bytecode',
  'token.compilation.hotReload': 'Hot code reload',
  'token.compilation.supervision': 'Supervision trees',
  'token.compilation.ets': 'ETS caching',
  'token.compilation.distributed': 'Distributed actors',
  'token.compilation.persistent': 'Persistent state',
  'token.compilation.faultIsolation': 'Fault isolation',
  'token.compilation.note':
    '10 строк Trinity S³AI превращаются в ~30 строк типизированного Gleam кода с retry, cache, timeout и error handling. На выходе — отказоустойчивый BEAM процесс.',

  // Syntax Comparison
  'token.syntax.title': 'Сравнение синтаксиса языка Trinity S³AI',
  'token.syntax.subtitle':
    'Все 25 синтаксических возможностей с реальными примерами кода - Нажмите на вкладки для изучения',
  'token.syntax.tabs.all': 'Все (25)',
  'token.syntax.tabs.core': 'Основные (5)',
  'token.syntax.tabs.operators': 'Операторы (5)',
  'token.syntax.tabs.patterns': 'Паттерны (5)',
  'token.syntax.tabs.advanced': 'Продвинутые (5)',
  'token.syntax.tabs.types': 'Типы (5)',

  // Syntax Features Showcase
  'token.syntaxShowcase.badge': '7 Уникальных Возможностей',
  'token.syntaxShowcase.title.unique': 'Уникальные Trinity S³AI',
  'token.syntaxShowcase.title.syntax': 'Синтаксические Возможности',
  'token.syntaxShowcase.subtitle':
    'Мощные возможности, которые существуют только в Trinity S³AI - дающие вам суперсилы, которых нет в других языках',

  // All Features List
  'token.allFeatures.title':
    'Полный список: Все 25 синтаксических возможностей Trinity S³AI',
  'token.allFeatures.subtitle':
    'Каждая возможность, которая делает Trinity S³AI уникальным',
  'token.allFeatures.core': 'Основные возможности (5)',
  'token.allFeatures.operators': 'Операторы (5)',
  'token.allFeatures.patterns': 'Паттерны (5)',
  'token.allFeatures.advanced': 'Продвинутые (5)',
  'token.allFeatures.types': 'Типы (5)',

  // 25 Syntax Features
  'token.feature.1.title': '1. Pipe Оператор',
  'token.feature.2.title': "2. Сопоставление с образцом и Guard'ами",
  'token.feature.3.title': '3. Списковые выражения',
  'token.feature.4.title': '4. Методы расширения (55+)',
  'token.feature.5.title': '5. Try Оператор (Обработка ошибок)',
  'token.feature.6.title': '6. Декораторы (52 встроенных)',
  'token.feature.7.title': '7. Умные конструкторы',
  'token.feature.8.title': '8. SQL DSL',
  'token.feature.9.title': '9. Секции операторов',
  'token.feature.10.title': '10. With выражение',
  'token.feature.11.title': '11. Деструктуризация',
  'token.feature.12.title': '12. Опциональная цепочка',
  'token.feature.13.title': '13. Guard условия',
  'token.feature.14.title': '14. Менеджеры контекста',
  'token.feature.15.title': '15. Сигилы',
  'token.feature.16.title': '16. Оператор диапазона',
  'token.feature.17.title': '17. Elvis оператор',
  'token.feature.18.title': '18. Spread оператор',
  'token.feature.19.title': '19. Псевдонимы типов',
  'token.feature.20.title': '20. Непрозрачные типы',
  'token.feature.21.title': '21. Builder паттерн',
  'token.feature.22.title': '22. JSON Derive',
  'token.feature.23.title': '23. Async/Await',
  'token.feature.24.title': '24. Tap оператор (Отладка)',
  'token.feature.25.title': '25. Условный Pipe (Result)',

  // Unique Features
  'token.uniqueFeature.badge': 'Только в Trinity S³AI',
  'token.uniqueFeature.4pipes.title': '4 Pipe оператора',
  'token.uniqueFeature.4pipes.desc':
    'В большинстве языков 0-1 pipe оператор. В Trinity S³AI их 4 специализированных варианта для разных случаев.',
  'token.uniqueFeature.4pipes.standard': 'Стандартный',
  'token.uniqueFeature.4pipes.tap': 'Tap (Отладка)',
  'token.uniqueFeature.4pipes.conditional': 'Условный',
  'token.uniqueFeature.4pipes.indexed': 'Индексированный',
  'token.uniqueFeature.52decorators.title': '52 встроенных декоратора',
  'token.uniqueFeature.52decorators.desc':
    'В большинстве языков 0-10 декораторов. В Trinity S³AI 52 production-ready декоратора для AI агентов.',
  'token.uniqueFeature.operatorSections.title': 'Секции операторов',
  'token.uniqueFeature.operatorSections.desc':
    'Частичное применение операторов - пишите (> 5) вместо fn(x) { x > 5 }',

  // Comparison Table
  'token.comparison.python': 'Python',
  'token.comparison.typescript': 'TypeScript',
  'token.comparison.rust': 'Rust',
  'token.comparison.go': 'Go',
  'token.comparison.gleam': 'Gleam',
  'token.comparison.typeSystem': 'Система типов',
  'token.comparison.staticTypes': 'Статическая типизация',
  'token.comparison.typeInference': 'Вывод типов',
  'token.comparison.patternMatching': 'Сопоставление с образцом',
  'token.comparison.algebraicTypes': 'Алгебраические типы',
  'token.comparison.syntaxFeatures': 'Синтаксические возможности',
  'token.comparison.decorators': 'Декораторы',
  'token.comparison.pipeOperator': 'Pipe оператор',
  'token.comparison.tryOperator': 'Try оператор',
  'token.comparison.asyncAwait': 'Async/Await',
  'token.comparison.resilience': 'Устойчивость и надежность',
  'token.comparison.builtinRetry': 'Встроенный Retry',
  'token.comparison.circuitBreaker': 'Circuit Breaker',
  'token.comparison.timeout': 'Timeout',
  'token.comparison.caching': 'Кеширование',
  'token.comparison.supervisionTrees': 'Supervision Trees',
  'token.comparison.vectorSearch': 'Векторный поиск',
  'token.comparison.embeddings': 'Эмбеддинги',
  'token.comparison.platformIntegrations': 'Интеграции с платформами',
  'token.comparison.telegramBot': 'Telegram Bot',
  'token.comparison.webhooks': 'Webhooks',
  'token.comparison.validationTesting': 'Валидация и тестирование',
  'token.comparison.runtimeValidation': 'Runtime валидация',
  'token.comparison.specTesting': 'Spec тестирование',
  'token.comparison.propertyTesting': 'Property тестирование',
  'token.comparison.performance': 'Производительность',
  'token.comparison.compilation': 'Компиляция',
  'token.comparison.hotReload': 'Hot Reload',
  'token.comparison.concurrency': 'Конкурентность',
  'token.comparison.memorySafety': 'Безопасность памяти',
  'token.comparison.developerExperience': 'Опыт разработчика',
  'token.comparison.learningCurve': 'Кривая обучения',
  'token.comparison.errorMessages': 'Сообщения об ошибках',
  'token.comparison.tooling': 'Инструменты',
  'token.comparison.productionReady': 'Готовность к продакшену',
  'token.comparison.faultTolerance': 'Отказоустойчивость',
  'token.comparison.distributed': 'Распределенность',
  'token.comparison.observability': 'Наблюдаемость',
  'token.comparison.battleTested': 'Проверено в бою',
  'token.comparison.fullSupport': 'Полная поддержка / Отлично',
  'token.comparison.partialSupport': 'Частичная поддержка / Ограничено',
  'token.comparison.summary': 'Итоги',

  // Decorators
  'token.decorators.title': 'Accept All безопасно с декораторами',
  'token.decorators.subtitle':
    'AI редко добавляет retry, timeout, circuit breaker. В Trinity S³AI — это одна строка. 12 декораторов, 6,500+ использований.',
  'token.decorators.tabs.all': 'Все',
  'token.decorators.tabs.core': 'Основное',
  'token.decorators.tabs.resilience': 'Устойчивость',
  'token.decorators.tabs.types': 'Типы',
  'token.decorators.tabs.integrations': 'Интеграции',
  'token.decorators.spec.usage': '3,462 использований',
  'token.decorators.spec.desc':
    'TDD-first: код не компилируется без спецификации (Given-When-Then)',
  'token.decorators.impl.usage': '1,484 использований',
  'token.decorators.impl.desc':
    'Маркер реализации после @spec. Связывает спецификацию с кодом.',
  'token.decorators.retry.usage': '188 использований',
  'token.decorators.retry.desc':
    'Автоматические повторы с exponential/linear/constant backoff',
  'token.decorators.timeout.usage': '170 использований',
  'token.decorators.timeout.desc':
    'Ограничение времени выполнения. Защита от зависших вызовов.',
  'token.decorators.circuit.usage': '138 использований',
  'token.decorators.circuit.desc':
    'Паттерн "автоматический выключатель" — защита от каскадных сбоев',
  'token.decorators.cache.usage': '158 использований',
  'token.decorators.cache.desc':
    'ETS-кеширование с TTL. Мгновенный доступ к горячим данным.',
  'token.decorators.builder.usage': '403 использования',
  'token.decorators.builder.desc':
    'Builder pattern + автоматический to_json() метод',
  'token.decorators.derive.usage': '231 использование',
  'token.decorators.derive.desc':
    'Автоматическая JSON сериализация/десериализация',
  'token.decorators.enum.usage': '137 использований',
  'token.decorators.enum.desc':
    'Авто to_string() / from_string() для перечислений',
  'token.decorators.crud.usage': '64 использования',
  'token.decorators.crud.desc': 'Автоматические CRUD операции для БД сущностей',
  'token.decorators.llm.usage': '200+ использований',
  'token.decorators.llm.desc':
    'Подключение LLM провайдера. Поддержка 19+ моделей.',
  'token.decorators.telegram.usage': '150+ использований',
  'token.decorators.telegram.desc':
    'Telegram MTProto интеграция. Bot API и UserBot режимы.',
  'token.decorators.http.usage': '80+ использований',
  'token.decorators.http.desc':
    'Декларативные HTTP запросы. REST API за одну строку.',
  'token.decorators.paywall.usage': '50+ использований',
  'token.decorators.paywall.desc':
    'Платёжный шлюз перед действием. Крипта + фиат + Telegram Stars.',
  'token.decorators.fullExampleTitle':
    'Полный пример: Escrow-агент для маркетплейса',

  // Demo
  'token.demo.title': 'Пример: агент для маркетплейса за 15 минут',
  'token.demo.intro':
    'Представьте маркетплейс цифровых услуг. Продавцы и покупатели общаются с агентом: он помогает подобрать исполнителя, согласовать цену, забронировать деньги в escrow и автоматически выплатить после выполнения задачи.',
  'token.demo.step1.title': 'Опиши логику в DSL',
  'token.demo.step1.text': 'Спецификации + сценарии',
  'token.demo.step2.title': 'Скомпилируй',
  'token.demo.step2.text': 'Тесты проходят → агент готов',
  'token.demo.step3.title': 'Деплой на BEAM',
  'token.demo.step3.text': '99.9999999% uptime',
  'token.demo.step4.title': 'Подключи платежи',
  'token.demo.step4.text': 'Крипта + фиат + escrow',
  'token.demo.result':
    'Разработчик получает не «чатботик», а промышленный компонент, который можно пустить в оборот.',

  // Features
  'token.features.title': 'Продукт — из чего состоит Trinity S³AI',
  'token.features.dsl.title': 'Trinity S³AI DSL',
  'token.features.dsl':
    'Язык для описания логики и ограничений агента с обязательными спецификациями.',
  'token.features.beam.title': 'BEAM Runtime',
  'token.features.beam':
    'Кластер с авто-рекавери, миллионами lightweight-процессов и 99.9999999% uptime.',
  'token.features.mcp.title': 'MCP Native',
  'token.features.mcp':
    'Глубокие интеграции с Claude, Cursor и инструментами для разработчиков.',
  'token.features.payments.title': 'Payments Layer',
  'token.features.payments':
    'Крипта, фиат, P2P escrow — под управлением агента по заданным правилам.',
  'token.features.devex.title': 'Dev Experience',
  'token.features.devex':
    'CLI, SDK, one-command deploy, интеграции с CI/CD и тестовыми раннерами.',
  'token.features.rainbow.title': 'Rainbow Bridge',
  'token.features.rainbow':
    'E2E тесты на реальных Telegram аккаунтах. Не моки — живые проверки.',

  // ICP
  'token.icp.title': 'Для кого мы строим Trinity S³AI',
  'token.icp.saas.badge': 'B2B SaaS',
  'token.icp.saas':
    'Компании, которые хотят встроить агентов в свой продукт (support, sales, ops) с контролируемым поведением.',
  'token.icp.fintech.badge': 'Финтех & Маркетплейсы',
  'token.icp.fintech.text':
    'Платформы с транзакциями, где агент должен управлять деньгами по строгим правилам.',
  'token.icp.agencies.badge': 'Студии & Агентства',
  'token.icp.agencies.text':
    'Команды, которые строят кастомных AI-агентов для клиентов и хотят промышленный стек.',

  // Moat
  'token.moat.title': 'Почему это сложно повторить',
  'token.moat.dsl.title': 'Единственный compiled DSL для AI-агентов на BEAM',
  'token.moat.dsl.text': 'Конкуренты — это библиотеки и конфиги, не языки.',
  'token.moat.tdd.title': 'Enforced TDD/BDD',
  'token.moat.tdd.text':
    'В архитектуру зашито требование спецификаций и тестов до компиляции.',
  'token.moat.payments.title': 'Нативный слой платежей и escrow',
  'token.moat.payments.text':
    'Не просто «подключи Stripe», а единая модель денег в DSL.',
  'token.moat.templates.title': 'Аккумуляция доменных шаблонов',
  'token.moat.templates.text':
    'Со временем Trinity S³AI копит готовые «агенты по отраслям», усиливая moat.',

  // Business
  'token.business.title': 'Как Trinity S³AI зарабатывает',
  'token.business.saas.title': 'Подписка (SaaS)',
  'token.business.saas.text':
    'Тарифы по количеству агентов, интеграций, транзакций и среде (dev/prod).',
  'token.business.month': 'мес',
  'token.business.usage.title': 'По использованию',
  'token.business.usage.text':
    'Небольшая комиссия с проходящих через агентов платежей и escrow-операций.',
  'token.business.enterprise.title': 'Enterprise',
  'token.business.enterprise.text':
    'On-prem/частные кластеры, SLA, консалтинг и кастомные интеграции.',
  'token.business.custom': 'По запросу',

  // Traction
  'token.traction.title': 'Где мы сейчас',
  'token.traction.loc': 'LOC в кодовой базе',
  'token.traction.mcp': 'MCP инструментов',
  'token.traction.ai': 'AI-интеграций',
  'token.traction.payments': 'Платежных партнеров',
  'token.traction.scenes': 'Готовых bot scenes',

  // Market
  'token.market.title': 'Рынок и момент',
  'token.market.p1':
    'Рынок AI-агентов растет с CAGR около 46%, а совокупный объём к 2034 году оценивается в $69 миллиардов.',
  'token.market.p2':
    'Инвесторы смещаются от «голых LLM» к инфраструктуре и devtools, которые позволяют делать надежные продукты поверх моделей.',
  'token.market.vc': 'AI доля в VC',

  // Competitors
  'token.competitors.title': 'Детальное сравнение с конкурентами',
  'token.competitors.subtitle': '8 ведущих AI Agent фреймворков 2025 года',
  'token.competitors.feature': 'Feature',
  'token.competitors.vibeSafe': 'Vibe Coding Safe',
  'token.competitors.specEnforced': '@spec enforced',
  'token.competitors.compileTime': 'Compile-time Checks',
  'token.competitors.typeSafety': 'Type Safety',
  'token.competitors.enforcedTests': 'Enforced Tests',
  'token.competitors.required': 'Required',
  'token.competitors.optional': 'Optional',
  'token.competitors.runtime': 'Runtime',
  'token.competitors.dynamic': 'Dynamic',
  'token.competitors.language': 'Language',
  'token.competitors.vmRuntime': 'VM / Runtime',
  'token.competitors.uptimeSla': 'Uptime SLA',
  'token.competitors.hotReload': 'Hot Code Reload',
  'token.competitors.dsl': 'DSL',
  'token.competitors.compiled': 'Compiled',
  'token.competitors.none': 'None',
  'token.competitors.minimal': 'Minimal',
  'token.competitors.config': 'Config',
  'token.competitors.pipeline': 'Pipeline',
  'token.competitors.visual': 'Visual',
  'token.competitors.multiAgent': 'Multi-Agent',
  'token.competitors.visualBuilder': 'Visual Builder',
  'token.competitors.ragSupport': 'RAG Support',
  'token.competitors.limited': 'Limited',
  'token.competitors.best': 'Best',
  'token.competitors.builtinPayments': 'Built-in Payments',
  'token.competitors.partners': '9 partners + escrow',
  'token.competitors.crypto': 'Crypto',
  'token.competitors.web3': 'Web3 / Blockchain',
  'token.competitors.full': 'Full',
  'token.competitors.telegramNative': 'Telegram Native',
  'token.competitors.mtproto': 'MTProto',
  'token.competitors.botApi': 'Bot API',
  'token.competitors.safetyReliability': 'Safety & Reliability',
  'token.competitors.runtimePerformance': 'Runtime & Performance',
  'token.competitors.featuresCategory': 'Features',
  'token.competitors.integration': 'Integration',
  'token.competitors.langchainDesc':
    'Самый популярный LLM-фреймворк. Отличная экосистема, но нет compile-time safety.',
  'token.competitors.autogenDesc':
    'Multi-agent conversations. Сильная интеграция с Azure, но Python runtime.',
  'token.competitors.crewaiDesc':
    'Role-based multi-agent. Простой API, но только sequential workflows.',
  'token.competitors.elizaosDesc':
    'Web3-first агенты. Полная интеграция с блокчейнами, но без enforced tests.',
  'token.competitors.haystackDesc':
    'Лучший для RAG и поиска. Pipeline-based, но limited multi-agent support.',
  'token.competitors.difyDesc':
    'Visual builder для AI apps. No-code подход, но нет type safety.',
  'token.competitors.conclusion':
    'Trinity S³AI — единственный фреймворк с compile-time safety для vibe coding. @spec enforcement + BEAM runtime = production-ready агенты без страха.',

  // Roadmap
  'token.roadmap.title': 'Дорожная карта',
  'token.roadmap.q1.date': '0–6 месяцев',
  'token.roadmap.q1.title': 'Публичный релиз',
  'token.roadmap.q1.text':
    'DSL, документация, первые шаблоны агентов, 2–3 пилота.',
  'token.roadmap.q2.date': '6–12 месяцев',
  'token.roadmap.q2.title': 'Биллинг и маркетплейс',
  'token.roadmap.q2.text':
    'Usage-based, маркетплейс шаблонов, активный devrel.',
  'token.roadmap.q3.date': '12–24 месяца',
  'token.roadmap.q3.title': 'Enterprise и партнерства',
  'token.roadmap.q3.text':
    'Выход на MRR, enterprise-кейсы, партнерства с платежными и AI-платформами.',

  // Team
  'token.team.title': 'Команда',
  'token.team.founder.name': 'Дмитрий Васильев',
  'token.team.founder.bio':
    'Инженер и консультант в области AI-агентов, devtools и цифровых клонов. Опыт построения AI-сервисов, автоматизации контент-маркетинга и создания DSL-подходов к разработке.',
  'token.team.hiring':
    'Планируется усиление экспертизой в финтех-платежах, enterprise-sales и развитии open-source-комьюнити.',

  // Ask
  'token.ask.title': 'Запрос',
  'token.ask.use.title': 'Использование средств:',
  'token.ask.use.item1': 'Развитие ядра Trinity S³AI DSL и BEAM-инфраструктуры',
  'token.ask.use.item2': 'Упаковка продукта (CLI, SDK, документация)',
  'token.ask.use.item3': 'Программа пилотов с B2B-компаниями',
  'token.ask.use.item4': 'Усиление команды (финтех, devrel, enterprise-sales)',
  'token.ask.goal':
    'Цель раунда — выйти на устойчивый MRR и 2–3 эталонных кейса по агентам с реальными транзакциями в течение 18–24 месяцев.',

  // CTA
  'token.cta.title': 'Свяжитесь с нами',
  'token.cta.subtitle': 'Обсудим пилот, инвестиции или партнёрство.',
  'token.cta.telegram': 'Telegram',
  'token.cta.twitter': 'X / Twitter',
  'token.cta.email': 'Email',

  // Footer
  'token.footer.back': '← Вернуться на главную',
  'pay.title': 'Оплата клуба',
  'pay.back': 'Назад',
  'pay.lead':
    'Клуб — это один оплаченный период доступа к курсу, 30 дней. Заплатить можно звёздами Telegram, в рублях или в TON. Формы для карты на этой странице нет: оплата в рублях открывает страницу платёжного сервиса, оплата в TON — это обычный перевод на наш кошелёк.',
  'pay.loading': 'Загружаю цену…',
  'pay.retry': 'Попробовать ещё раз',
  'pay.not_configured':
    'Рубли и TON на сервере ещё не включены. Звёзды Telegram работают уже сегодня.',
  'pay.closed':
    'Оплата на сервере выключена. Страница откроется, когда владелец её включит.',
  'pay.stars_title': 'Звёзды Telegram',
  'pay.stars_desc':
    'Один счёт прямо в Telegram: {stars} звёзд на {days} дней. Это единственный способ, который работает внутри мини-приложения.',
  'pay.stars_pay': 'Заплатить звёздами',
  'pay.rub_title': 'Рубли',
  'pay.rub_desc':
    '{rub} рублей по курсу на {rateDate}. Сумма закрепляется за заказом в момент создания. Только для русскоязычных читателей.',
  'pay.ton_title': 'TON',
  'pay.ton_desc':
    '{amount} TON на наш кошелёк, комментарием перевода — код заказа {comment}. Котировка держится {minutes} минут.',
  'pay.ton_address': 'Кошелёк',
  'pay.ton_comment': 'Комментарий перевода',
  'pay.ton_expires': 'Котировка действительна до',
  'pay.ton_off': 'Оплата в TON на сервере ещё не включена.',
  'pay.email': 'Ваш email',
  'pay.email_note':
    'На этот email выдаётся ключ, на него же приходит чек. Номер карты мы не храним и не видим.',
  'pay.route': 'Курс',
  'pay.pay_rub': 'Перейти к оплате',
  'pay.pay_ton': 'Получить котировку TON',
  'pay.ton_open': 'Открыть в Tonkeeper',
  'pay.ton_copy': 'Копировать',
  'pay.ton_network': 'Сеть',
  'pay.ton_rate':
    'Примерно {rub} ₽ по курсу {rate} ₽ за доллар. Сумма в TON закреплена на {minutes} минут.',
  'pay.ton_testnet_note':
    'Тестовая сеть: отправляйте тестовые TON только с тестового кошелька. Ссылка Tonkeeper основной сети не предлагается.',
  'pay.ton_left': 'Осталось времени: {minutes} мин.',
  'pay.pay': 'Заплатить',
  'pay.working': 'Один момент…',
  'pay.off': 'Не включено',
  'pay.usdc_note':
    'USDC на Base не предлагается: сервер пока не умеет сам подтвердить перевод, поэтому взял бы деньги и не открыл бы клуб.',
  'pay.paid': 'Оплачено. Доступ открыт.',
  'pay.pending': 'Ждём, пока платёж появится…',
  'pay.expired': 'Котировка истекла. Запросите новую.',
  'pay.error.off': 'Этот способ на сервере не включён.',
  'pay.error.lang': 'Рубли предлагаются только русскоязычным читателям.',
  'pay.error.bad_email': 'Проверьте email.',
  'pay.error.bad_route': 'Проверьте курс.',
  'pay.error.no_rate': 'Цену сейчас прочитать не вышло. Попробуйте ещё раз.',
  'pay.error.busy': 'Заказ создать не вышло. Попробуйте ещё раз.',
  'pay.error.network': 'Сервер не ответил. Попробуйте ещё раз.',
  'pay.eyebrow': 'КЛУБ T27',
  'pay.offer_title': 'Доступ ко всем агентам T27 на 30 дней',
  'pay.offer_lead':
    'Один период клуба открывает всех агентов на t27.ai на 30 дней. Заплатите картой в рублях, в TON или звёздами Telegram.',
  'pay.price_for': 'на {days} дней',
  'pay.price_or_stars': 'или {stars} ★ в Telegram',
  'pay.cta_pay': 'Оплатить · {rub} ₽',
  'pay.included_title': 'Что входит',
  'pay.included_all': 'Все агенты клуба на {days} дней.',
  'pay.included_key': 'Ключ доступа приходит на ваш email.',
  'pay.included_receipt': 'Чек приходит на тот же email.',
  'pay.included_nocard':
    'Данные карты вводятся только на странице оплаты Робокассы.',
  'pay.rub_method': 'Картой в рублях',
  'pay.trust':
    'Безопасная оплата через Робокассу. Данные карты не попадают на сайт.',
  'pay.faq_title': 'Вопросы',
  'pay.faq_access_q': 'Когда откроется доступ?',
  'pay.faq_access_a':
    'Сразу после подтверждения оплаты. Ключ приходит на ваш email, доступ действует {days} дней.',
  'pay.faq_refund_q': 'Можно ли вернуть деньги?',
  'pay.faq_refund_a':
    'По условиям сервиса оплата не возвращается, если не указано иное. Если доступ не открылся, напишите в поддержку.',
  'pay.faq_support_q': 'Куда писать, если что-то пошло не так?',
  'pay.faq_support_a':
    'Напишите нам и укажите дату и сумму платежа.',
  'pay.already_title': 'Доступ к клубу уже открыт',
  'pay.already_until': 'Доступ действует до {date}.',
  'pay.already_body': 'Платить ещё раз не нужно.',
  'pay.open_feed': 'Открыть ленту',
  'pay.paid_lead':
    'Доступ открыт. Ключ отправлен на email из заказа.',
}

// Exported so a test can compare the two dictionaries as objects. The
// alternative is parsing line ranges out of this file, which is how a key
// added to one locale and not the other stays invisible.
export const translations: Record<Language, Translations> = { en, ru }

// ===============================
// Detect browser language
// ===============================

/**
 * INSIDE TELEGRAM, ASK TELEGRAM.
 *
 * `navigator.language` in a Telegram WebView is the DEVICE's locale, not the
 * person's. A Russian-speaking person on an English phone got an English
 * app -- which is exactly how the owner found this: they opened their own
 * browser tab and read it in English.
 *
 * Telegram hands us `initDataUnsafe.user.language_code`, which is the
 * language that person chose in Telegram itself. Inside the mini app that is
 * the better answer, and outside it the field does not exist, so the
 * browser's own locale keeps its job.
 *
 * This only decides the FIRST visit: the choice is stored, and a person who
 * switches languages by hand keeps their switch.
 */
function telegramLanguage(): Language | null {
  try {
    const code = (
      window as unknown as {
        Telegram?: {
          WebApp?: { initDataUnsafe?: { user?: { language_code?: string } } }
        }
      }
    ).Telegram?.WebApp?.initDataUnsafe?.user?.language_code
    if (!code) return null
    return code.toLowerCase().startsWith('ru') ? 'ru' : 'en'
  } catch {
    /* A mini app that cannot read its own host still has to pick a language. */
    return null
  }
}

function detectBrowserLanguage(): Language {
  if (typeof window === 'undefined') return 'en'
  const fromTelegram = telegramLanguage()
  if (fromTelegram) return fromTelegram
  const browserLang = navigator.language.toLowerCase()
  if (browserLang.startsWith('ru')) {
    return 'ru'
  }
  return 'en'
}

/** Exported for the test that pins the order of the two sources. */
export const __languageSources = { telegramLanguage, detectBrowserLanguage }

// ===============================
// Atoms
// ===============================

/**
 * Inside the game's TRI frame the language is the game's (?lang=), read on
 * the first render and never written: the frame shares localStorage with the
 * real app (on t27.ai too, because t27.ai and app.t27.ai are one site, and
 * under https://app.t27.ai/game/), whose language a write would switch. A
 * switch made inside the frame lives in memory only.
 */
const embedLanguageStorage = {
  getItem: (_key: string, initialValue: Language): Language =>
    embedLang() ?? initialValue,
  setItem: () => {},
  removeItem: () => {},
}

// Language atom with localStorage persistence
export const languageAtom = IS_EMBED
  ? atomWithStorage<Language>(
      STORAGE_KEYS.language,
      detectBrowserLanguage(),
      embedLanguageStorage,
      { getOnInit: true }
    )
  : atomWithStorage<Language>(STORAGE_KEYS.language, detectBrowserLanguage())

// Translation function atom (derived)
/**
 * `t('hive.andMore', { n: 4 })` -- substitution, added 2026-09-07.
 *
 * Without it a sentence with a number in the middle has to be assembled from
 * fragments at the call site: `t('a') + n + t('b')`. That produces two
 * half-sentences a translator cannot see the shape of, and it breaks outright
 * in any language where the number does not sit where it sits in English.
 *
 * The second argument is optional, so every existing single-argument call
 * keeps working unchanged.
 */
export const translateAtom = atom(get => {
  const lang = get(languageAtom)
  return (key: string, vars?: Record<string, string | number>): string => {
    const line = translations[lang][key] || key
    if (!vars) return line
    // An unknown placeholder is left as it stands rather than replaced with
    // "undefined": a visible `{name}` says which key is wrong, while the word
    // "undefined" on screen says nothing to anybody.
    return line.replace(/\{(\w+)\}/g, (whole, name) =>
      name in vars ? String(vars[name]) : whole
    )
  }
})

// Set language action
export const setLanguageAtom = atom(null, (get, set, lang: Language) => {
  set(languageAtom, lang)
})
