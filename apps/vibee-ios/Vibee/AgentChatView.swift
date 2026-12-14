import SwiftUI

/// Чат с агентом: нативный список + разбор NDJSON-потока.
///
/// Формат события проверен живым запросом, а не выведён из кода клиента:
///   {"тип":"размышление","текст":"…"}
///   {"тип":"текст","текст":"…"}
///   {"тип":"инструмент","имя":"providers_status"}
///   {"тип":"результат","имя":"…","значение":{…}}
///   {"тип":"готово","витков":4}
///
/// Ключи русские — так их отдаёт сервер. Переименовывать в Swift-модели
/// значило бы завести второе имя для одного поля; лучше честный CodingKey.
///
/// ПАЛИТРА ЗДЕСЬ СВОЯ — `Тема.Чат`, а не общая `Тема.Цвет`.
///
/// Экран брал общую тему, и на глаз это выглядело правильно: фон чёрный,
/// акцент зелёный — совпало. Расходились ПОВЕРХНОСТИ, а их на глаз не
/// поймать. Веб красит пузырь агента прозрачным белым на 5% (Chat.css:11,
/// применено :92), здесь стояла НЕПРОЗРАЧНАЯ плитка #1a1a1a
/// (`Цвет.поверхность`, index.css:90) — вдвое светлее. Своя реплика была
/// залита зелёным на 20% против вебовских 8% (:96) и вовсе без рамки, хотя
/// в вебе рамка есть и она несёт половину узнавания (:97). Чип инструмента
/// шёл на 15% без рамки против 10% + рамка 28% (:140-141).
///
/// ПРО ЧИТАЕМОСТЬ. Единственная сплошная заливка на экране — кнопка
/// отправки: зелёная, и подпись на ней ЧЁРНАЯ (Chat.css:241). Белая дала бы
/// 1.28:1 — ровно та жалоба, которая в проекте уже была. Золото на этом
/// экране под текстом не идёт нигде: в вебе им покрашена только плашка
/// баланса токенов, а нативного баланса нет — см. `Тема.Чат.золото`.
struct AgentChatView: View {
  @State private var сообщения: [Реплика]
  /// A card's thread, `<owner>/<repo>#<n>` (spec kanban-card-chat.t27), or
  /// nil for the person's own chat. A card's chat keeps no local file: the
  /// server thread is the one all surfaces and A2A agents share.
  let task: String?
  /// The card's title for the header; nil for the person's own chat.
  let taskTitle: String?
  /// True once the server answered the history with THIS card's thread. Until
  /// then nothing is sent: a render without task threads ignores `task` and
  /// would file the message in the person's own chat.
  @State private var taskThreadReady = false
  @Environment(\.tabReselects) private var tabReselects

  init(task: String? = nil, taskTitle: String? = nil) {
    self.task = task
    self.taskTitle = taskTitle
    _сообщения = State(initialValue: task == nil ? AgentChatView.загрузитьИсторию() : [])
  }
  @State private var ввод = ""
  @State private var идёт = false
  /// What answering a card said, per turn: a refusal must be readable.
  @State private var proposalNotes: [UUID: String] = [:]
  @State private var answering: Set<UUID> = []
  /// Voice in the chat (VoiceInput.swift): the mic beside the field.
  @StateObject private var voice = VoiceInput()
  /// Hands-free (a long press on the mic): every answer is followed by
  /// listening again, until a tap, silence or leaving the chat ends it.
  @State private var conversing = false
  /// Counts conversations, so a turn knows whether the one it was asked in
  /// is still the one running (`VoiceInput.afterAnswer`).
  @State private var conversation = 0
  /// A hidden tab stays alive here; the mic must know when it is not seen.
  @Environment(\.tabIsShown) private var tabIsShown

  struct Реплика: Identifiable, Codable, Equatable {
    /// `var`, а не `let`: `let id = UUID()` при декодировании даёт новый
    /// идентификатор вместо сохранённого, и SwiftUI считает восстановленные
    /// реплики другими — список дёргается при каждом открытии.
    var id = UUID()
    var свой: Bool
    var текст: String
    var инструменты: [String] = []
    /// Which client wrote it. Absent for anything typed here and now: only
    /// history fetched from the server carries it.
    var surface: String?

    /**
     * Предложение действия, ждущее слова человека.
     *
     * Инструменты `tg_send`, `tg_forward` и `tg_read` НЕ выполняют, а возвращают
     * предложение: отправка доходит до другого человека, и отозвать её нельзя.
     * Решение остаётся за владельцем — и остаётся за ним даже когда модель
     * уверена, особенно тогда, ведь уверенность как раз и производит удачно
     * составленная подсказка внутри чужого сообщения.
     *
     * Без этого поля предложение утонуло бы в списке `инструменты` наравне с
     * `tg_dialogs`, и человек одобрял бы отправку, не увидев ни адресата, ни
     * текста. Замок на сервере без окна в приложении — это не замок.
     */
    var предложение: Предложение?
  }

  /// Что именно агент просит разрешить. Поля названы так же, как на сервере.
  struct Предложение: Codable, Equatable {
    var действие: String
    var куда: String
    var что: String?
    var пояснение: String
    /// Решение человека. `nil` — ещё не отвечал; окно висит до ответа.
    var одобрено: Bool?
    /// The draft's id and one-time secret from the stream's `proposal` event.
    /// Without both the card cannot be answered, so it is not drawn.
    var id: String?
    var secret: String?
  }

  /**
   * Где живёт история.
   *
   * ЗАЧЕМ. Реплики лежали в `@State` и умирали вместе с экраном: человек
   * закрывал приложение и терял разговор целиком. В вебе история остаётся —
   * значит нативный экран, теряющий её, не «проще», а хуже.
   *
   * ПОЧЕМУ ФАЙЛ, А НЕ UserDefaults. UserDefaults читается целиком при первом
   * обращении и держится в памяти; переписка на сотню реплик там неуместна.
   * Файл в Application Support не попадает в резервную копию по умолчанию
   * только если это указать — здесь наоборот, пусть переезжает с человеком.
   *
   * ПОЧЕМУ НЕ KEYCHAIN. Там личность, а не содержимое. Переписка с агентом
   * не секрет в том же смысле, что токен, и класть её в Keychain значило бы
   * раздувать хранилище, рассчитанное на короткие строки.
   */
  private static var файлИстории: URL? {
    guard let каталог = try? FileManager.default.url(
      for: .applicationSupportDirectory, in: .userDomainMask,
      appropriateFor: nil, create: true
    ) else { return nil }
    return каталог.appendingPathComponent("agent-chat.json")
  }

  /// Сколько реплик держим. Больше — файл растёт без предела, а прокрутка
  /// к началу годичной переписки никому не нужна.
  private static let пределИстории = 200

  private static func загрузитьИсторию() -> [Реплика] {
    guard let url = файлИстории,
          let data = try? Data(contentsOf: url),
          let реплики = try? JSONDecoder().decode([Реплика].self, from: data)
    else { return [] }
    return реплики
  }

  private static func сохранитьИсторию(_ реплики: [Реплика]) {
    guard let url = файлИстории else { return }
    let хвост = Array(реплики.suffix(пределИстории))
    guard let data = try? JSONEncoder().encode(хвост) else { return }
    // Ошибку записи глотаем намеренно и молча: потерять историю неприятно,
    // но показывать алерт поверх разговора — хуже. Сам разговор не задет.
    try? data.write(to: url, options: .atomic)
  }

  // MARK: - The shared conversation
  //
  // New members here are named in English by project convention; the Russian
  // names around them are pre-existing and migrate separately.

  /**
   * ONE CONVERSATION, THREE SURFACES -- AND THIS ONE WAS DEAF.
   *
   * The bot and the mini app both read `agent_messages` before every turn, so
   * what you write in one appears in the other. This screen did neither: it
   * kept a private file (`agent-chat.json`) and posted exactly one message,
   * `[{role:"user", content: question}]`.
   *
   * Two consequences, and the second is the expensive one:
   *
   *   the phone never showed what was said in the bot or the mini app;
   *   the MODEL received no history at all, so every question on iOS was
   *   answered with zero memory. "And make it shorter" had nothing to refer
   *   to -- and the answer looked like the agent had simply stopped listening.
   *
   * The server already expects the client to send its transcript: it records
   * only the LAST user turn of what arrives (routes.ts), precisely so a client
   * can pass the whole conversation without duplicating it.
   */

  /// One turn as the server stores it. Only `role` and `content` survive the
  /// round trip: tool chips and proposals live in the stream, not in the table.
  struct ServerTurn: Decodable {
    let role: String
    let content: String
    /// Which client wrote it: bot | miniapp | ios | agent | unknown.
    let surface: String?
  }

  /**
   * WHERE THIS SURFACE IS. Anything written here is "here", so it is never
   * labelled: a caption on every single bubble is noise, and noise is what
   * stops people reading the captions that matter.
   */
  static let thisSurface = "ios"

  /**
   * Every surface has a name here, INCLUDING this one.
   *
   * Leaving "ios" out would make the `thisSurface` check below dead code -- the
   * lookup alone would already return nil -- and a mutation run on the sibling
   * clients proved exactly that: deleting the check changed no behaviour and no
   * test went red. With the name present, the check is the only thing standing
   * between a person and a caption on every single bubble of their own chat.
   */
  private static let surfaceNames: [String: (String, String)] = [
    "bot": ("from the bot", "из бота"),
    "miniapp": ("from the app", "из мини-аппа"),
    "ios": ("from this phone", "с этого телефона"),
    "agent": ("via an agent key", "по ключу агента"),
    "queen": ("from the Queen (t27.ai)", "от Королевы (t27.ai)"),
  ]

  /**
   * The human name of another surface, or nil when there is nothing to say.
   *
   * `unknown` returns nil ON PURPOSE. It is the column default, so it marks a
   * turn written before this existed or by a client that did not name itself.
   * It carries no information, and "from somewhere" would be a caption that
   * looks like knowledge.
   */
  static func surfaceLabel(_ surface: String?) -> String? {
    guard let surface, surface != thisSurface else { return nil }
    guard let (en, ru) = surfaceNames[surface] else { return nil }
    return say(en, ru)
  }


  private struct HistoryResponse: Decodable {
    let messages: [ServerTurn]
    /// The thread the server read. Older renders do not send it.
    let thread: String?
  }

  // MARK: - A card's thread (spec kanban-card-chat.t27)

  /// The card's task reference: `gHashTag/t27` and 5382 -> `gHashTag/t27#5382`.
  /// A bare repository name belongs to the board's owner, as in `tri card`.
  static func taskRef(repo: String, number: Int) -> String {
    let full = repo.contains("/") ? repo : "gHashTag/\(repo)"
    return "\(full)#\(number)"
  }

  /// The history query: the card's thread when there is a card.
  static func historyQuery(task: String?) -> [URLQueryItem] {
    var items = [URLQueryItem(name: "limit", value: "100")]
    if let task { items.append(URLQueryItem(name: "task", value: task)) }
    return items
  }

  /// A card may be written to only when the server answered with ITS thread.
  /// The person's own chat is always writable.
  static func threadAnswered(task: String?, thread: String?) -> Bool {
    guard let task else { return true }
    return thread == "task:\(task)"
  }

  /// The chat request body: the card travels as `task`, the turn is marked
  /// `ios` either way.
  static func chatBody(
    history: [Реплика], question: String, task: String?
  ) -> [String: Any] {
    var body: [String: Any] = [
      "messages": requestMessages(history: history, question: question),
      "surface": "ios",
    ]
    if let task { body["task"] = task }
    return body
  }

  /// How many past turns travel with a question. Matches the bot, which reads
  /// 40 before every turn; a different number would give the same person a
  /// different memory depending on which app they happened to open.
  static let contextLimit = 40

  /**
   * Fold the shared conversation into what this device is showing.
   *
   * The server copy wins when there is one -- it is the only place all three
   * surfaces meet. Empty means "nothing shared yet", not "the conversation was
   * cleared", so an empty answer leaves the local copy alone: a network blip
   * must not wipe a visible conversation.
   *
   * A PENDING PROPOSAL BLOCKS THE REPLACEMENT. `tg_send` and its siblings do
   * not act, they propose, and the proposal arrives only in the live stream --
   * it is not stored and cannot be fetched back. Overwriting a turn that still
   * carries an unanswered one would erase the only window in which the person
   * can say yes or no, while the agent goes on waiting for an answer that can
   * no longer be given.
   */
  static func mergeHistory(server: [ServerTurn], local: [Реплика]) -> [Реплика] {
    let awaitingAnswer = local.contains { реплика in
      guard let предложение = реплика.предложение else { return false }
      return предложение.одобрено == nil
    }
    if awaitingAnswer { return local }
    if server.isEmpty { return local }
    return server.map {
      Реплика(свой: $0.role == "user", текст: $0.content, surface: $0.surface)
    }
  }

  /**
   * The `messages` array a chat request carries.
   *
   * Empty turns are dropped: the screen appends a blank assistant bubble as a
   * placeholder while an answer streams in, and a failed turn leaves it blank
   * forever. Sending `content: ""` would ask the model to make sense of a
   * silence it never produced.
   */
  static func requestMessages(
    history: [Реплика],
    question: String,
    limit: Int = contextLimit
  ) -> [[String: String]] {
    let tail = history.filter { !$0.текст.isEmpty }.suffix(limit)
    return tail.map { ["role": $0.свой ? "user" : "assistant", "content": $0.текст] }
      + [["role": "user", "content": question]]
  }

  /**
   * Pull the shared conversation when the screen opens.
   *
   * Failure is silent ON PURPOSE, exactly as in the mini app: an unreachable
   * history must not stand between a person and writing a new message. The
   * local copy is already on screen, so the worst case is what the screen did
   * before this existed.
   */
  @MainActor
  private func loadSharedHistory() async {
    guard Identity.known else { return }
    guard
      var компоненты = URLComponents(
        url: API.base.appendingPathComponent("api/agent/history"),
        resolvingAgainstBaseURL: false
      )
    else { return }
    компоненты.queryItems = AgentChatView.historyQuery(task: task)
    guard let url = компоненты.url else { return }

    var r = URLRequest(url: url)
    for (k, v) in Identity.headers() { r.setValue(v, forHTTPHeaderField: k) }
    do {
      let (data, ответ) = try await URLSession.shared.data(for: r)
      guard (ответ as? HTTPURLResponse)?.statusCode == 200 else { return }
      let история = try JSONDecoder().decode(HistoryResponse.self, from: data)
      // A card's chat never shows a thread that is not the card's: an old
      // render answers `self`, and the person's own chat would appear here.
      guard AgentChatView.threadAnswered(task: task, thread: история.thread) else { return }  // cyrillic-ok: existing name
      taskThreadReady = true
      сообщения = AgentChatView.mergeHistory(server: история.messages, local: сообщения)
    } catch {
      // See the note above: silence here is the designed behaviour.
    }
  }

  var body: some View {
    основное
      /**
       * Сохраняем на КАЖДОМ изменении, а не при уходе с экрана.
       *
       * Уход с экрана — не то же, что закрытие приложения: iOS вправе
       * выгрузить процесс из фона без предупреждения, и `onDisappear` тогда
       * не вызовется вовсе. Запись при изменении дороже, но она случается
       * ровно тогда, когда есть что терять.
       */
      .onChange(of: сообщения) { _, новые in
        if task == nil { AgentChatView.сохранитьИсторию(новые) }
      }
      /*
       * Pull the shared conversation when the screen opens.
       *
       * `.task` rather than `.onAppear`: the work is asynchronous and SwiftUI
       * cancels it by itself if the person leaves before the answer arrives.
       * `onAppear` would need a `Task` that nobody cancels, and the answer
       * would land on a screen that is already gone.
       */
      .taskWhileShown { await loadSharedHistory() }
      // Voice: a recording at its time limit is sent as a second press
      // would send it; leaving the chat stops the mic and the reading.
      .onChange(of: voice.wantsFinish) { _, up in
        // A manual Stop may have finished first: pressing again then would
        // start a recording nobody asked for.
        if up { Task { if voice.phase == .listening { await pressMic() } } }
      }
      .onChange(of: tabIsShown) { _, shown in
        if !shown { conversing = false }
        voice.setShown(shown)
      }
      .onAppear { voice.setShown(tabIsShown) }
      .onDisappear { voice.setShown(false) }
  }

  private var основное: some View {
    VStack(spacing: 0) {
      шапка

      ScrollViewReader { proxy in
        ScrollView {
          // `gap: 14px` между репликами — Chat.css:66. Было 14 через
          // `Отступ.пузырьЧата`, число то же, но источник другой: тот
          // токен снят с ГОРИЗОНТАЛЬНОГО отступа пузыря (Chat.css:89).
          LazyVStack(alignment: .leading, spacing: Тема.Чат.просветСообщений) {
            ForEach(сообщения) { m in
              реплика(m)
            }
          }
          // `.chat-container { padding: 18px }` — Chat.css:61. Было 16.
          .padding(Тема.Чат.отступСписка)
        }
        .onChange(of: сообщения.count) {
          withAnimation { proxy.scrollTo(сообщения.last?.id, anchor: .bottom) }
        }
        // A repeat tap on the tab goes to the LATEST reply, not the top: in a
        // conversation (Telegram, iMessage) "home" is the newest message.
        .onChange(of: tabReselects) {
          withAnimation { proxy.scrollTo(сообщения.last?.id, anchor: .bottom) }  // cyrillic-ok: existing state
        }
      }

      панельВвода
    }
    .background(Тема.Чат.фон)
  }

  // MARK: - Куски

  /**
   * Шапка чата вместо системного заголовка навигации.
   *
   * Здесь стоял `NavigationStack` ради одной строки «Агент». Он давал
   * системную панель — другой кегль, другой вес, никакого подзаголовка — и
   * ни одного экрана, куда можно уйти вглубь: `NavigationLink` в файле нет.
   * Веб на этом месте держит СВОЙ блок `.chat-title` (Chat.css:35-56) с
   * подзаголовком, который объясняет, чем этот агент отличается от чата
   * вообще. Текст перенесён дословно из Chat.tsx:280-283.
   */
  /// Sending waits for the card's own thread (see `taskThreadReady`).
  private var canWrite: Bool { task == nil || taskThreadReady }

  /// The person's chat says what the agent is; a card's says which task it is
  /// and, until the server answers with the card's thread, why it is read-only.
  private var subtitle: String {
    guard let task else {
      return say("Looks into the app with its own tools and does the work, not just advises",
                 "Смотрит в приложение своими инструментами и делает, а не советует")
    }
    return taskThreadReady
      ? say("Task \(task) · the same conversation as on the web and with A2A agents",
            "Задача \(task) · тот же разговор, что в вебе и у агентов A2A")
      : say("Task \(task) · the server does not know task conversations yet, so writing is off",
            "Задача \(task) · сервер ещё не знает разговоров по задаче, писать пока нельзя")
  }

  private var шапка: some View {
    VStack(alignment: .leading, spacing: 0) {
      // `h1 { font-size: 16px; font-weight: 600; letter-spacing: .01em }`
      // — Chat.css:48-50.
      Text(taskTitle ?? task ?? say("Agent", "Агент"))
        .lineLimit(2)
        .font(Тема.Шрифт.кегль(Тема.Чат.кегльЗаголовка, Тема.Чат.весЗаголовка, относительно: .headline))
        .tracking(Тема.Чат.трекингЗаголовка)
        .foregroundStyle(Тема.Чат.текст)

      // `p { margin: 2px 0 0; font-size: 12px; color: --t27-muted }`
      // — Chat.css:53-55.
      Text(subtitle)
        .font(Тема.Шрифт.кегль(Тема.Чат.кегльПодзаголовка, относительно: .footnote))
        .foregroundStyle(Тема.Чат.текстПриглушённый)
        .padding(.top, 2)
        .fixedSize(horizontal: false, vertical: true)

      /**
       * «Новый разговор» — из веба (Chat.tsx:287-297), а не выдумка.
       *
       * Появляется, когда есть что заканчивать. Условие веба
       * `messages.length > 1` перенесено ПО СМЫСЛУ, а не по числу: там
       * список начинается с приветственной реплики, здесь он начинается
       * пустым, и дословное «больше одной» означало бы другое состояние.
       *
       * Нативному экрану кнопка нужна даже сильнее: уйти со вкладки и
       * вернуться переписку не стирает, а другого способа её закончить на
       * экране нет вовсе.
       */
      // A card's thread is shared with the web sheet and A2A agents: a local
      // "new conversation" would only hide it here, so a card has none.
      if !сообщения.isEmpty && task == nil {
        Button(say("New chat", "Новый разговор")) {
          сообщения = []
          ввод = ""
        }
        .buttonStyle(
          Тема.Пилюля(
            цвет: Тема.Чат.текстТаблетки,
            заливка: .clear,
            кегль: Тема.Шрифт.кегль(Тема.Чат.кегльТаблетки, относительно: .footnote),
            // Рамка ТЕМНЕЕ подписи: #2a2820 против #8a8578, Chat.css:282
            // и :285. У профильных кнопок эти два цвета совпадают, у этой —
            // нет, и совпадением она бы кричала громче, чем задумано:
            // комментарий Chat.css:275-276 называет её «приглушённой».
            цветРамки: Тема.Чат.границаТаблетки,
            трекинг: Тема.Чат.трекингТаблетки
          )
        )
        .padding(.top, Тема.Отступ.xs)
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    // `padding: 14px 18px` — Chat.css:38.
    .padding(.vertical, Тема.Чат.отступШапкиПоВертикали)
    .padding(.horizontal, Тема.Чат.отступШапкиПоГоризонтали)
    .overlay(alignment: .bottom) {
      // `border-bottom: 1px solid var(--t27-border)` — Chat.css:39.
      Тема.Чат.граница.frame(height: Тема.Чат.толщинаГраницы)
    }
  }

  private func реплика(_ m: Реплика) -> some View {
    VStack(alignment: m.свой ? .trailing : .leading, spacing: Тема.Отступ.вкладка) {
      /*
       * WHERE THIS TURN CAME FROM, when it was not this phone.
       *
       * One conversation spans the bot, the mini app and here, so a reply can
       * answer a question that was never typed on this screen. Without the
       * caption the transcript reads as the agent answering itself.
       *
       * Quieter than the tool chip below it on purpose: a tool chip reports
       * something the agent DID, this reports only where a line was typed.
       */
      if let откуда = AgentChatView.surfaceLabel(m.surface) {
        Text(откуда)
          .font(Тема.Шрифт.моно(Тема.Чат.кегльЧипа))
          .foregroundStyle(Тема.Цвет.текстПриглушённый)
      }
      if !m.инструменты.isEmpty {
        // Показываем, ЧЕМ агент проверял. Это и есть доверие:
        // человек видит, что ответ не выдуман.
        // `.tool-chips { gap: 6px }` — Chat.css:133.
        HStack(spacing: Тема.Отступ.вкладка) {
          ForEach(m.инструменты, id: \.self) { и in
            Text(и)
              // `font-size: 11px`, моноширинный — Chat.css:137-138.
              .font(Тема.Шрифт.моно(Тема.Чат.кегльЧипа))
              .foregroundStyle(Тема.Чат.акцент)
              // `padding: 2px 8px` — Chat.css:143. Было 3/7 на глаз.
              .padding(.horizontal, Тема.Чат.отступЧипаПоГоризонтали)
              .padding(.vertical, Тема.Чат.отступЧипаПоВертикали)
              // Заливка 0.1, а не 0.15 — Chat.css:140. И РАМКА: в вебе
              // она есть (:141), здесь её не было вовсе.
              .background(
                Тема.Чат.чипЗаливка,
                in: RoundedRectangle(cornerRadius: Тема.Чат.радиусПузыря)
              )
              .overlay(
                RoundedRectangle(cornerRadius: Тема.Чат.радиусПузыря)
                  .strokeBorder(
                    Тема.Чат.чипГраница, lineWidth: Тема.Чат.толщинаГраницы
                  )
              )
          }
        }
      }

      Text(m.текст)
        // `font-size: 14px; line-height: 1.55` — Chat.css:87-88. Было
        // системное `.body` (17 pt) без заданного межстрочного.
        .font(Тема.Шрифт.кегль(Тема.Чат.кегльТела, относительно: .callout))
        .lineSpacing(Тема.Чат.зазорСтрок)
        .foregroundStyle(Тема.Чат.текст)
        // `padding: 11px 14px` — Chat.css:89. Было 12 по кругу.
        .padding(.horizontal, Тема.Чат.отступПузыряПоГоризонтали)
        .padding(.vertical, Тема.Чат.отступПузыряПоВертикали)
        .background(
          m.свой ? Тема.Чат.свояЗаливка : Тема.Чат.поверхность,
          in: RoundedRectangle(cornerRadius: Тема.Чат.радиусПузыря)
        )
        .overlay(
          // Рамка есть у ОБОИХ пузырей: общая белая на 10% (Chat.css:91)
          // и зелёная на 35% у своей реплики (:97).
          RoundedRectangle(cornerRadius: Тема.Чат.радиусПузыря)
            .strokeBorder(
              m.свой ? Тема.Чат.свояГраница : Тема.Чат.граница,
              lineWidth: Тема.Чат.толщинаГраницы
            )
        )

      // Under the answer that prepared it, as on the web (SendCardView.tsx).
      // cyrillic-ok-next-line
      if let card = m.предложение, card.secret != nil {
        proposalCard(card, turn: m.id)
      }
    }
    // `.message { max-width: 88% }` — Chat.css:75. Пузырь во всю ширину
    // экрана читается хуже: глазу негде поймать край строки.
    .frame(maxWidth: .infinity, alignment: m.свой ? .trailing : .leading)
    .id(m.id)
  }

  private var панельВвода: some View {
    HStack(spacing: Тема.Отступ.sm) {
      // The web's `chat.messagePlaceholder`, word for word.
      TextField(say("Message the agent…", "Сообщение агенту…"), text: $ввод, axis: .vertical)  // cyrillic-ok: pre-existing state
        .textFieldStyle(.plain)
        .font(Тема.Шрифт.кегль(Тема.Чат.кегльПоля, относительно: .callout))
        // `padding: 11px 13px`, `min-height: 44px` — Chat.css:219, :224.
        .padding(.horizontal, Тема.Чат.отступПоляПоГоризонтали)
        .padding(.vertical, Тема.Чат.отступПоляПоВертикали)
        .frame(minHeight: Тема.Чат.высотаПоля)
        // Прозрачная поверхность и рамка 10% — Chat.css:220-222.
        // Радиус 10, а не 12: у поля он свой (:222).
        .background(
          Тема.Чат.поверхность,
          in: RoundedRectangle(cornerRadius: Тема.Чат.радиусПоля)
        )
        .overlay(
          RoundedRectangle(cornerRadius: Тема.Чат.радиусПоля)
            .strokeBorder(Тема.Чат.граница, lineWidth: Тема.Чат.толщинаГраницы)
        )

      micButton

      /**
       * Кнопка СЛОВОМ и сплошным зелёным, а не иконкой-стрелкой.
       *
       * В вебе это `.send-btn`: заливка `--t27-accent`, подпись «Отправить»
       * ЧЁРНАЯ, 90×44, радиус 10 (Chat.css:235-244). Иконка `arrow.up.circle`
       * не совпадала с вебом ничем, кроме смысла, и давала цель около 28 pt
       * даже при внешнем frame на 44.
       *
       * ЧЁРНАЯ ПОДПИСЬ — не вкус: белая на #00ff88 даёт 1.28:1, чёрная —
       * 16.3:1. Ровно этот размен уже зафиксирован в `Цвет.наАкценте`.
       */
      Button {
        Task { await отправить() }
      } label: {
        Text(идёт ? say("Working…", "Идёт…") : say("Send", "Отправить"))
          .font(Тема.Шрифт.кегль(Тема.Чат.кегльПоля, .semibold, относительно: .callout))
          .foregroundStyle(Тема.Чат.наАкценте)
          .frame(minWidth: Тема.Чат.минШиринаОтправки, minHeight: Тема.Чат.высотаПоля)
          .background(
            Тема.Чат.акцент,
            in: RoundedRectangle(cornerRadius: Тема.Чат.радиусПоля)
          )
      }
      .buttonStyle(.plain)
      // `.send-btn:disabled { opacity: 0.5 }` — Chat.css:252.
      .opacity(ввод.isEmpty || идёт || !canWrite ? 0.5 : 1)
      .disabled(ввод.isEmpty || идёт || !canWrite)
    }
    // `.chat-input-area { padding: 12px 14px }` — Chat.css:207.
    .padding(.horizontal, Тема.Чат.отступПанелиПоГоризонтали)
    .padding(.vertical, Тема.Чат.отступПанелиПоВертикали)
    .overlay(alignment: .top) {
      // `border-top: 1px solid var(--t27-border)` — Chat.css:206.
      Тема.Чат.граница.frame(height: Тема.Чат.толщинаГраницы)
    }
  }

  /**
   * The mic: press to speak, press again to send what was heard.
   *
   * The heard words travel as an ordinary message through the same send as
   * typing, so the agent, its tools and the shared history see no
   * difference; only the answer to a SPOKEN question is read aloud. Anything
   * already typed stays in front of the spoken words rather than being lost.
   */
  private var micButton: some View {
    Group {
      switch voice.phase {
      case .idle:
        Image(systemName: conversing ? "waveform" : "mic.fill")
          .foregroundStyle(Тема.Чат.акцент)  // cyrillic-ok: existing state
      case .listening:
        Image(systemName: conversing ? "waveform" : "stop.fill").foregroundStyle(.red)
      case .hearing:
        ProgressView()
      }
    }
    .font(.system(size: 18, weight: .semibold))
    .frame(width: Тема.Чат.высотаПоля, height: Тема.Чат.высотаПоля)  // cyrillic-ok: existing state
    .overlay(
      RoundedRectangle(cornerRadius: Тема.Чат.радиусПоля)  // cyrillic-ok: existing state
        .strokeBorder(
          voice.phase == .listening || conversing ? Color.red : Тема.Чат.граница,  // cyrillic-ok: existing state
          lineWidth: Тема.Чат.толщинаГраницы)  // cyrillic-ok: existing state
    )
    .contentShape(Rectangle())
    // Not a Button: a Button's tap fires on the release of a long press too,
    // and one gesture would then both start and stop the conversation.
    .onTapGesture { Task { await tapMic() } }
    .onLongPressGesture(minimumDuration: 0.5) { Task { await startConversation() } }
    .sensoryFeedback(.start, trigger: conversing) { _, on in on }
    .accessibilityElement()
    .accessibilityAddTraits(.isButton)
    .accessibilityLabel(
      conversing
        ? say("End the conversation", "Закончить разговор")
        : voice.phase == .listening
          ? say("Stop and send", "Остановить и отправить")
          : say("Speak", "Сказать голосом"))
    .accessibilityHint(
      conversing ? "" : say("Hold to talk hands-free.", "Удерживайте, чтобы говорить без рук."))
    .accessibilityAction { Task { await tapMic() } }
    .accessibilityAction(named: say("Talk hands-free", "Говорить без рук")) {
      Task { await startConversation() }
    }
    // While the agent answers, a new question would interleave two turns,
    // and before a card's thread is ready nothing may be sent at all (Send
    // is off then too); a recording already running may always be stopped,
    // and a conversation may always be ended.
    .allowsHitTesting(micTakes)
    .opacity(micResting && voice.phase == .idle && !conversing ? 0.5 : 1)
  }

  /// Whether a touch on the mic does anything right now.
  private var micTakes: Bool {
    VoiceInput.micTakes(phase: voice.phase, resting: micResting, conversing: conversing)
  }

  /// The same two reasons the Send button rests for.
  private var micResting: Bool { идёт || !canWrite }  // cyrillic-ok: existing state

  /// A tap ends a conversation; otherwise it is the ordinary press.
  private func tapMic() async {
    // VoiceOver's actions pass `allowsHitTesting` by; the rule still holds.
    guard micTakes else { return }
    guard conversing else { return await pressMic() }
    conversing = false
    switch voice.phase {
    case .listening: await pressMic()  // what was said so far still goes out
    default: voice.hush()
    }
  }

  private func startConversation() async {
    guard !conversing, voice.phase == .idle, !micResting else { return }
    conversation += 1
    conversing = true
    await pressMic()
  }

  private func pressMic() async {
    switch voice.phase {
    case .idle:
      if let problem = await voice.start() {
        conversing = false
        notice(problem)
      }
    case .listening:
      switch await voice.finish() {
      case .words(let heard):
        let turnOf = conversation
        let typed = ввод.trimmingCharacters(in: .whitespacesAndNewlines)  // cyrillic-ok: existing state
        ввод = typed.isEmpty ? heard : typed + " " + heard  // cyrillic-ok: existing state
        // Read the answer only if the question really went out: a send
        // that declined would leave the old answer last, and reading it
        // again would answer a question nobody heard sent.
        let before = сообщения.count  // cyrillic-ok: existing state
        await отправить()  // cyrillic-ok: existing state
        let sent = сообщения.count > before  // cyrillic-ok: existing state
        if sent, let answer = сообщения.last, !answer.свой {  // cyrillic-ok: existing state
          await voice.speak(answer.текст)  // cyrillic-ok: existing state
        }
        switch VoiceInput.afterAnswer(conversing: conversing, shown: tabIsShown, sent: sent,
                                      phase: voice.phase, turnOf: turnOf, current: conversation) {
        case .listen: await pressMic()
        case .end: conversing = false
        case .leave: break
        }
      case .nothing:
        if conversing {
          conversing = false
          notice(say("Nobody spoke, so the conversation ended. Hold the mic to start again.",
                     "Тишина, разговор закончен. Удерживайте микрофон, чтобы начать снова."))
        } else {
          notice(say("I did not catch any words. Press the mic and try again.",
                     "Не расслышал ни слова. Нажмите микрофон и скажите ещё раз."))
        }
      case .problem(let problem):
        conversing = false
        notice(problem)
      }
    case .hearing:
      break
    }
  }

  /// A word from the app itself, in the agent's place in the chat.
  private func notice(_ text: String) {
    сообщения.append(.init(свой: false, текст: text))  // cyrillic-ok: existing state
  }

  private func отправить() async {
    // A card's turn never goes out before the server answered with the
    // card's thread: an old render would file it in the person's own chat.
    guard canWrite else { return }
    let вопрос = ввод
    ввод = ""
    идёт = true
    /**
     * СНЯТИЕ ФЛАГА ЧЕРЕЗ `defer`, А НЕ СТРОКОЙ В КОНЦЕ.
     *
     * Строка в конце уже не сработала один раз: выход по `guard
     * Identity.known` ниже возвращал управление, минуя `идёт = false`, и
     * кнопка отправки оставалась выключенной НАВСЕГДА. Человек без ключа
     * агента получал ровно одну попытку за запуск приложения, после чего
     * чат становился доступным только на чтение.
     *
     * Раньше это было почти незаметно: кнопкой служила иконка-стрелка, и
     * выключенная она отличалась от включённой только яркостью. Кнопка со
     * словом показывает состояние прямым текстом — «Идёт…», которое не
     * заканчивается, — и дефект стало видно на первом же кадре.
     */
    defer { идёт = false }

    /*
     * The snapshot is taken BEFORE this question and the blank answer bubble
     * are appended. Otherwise the question would travel twice and the
     * placeholder would travel as a turn whose content is "".
     */
    let priorTurns = сообщения

    сообщения.append(.init(свой: true, текст: вопрос))
    сообщения.append(.init(свой: false, текст: ""))
    let i = сообщения.count - 1

    guard Identity.known else {
      /**
       * Nothing to identify ourselves with -- say so INSTEAD OF staying silent.
       *
       * The request used to go out with no identity, the server answered 401,
       * the stream ended empty, and the chat kept an empty bubble. The person
       * saw a non-working agent with not one word about why.
       *
       * TEXT UPDATED: this used to say "paste the agent key, Telegram sign-in
       * is coming next" -- Telegram sign-in has since shipped (`SignInView`),
       * and the "agent key" is now only a debug path. The old text sent
       * people chasing a sign-in method that no longer existed, and was
       * indistinguishable from "sync is broken": the agent gave the same
       * answer in the app while the bot and mini app showed something else,
       * with no explanation anywhere.
       */
      сообщения[i].текст = say(
        "I cannot introduce myself to the server — it does not know who is "
          + "asking, so it refuses.\n\nOpen Profile and sign in with the code "
          + "from @t27ai_bot (the /app command → “🔑 Sign in to the app”). "
          + "After that the chat history arrives from the bot and the mini app by itself.",
        "Не могу представиться серверу — он не знает, кто спрашивает, и "
          + "отвечает отказом.\n\nЗайдите в Профиль и войдите по коду из бота "
          + "@t27ai_bot (команда /app → «🔑 Войти в приложение»). "
          + "После входа история чата подтянется из бота и мини-аппа сама.")
      return
    }

    /**
     * DECLARED BEFORE `do`, NOT INSIDE IT.
     *
     * `catch` is a sibling of `do`, not its interior: a variable declared
     * inside `do` goes out of scope at its closing brace and `catch` can no
     * longer see it. It is needed right there -- to attach the turn id to
     * the failure report -- so it lives outside instead.
     */
    var turnId: String?
    do {
      var r = URLRequest(url: API.base.appendingPathComponent("api/agent/chat"))
      r.httpMethod = "POST"
      r.setValue("application/json", forHTTPHeaderField: "Content-Type")
      // Личность. Без неё сервер отвечает 401, а экран молчал: агент просто
      // не отвечал, и понять почему было нельзя.
      for (k, v) in Identity.headers() { r.setValue(v, forHTTPHeaderField: k) }
      /*
       * The whole conversation travels, not just the question.
       *
       * This used to be `[["role": "user", "content": вопрос]]`: the model got
       * ONE turn and answered with no memory, so "now make it shorter" had
       * nothing to refer to. The server expects this shape -- it records only
       * the LAST user turn of what arrives, so passing the full transcript
       * duplicates nothing.
       *
       * `surface: "ios"` makes the origin visible in the shared feed. The
       * server knows the word; without it the turn was stored as "unknown".
       */
      r.httpBody = try JSONSerialization.data(
        withJSONObject: AgentChatView.chatBody(
          history: priorTurns, question: вопрос, task: task))

      let (поток, response) = try await URLSession.shared.bytes(for: r)
      /*
       * A REFUSAL IS NOT A STREAM. A 4xx answers with one JSON object and no
       * `тип`, so reading it as events found nothing and the bubble said "the  // cyrillic-ok: the wire key
       * agent did not put an answer together" -- about a request the server
       * had refused, with the reason sitting unread in the body.
       */
      if let http = response as? HTTPURLResponse, !(200..<300).contains(http.statusCode) {
        var raw = Data()
        for try await byte in поток {
          raw.append(byte)
          if raw.count > 8192 { break }
        }
        let body = (try? JSONSerialization.jsonObject(with: raw)) as? [String: Any] ?? [:]
        сообщения[i].текст = AgentChatView.refusal(status: http.statusCode, body: body)
        return
      }
      var послеИнструмента = false
      /**
       * FOUR OF THE FIVE DOCUMENTED EVENT TYPES ABOVE THE CLASS
       * ("размышление", "текст", "инструмент", "результат", "готово") --
       * ONLY TWO WERE ACTUALLY HANDLED.
       *
       * The bot (`trinityAgent.ts`) and the web client (`agentStream.ts`)
       * read the same stream, and both parse "ошибка" and "готово"/"обрыв" --
       * each only after it cost a real production incident (see their own
       * comments, dated 2026-09-16 and 08.09.2026). iOS caught both in a
       * `default: break` -- a mid-answer error and a step-limit truncation
       * looked IDENTICAL: the reply just went silent with no explanation,
       * indistinguishable from the agent having nothing to say.
       */
      var hasText = false
      var hasError = false
      var truncationReason = ""
      for try await строка in поток.lines {
        guard let d = строка.data(using: .utf8),
              let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any]
        else { continue }
        switch o["тип"] as? String {
        case "ход":
          turnId = o["id"] as? String
        case "текст":
          // Тот же разрыв абзаца, что и в вебе: агент говорит несколько раз
          // за ответ, и куски из разных ходов иначе слипаются в одну строку.
          if послеИнструмента, !сообщения[i].текст.isEmpty {
            сообщения[i].текст += "\n\n"
          }
          послеИнструмента = false
          hasText = true
          сообщения[i].текст += (o["текст"] as? String) ?? ""
        case "инструмент":
          послеИнструмента = true
          if let имя = o["имя"] as? String { сообщения[i].инструменты.append(имя) }
          // Предложение приходит в результате инструмента и НЕ является текстом
          // ответа: показать его абзацем значило бы дать человеку прочитать
          // просьбу и не дать на неё ответить.
          if let р = o["результат"] as? [String: Any], р["предложение"] as? Bool == true {
            сообщения[i].предложение = Предложение(
              действие: р["действие"] as? String ?? "",
              куда: р["куда"] as? String ?? "",
              что: р["что"] as? String,
              пояснение: р["пояснение"] as? String ?? "",
              одобрено: nil
            )
          }
        case "ошибка":
          // Same styling as the web: a "⚠️ ..." paragraph of its own,
          // appended after any text that already arrived, not in place of it.
          hasError = true
          let errorText = AgentChatView.streamFailure(o)
          сообщения[i].текст += (сообщения[i].текст.isEmpty ? "" : "\n\n") + "⚠️ \(errorText)"
        case "proposal":
          /*
           * A MESSAGE PREPARED FOR SOMEBODY ELSE, waiting for the press. The
           * same event the web reads (player lib/agentStream.ts toSendCard):
           * the draft with its one-time secret, sent only to the client whose
           * turn made it. Before this case the event fell to `default` and the
           * card below was declared and never shown.
           */
          if let card = AgentChatView.proposalCard(o["proposal"]) {
            сообщения[i].предложение = card  // cyrillic-ok: existing state
          }
        case "готово":
          // The truncation-reason field only arrives when the step limit is
          // hit -- the server explains the reason in the same words it gives
          // the bot and web.
          if let truncation = o["обрыв"] as? String, !truncation.isEmpty {
            truncationReason = truncation
          } else if o["code"] as? String == "step_limit" {
            truncationReason = "\(o["витков"] as? Int ?? 0)"  // cyrillic-ok: the wire key
          }
        default: break
        }
      }
      /*
       * SILENCE IS NOT A SUCCESS WITH AN EMPTY BUBBLE.
       *
       * If the whole stream produced no text and no error, that is not "the
       * agent had nothing to say" -- it's the same gap the web tells apart
       * with its own `!hasText && !hasError`. An empty bubble with no hint
       * read as "the agent hung", indistinguishable from an actual hang.
       */
      if !hasText, !hasError {
        сообщения[i].текст = truncationReason.isEmpty
          ? say("The agent did not put an answer together. Ask again, or more precisely.",
                "Агент не сформулировал ответ. Повтори вопрос или уточни его.")
          : AgentChatView.stepLimitSentence(truncationReason)
      } else if !truncationReason.isEmpty {
        сообщения[i].текст += "\n\n⚠️ \(AgentChatView.stepLimitSentence(truncationReason))"
      }
    } catch {
      /**
       * PARTIAL ANSWER IS KEPT, NOT OVERWRITTEN.
       *
       * This used to be `сообщения[i].текст = "Не дошло до сервера: ..."` --
       * an assignment, not an append. If the network dropped AFTER the agent
       * had already dictated half an answer, the person lost exactly what
       * they had already read: the on-screen text was replaced by the error
       * wholesale. The bot fixed the same class of bug in its own incident
       * (2026-09-16, "KEEP WHAT ALREADY ARRIVED"), the web fixed it in
       * another (08.09.2026, `receivedText && m.text ? ... : ''`); both had
       * already learned this lesson separately, and it never reached the phone.
       */
      let partial = сообщения[i].текст
      сообщения[i].текст =
        (partial.isEmpty ? "" : partial + "\n\n")
        + say("Did not reach the server: \(error.localizedDescription)",
              "Не дошло до сервера: \(error.localizedDescription)")
      ClientErrorBeacon.report(
        kind: "agent_stream_failed",
        message: error.localizedDescription,
        context: "receivedText=\(!partial.isEmpty) turn=\(turnId ?? "none")"
      )
    }
  }
}

/**
 * Профиль переехал в ProfileScreen.swift и стал нативным целиком.
 *
 * Имя оставлено псевдонимом: на него ссылается таб-бар, и менять две вещи
 * разом — лишний способ ошибиться. Псевдоним уберём, когда останется один
 * вызов.
 */
typealias ProfileView = ProfileScreen

/**
 * Окно подтверждения: последний шаг перед тем, как что-то уйдёт другому человеку.
 *
 * ПОЧЕМУ ЭТО ОТДЕЛЬНЫЙ ВИД, А НЕ СТРОКА В ЛЕНТЕ. Согласие, которое дают не
 * глядя, — не согласие. Адресат и текст показаны ЦЕЛИКОМ и до нажатия: если бы
 * текст сворачивался в «…», человек одобрял бы то, чего не прочитал, а именно
 * это и нужно тому, кто подложил указание в чужое сообщение.
 *
 * Отказ стоит первым и набран обычным весом, одобрение — вторым. Обратный
 * порядок превращает окно в формальность, которую проматывают.
 */
struct ОкноПодтверждения: View {
  let предложение: AgentChatView.Предложение
  let ответить: (Bool) -> Void

  /**
   * The title AND both buttons follow the action.
   *
   * The confirm button used to say "Отправить" for every action, so marking
   * a chat as read meant pressing "Send" -- the one word that makes a
   * careful person stop. Each verb now names what will actually happen.
   */
  struct Labels: Equatable {
    let title: String
    let confirm: String
    let cancel: String
  }

  static func labels(for action: String, russian: Bool = speaksRussian) -> Labels {
    func l(_ en: String, _ ru: String) -> String { russian ? ru : en }
    switch action {
    case "send":
      return Labels(title: l("Send the message?", "Отправить сообщение?"),
                    confirm: l("Send", "Отправить"), cancel: l("Don't send", "Не отправлять"))
    case "forward":
      return Labels(title: l("Forward it?", "Переслать?"),
                    confirm: l("Forward", "Переслать"), cancel: l("Don't forward", "Не пересылать"))
    case "read":
      return Labels(title: l("Mark as read?", "Пометить прочитанным?"),
                    confirm: l("Mark as read", "Пометить"), cancel: l("Not now", "Не сейчас"))
    default:
      return Labels(title: l("Confirm the action?", "Подтвердить действие?"),
                    confirm: l("Confirm", "Подтвердить"), cancel: l("Cancel", "Отмена"))
    }
  }

  private var labels: Labels { Self.labels(for: предложение.действие) }  // cyrillic-ok: pre-existing field names

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      Text(labels.title)
        .font(.headline)
        .foregroundStyle(Тема.Цвет.текст)

      HStack(spacing: 6) {
        Text(say("To", "Кому")).foregroundStyle(Тема.Цвет.текстПриглушённый)
        Text(предложение.куда)
          .foregroundStyle(Тема.Цвет.акцент)
          .textSelection(.enabled)
      }
      .font(.subheadline)

      if let что = предложение.что, !что.isEmpty {
        // Целиком и с возможностью выделить: человек должен иметь возможность
        // перечитать и скопировать то, что уйдёт от его имени.
        Text(что)
          .font(.body)
          .foregroundStyle(Тема.Цвет.текст)
          .textSelection(.enabled)
          .frame(maxWidth: .infinity, alignment: .leading)
          .padding(12)
          .background(Тема.Цвет.карточка, in: RoundedRectangle(cornerRadius: 10))
      }

      Text(предложение.пояснение)
        .font(.caption)
        .foregroundStyle(Тема.Цвет.текстПриглушённый)

      HStack(spacing: 10) {
        Button(labels.cancel) { ответить(false) }  // cyrillic-ok: pre-existing callback
          .buttonStyle(.bordered)
          .frame(minHeight: 44)

        Button(labels.confirm) { ответить(true) }  // cyrillic-ok: pre-existing callback
          .buttonStyle(.borderedProminent)
          .frame(minHeight: 44)
      }
      .font(.subheadline)
    }
    .padding(16)
    .background(Тема.Цвет.поверхность, in: RoundedRectangle(cornerRadius: 14))
    .overlay(
      RoundedRectangle(cornerRadius: 14)
        .stroke(Тема.Цвет.предупреждение.opacity(0.5), lineWidth: 1)
    )
  }
}

// MARK: - Failures, in the reader's language

/*
 * `/api/agent/chat` names its failures with a `code` (since 2026-10-02): on
 * the HTTP refusal, on an `ошибка` event, on a `готово` that hit the step  // cyrillic-ok: the event names
 * limit. Its words are for a developer -- some Russian, the thread gate's
 * English -- so the app says the code's sentence instead. The rule is the
 * web's (player lib/agentChatText.ts): a Russian reader keeps the server's
 * Russian words, the most precise there are; an unknown code gives the
 * server's words when they are readable, and a plain "could not answer"
 * when not. Every code is checked against the server by
 * render/agent-chat-codes.test.ts.
 */
extension AgentChatView {
  nonisolated static func failureSentence(
    code: String?, words: String?, fallbackEN: String, fallbackRU: String,
    russian: Bool = speaksRussian
  ) -> String {
    func l(_ en: String, _ ru: String) -> String { russian ? ru : en }
    let sentences: [String: String] = [
      "sign_in": l(
        "The server does not know who is asking — open Profile and sign in again with the code from @t27ai_bot.",
        "Сервер не знает, кто спрашивает, — зайдите в Профиль и войдите заново по коду из @t27ai_bot."),
      "forbidden": l(
        "This key cannot talk to the agent.",
        "С этим ключом нельзя говорить с агентом."),
      "bad_request": l(
        "The server did not understand the request — update the app.",
        "Сервер не понял запрос — обновите приложение."),
      "agent_unavailable": l(
        "This agent is not available right now.",
        "Этот агент сейчас недоступен."),
      "agent_adapter_missing": l(
        "This agent has no runtime attached yet.",
        "К этому агенту ещё не подключён его runtime."),
      "not_seller": l(
        "Only a seller can talk to the agent about a client.",
        "Говорить с агентом о клиенте может только продавец."),
      "no_answer": l(
        "None of the models answered. Try again in a minute.",
        "Ни одна модель не ответила. Повторите через минуту."),
      "model_failed": l(
        "The model failed to answer. Try again in a minute.",
        "Модель не смогла ответить. Повторите через минуту."),
      "internal": l(
        "Something broke on the server. Try again in a minute.",
        "На сервере что-то сломалось. Повторите через минуту."),
      "step_limit": l(
        "Ran out of steps — try a smaller task.",
        "Не уложился в шаги — попробуй задачу поменьше."),
      "lane_limit": l(
        "Your browser already has as many chats working in it as it can hold. Continue in one of them, or wait until one goes quiet.",
        "В вашем браузере уже работает столько чатов, сколько он вмещает. Продолжите в одном из них или подождите, пока какой-то затихнет."),
    ]
    let text = (words ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    let cyrillic = text.unicodeScalars.contains { (0x0400...0x04FF).contains($0.value) }
    if russian, cyrillic { return text }
    if let code, let known = sentences[code] { return known }
    if !text.isEmpty, russian || !cyrillic { return text }
    return l(fallbackEN, fallbackRU)
  }

  /// A refused request (any non-2xx before the stream opens), from its body.
  nonisolated static func refusal(
    status: Int, body: [String: Any], russian: Bool = speaksRussian
  ) -> String {
    failureSentence(
      code: body["code"] as? String,
      words: body["error"] as? String ?? body["detail"] as? String,
      fallbackEN: "The agent could not answer (the server answered \(status)).",
      fallbackRU: "Агент не ответил (сервер ответил \(status)).",
      russian: russian)
  }

  /// The step limit. The server's `обрыв` names the limit in Russian; an  // cyrillic-ok: the field name
  /// English reader gets the count out of it, not the words.
  nonisolated static func stepLimitSentence(
    _ reason: String, russian: Bool = speaksRussian
  ) -> String {
    func l(_ en: String, _ ru: String) -> String { russian ? ru : en }
    let cyrillic = reason.unicodeScalars.contains { (0x0400...0x04FF).contains($0.value) }
    if russian, cyrillic {
      return "Не уложился в шаги: \(reason). Попробуй задачу поменьше." // ru-only-ok: a Russian reader keeps the server's words
    }
    let digits = reason.split(whereSeparator: { !$0.isNumber }).first.map(String.init)
    if !russian, let digits, let n = Int(digits), n > 0 {
      return "Stopped after \(n) tool steps — try a smaller task."
    }
    return l(
      "Ran out of steps — try a smaller task.",
      "Не уложился в шаги — попробуй задачу поменьше.")
  }

  /// An `ошибка` event in the middle of the stream.  // cyrillic-ok: the event name
  nonisolated static func streamFailure(
    _ event: [String: Any], russian: Bool = speaksRussian
  ) -> String {
    failureSentence(
      code: event["code"] as? String,
      words: event["текст"] as? String,
      fallbackEN: "The agent could not answer. Try again in a minute.",
      fallbackRU: "Агент не смог ответить. Повторите через минуту.",
      russian: russian)
  }
}

// MARK: - Answering a prepared message

extension AgentChatView {
  /// The stream's `proposal`, narrowed like the web's `toSendCard`: anything
  /// without an id and a secret is no card at all.
  // cyrillic-ok-next-line
  static func proposalCard(_ raw: Any?) -> Предложение? {
    guard let r = raw as? [String: Any],
      let id = r["id"] as? String, !id.isEmpty,
      let secret = r["secret"] as? String, !secret.isEmpty
    else { return nil }
    let target = (r["display"] as? String) ?? (r["target"] as? String) ?? ""
    var why = say(
      "Nothing is sent until you press Send.",
      "Ничего не уйдёт, пока вы не нажмёте «Отправить».")
    if let media = r["media"] as? [String: Any], let kind = media["kind"] as? String {
      why = say("Attached: \(kind). ", "Вложение: \(kind). ") + why
    }
    // cyrillic-ok-next-line
    return Предложение(
      // cyrillic-ok-next-line
      действие: (r["action"] as? String) ?? "send", куда: target, что: r["what"] as? String,
      // cyrillic-ok-next-line
      пояснение: why, одобрено: nil, id: id, secret: secret)
  }

  @ViewBuilder
  // cyrillic-ok-next-line
  func proposalCard(_ card: Предложение, turn: UUID) -> some View {
    VStack(alignment: .leading, spacing: 6) {
      // cyrillic-ok-next-line
      switch card.одобрено {
      case nil:
        // cyrillic-ok-next-line
        ОкноПодтверждения(предложение: card) { send in
          Task { await answerProposal(turn: turn, send: send) }
        }
        .disabled(answering.contains(turn))
        .opacity(answering.contains(turn) ? 0.6 : 1)
      case true?:
        Label(say("Sent", "Отправлено"), systemImage: "paperplane")
          .font(Typeface.style(.footnote))
          .foregroundStyle(Palette.accent)
      case false?:
        Label(say("Not sent", "Не отправлено"), systemImage: "xmark")
          .font(Typeface.style(.footnote))
          .foregroundStyle(Palette.textMuted)
      }
      if let note = proposalNotes[turn] {
        Text(note)
          .font(Typeface.style(.footnote))
          .foregroundStyle(Palette.warning)
      }
    }
  }

  /**
   The same two doors the bot's buttons and the web card use, authorised by
   the card's one-time secret AND this app's session. The decision is recorded
   only when the server took it: a send that failed must stay answerable, or
   the person would read "sent" over a message nobody received.
   */
  func answerProposal(turn: UUID, send: Bool) async {
    // cyrillic-ok-next-line
    guard let i = сообщения.firstIndex(where: { $0.id == turn }),
      // cyrillic-ok-next-line
      let card = сообщения[i].предложение, let id = card.id, let secret = card.secret
    else { return }
    answering.insert(turn)
    defer { answering.remove(turn) }
    proposalNotes[turn] = nil
    var r = URLRequest(
      url: API.base.appendingPathComponent("api/tg/proposal/\(send ? "confirm" : "cancel")"))
    r.httpMethod = "POST"
    r.setValue("application/json", forHTTPHeaderField: "Content-Type")
    for (k, v) in Identity.headers() { r.setValue(v, forHTTPHeaderField: k) }
    r.httpBody = try? JSONSerialization.data(withJSONObject: ["id": id, "secret": secret])
    do {
      let (data, resp) = try await URLSession.shared.data(for: r)
      let status = (resp as? HTTPURLResponse)?.statusCode ?? 0
      let body = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
      if (200..<300).contains(status), body["ok"] as? Bool != false {
        // cyrillic-ok-next-line
        if let j = сообщения.firstIndex(where: { $0.id == turn }) {
          // cyrillic-ok-next-line
          сообщения[j].предложение?.одобрено = send
        }
      } else {
        let why = (body["error"] as? String) ?? "HTTP \(status)"
        proposalNotes[turn] = say("Not done: \(why)", "Не получилось: \(why)")
      }
    } catch {
      proposalNotes[turn] = say(
        "No connection: \(error.localizedDescription)",
        "Нет связи: \(error.localizedDescription)")
    }
  }
}
