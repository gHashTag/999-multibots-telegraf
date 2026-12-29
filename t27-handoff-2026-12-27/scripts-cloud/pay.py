def sub(p,*prs):
    s=open(p,encoding='utf-8').read()
    for a,b in prs:
        assert s.count(a)>=1,(p,a[:80]); s=s.replace(a,b,1)
    open(p,'w',encoding='utf-8').write(s)
S='packages/vibee-atoms/src/spec/chat-studio'
sub(S+'.t27',("    pub const MODES_OF_ALL : u32 = 2;","    pub const MODES_OF_ALL : u32 = 2;\n    // Free for everybody; the rest is for people who paid (owner, 2026-12-27: \"only the presentation is free\").\n    pub const FREE_MODES : [1]str = [\"deck\"];"),
('    test "no two agents share a circle" {','    test "only the presentation is free" {\n        assert(FREE_MODES[0] == "deck");\n    }\n    test "no two agents share a circle" {'))
sub('packages/vibee-atoms/src/chat-studio.ts',("  FACES_IN,","  FACES_IN,\n  FREE_MODES,"),("export const STUDIO_KEEP","/** Must a person have paid for this? The server asks again where it spends. */\nexport const needsPay = (mode: StudioMode): boolean =>\n  !FREE_MODES.some(m => m === mode)\n\nexport const STUDIO_KEEP"))
sub(S+'.test.ts',("  it('no two agents share a circle'","  it('only the presentation is free', () => {\n    expect(SPEC.MODES.filter(m => !needsPay(m))).toEqual(['deck'])\n  })\n  it('no two agents share a circle'"),("  modeOf,","  modeOf,\n  needsPay,"))
C='player/src/pages/Chat.tsx'
sub(C,("  modeOf,\n  snowsOn,","  modeOf,\n  needsPay,\n  snowsOn,"),
("  const submit = (text: string) => {\n","""  const submit = (text: string) => {
    const asked = mode === 'auto' && wantsDeck(text) ? 'deck' : mode
    setPaywall(false)
    if (makes && needsPay(asked) && !paid()) return setPaywall(true)
"""),
("  /** The composer's own press:","""  const [paywall, setPaywall] = useState(false)
  /** A balance nobody could read is no reason to stop a person who signed in. */
  const paid = () => {
    if (owner || (tokens !== null && tokens > 0)) return true
    const h = authHeaders()
    return (
      tokens === null &&
      (h.has('Authorization') || h.has('X-Telegram-Init-Data'))
    )
  }

  /** The composer's own press:"""),
("            {queued.length > 0 ? (","""            {paywall ? (
              <KitCard className="studio-card" role="status">
                <p className="studio-note">{copy.paywall}</p>
                <div className="studio-row">
                  <KitLink role="primary" to="/welcome">
                    {copy.unlock}
                  </KitLink>
                  <KitButton
                    onClick={() => {
                      setPaywall(false)
                      setCrew('tri')
                      setMode('deck')
                    }}
                  >
                    {copy.modes.deck}
                  </KitButton>
                </div>
              </KitCard>
            ) : null}
            {queued.length > 0 ? ("""),
("import { KitMark }","import { KitButton, KitCard, KitLink } from '@/components/Kit/controls'\nimport { KitMark }"))
P='player/src/components/Studio/copy.ts'
sub(P,("  thought: string\n","  thought: string\n  paywall: string\n  unlock: string\n"),
("  thought: 'размышление', // cyrillic-ok","  thought: 'размышление', // cyrillic-ok\n  paywall:\n    'Бесплатно здесь презентация из звёздной пыли. Агенты, рилсы и ответы моделей открываются после оплаты.', // cyrillic-ok\n  unlock: 'Открыть всё', // cyrillic-ok"),
("  thought: 'thoughts',","  thought: 'thoughts',\n  paywall:\n    'The presentation from star dust is free. Agents, reels and answers of the models open after payment.',\n  unlock: 'Open everything',"))
Q='player/src/components/Promo/'
sub(Q+'PromoPanel.tsx',("  const say = (e: string) => c.errors[e] ?? e\n","  /** The person's Telegram has to be connected (again) before anything goes. */\n  const cut = /session has expired|is not connected/i.test(error)\n  const say = (e: string) => (cut ? c.reconnect : (c.errors[e] ?? e))\n"),
("      {error ? <p className=\"studio-note\">{say(error)}</p> : null}\n","""      {error ? <p className="studio-note">{say(error)}</p> : null}
      {cut ? (
        <KitLink role="primary" to="/profile?road=connect">
          {c.connectTg}
        </KitLink>
      ) : null}
"""),
("import { KitArea, KitButton, KitCard }","import {\n  KitArea,\n  KitButton,\n  KitCard,\n  KitLink,\n}"))
sub(Q+'copy.ts',("  connect: 'Подключить Instagram', // cyrillic-ok","  connect: 'Подключить Instagram', // cyrillic-ok\n  reconnect:\n    'Сессия твоего Telegram закончилась. Подключи его ещё раз, и я увижу каналы и группы.', // cyrillic-ok\n  connectTg: 'Подключить Telegram', // cyrillic-ok"),
("  connect: 'Connect Instagram',","  connect: 'Connect Instagram',\n  reconnect:\n    'The session of your Telegram has ended. Connect it once more and I will see the channels and groups.',\n  connectTg: 'Connect Telegram',"))
sub(Q+'Promo.css',("/* The plan of the factory: the rows of the kit's agent, one under another. */","/* The plan of the factory: the rows of the kit's agent, one under another. */\n.promo .studio-row > [data-testid='agent-status'] {\n  flex: 1;\n}"))
