import { describe, it, expect, vi, beforeEach } from 'vitest'
import md5 from 'md5'

const ПАРОЛЬ = 'пароль2-для-проверки'

const supabase = vi.hoisted(() => ({
  getPaymentByInvId: vi.fn(),
  updateUserBalance: vi.fn(),
  notifyBotOwners: vi.fn(),
  supabaseAdmin: {
    from: vi.fn(() => supabase.supabaseAdmin),
    update: vi.fn(() => supabase.supabaseAdmin),
    eq: vi.fn(() => supabase.supabaseAdmin),
    select: vi.fn(async () => ({ data: [{ id: 1 }], error: null })),
  } as any,
}))

vi.mock('@/core/supabase/payments', () => ({
  getPaymentByInvId: supabase.getPaymentByInvId,
}))
vi.mock('@/core/supabase/updateUserBalance', () => ({
  updateUserBalance: supabase.updateUserBalance,
}))
vi.mock('@/core/supabase/notifyBotOwners', () => ({
  notifyBotOwners: supabase.notifyBotOwners,
}))
vi.mock('@/core/supabase', () => ({
  supabaseAdmin: supabase.supabaseAdmin,
  getPaymentByInvId: supabase.getPaymentByInvId,
}))
vi.mock('@/core/bot', () => ({
  getBotByName: vi.fn(async () => ({
    bot: { telegram: { sendMessage: vi.fn(async () => undefined) } },
  })),
}))

import router from '@/api_server/routes/robokassa.routes'

function обработчик(путь: string) {
  const слои = (router as any).stack as any[]
  const слой = слои.find(l => l.route?.path === путь && l.route?.methods?.post)
  expect(слой, `маршрут ${путь} не найден`).toBeTruthy()
  const шаги = слой.route.stack.map((s: any) => s.handle)
  return шаги[шаги.length - 1]
}

function ответ() {
  const о: any = {
    код: 0,
    тело: '',
    status(c: number) {
      о.код = c
      return о
    },
    send(t: unknown) {
      о.тело = String(t)
      return о
    },
  }
  return о
}

const подпись = (сумма: string, счёт: string, пароль = ПАРОЛЬ) =>
  md5(`${сумма}:${счёт}:${пароль}`).toUpperCase()

function запрос(тело: Record<string, unknown>) {
  return {
    body: тело,
    headers: {},
    query: {},
    originalUrl: '/api/payment-success',
    method: 'POST',
    ip: '127.0.0.1',
  } as any
}

const SITE_INV = '1900000000'

describe('сайтовый счёт (InvId >= 1.9e9) пересылается на render', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.ROBOKASSA_PASSWORD_2 = ПАРОЛЬ
    vi.unstubAllGlobals()
  })

  it('успешная пересылка: возвращается ответ render', async () => {
    const fetchMock = vi.fn(async () => ({
      status: 200,
      text: async () => `OK${SITE_INV}`,
    }))
    vi.stubGlobal('fetch', fetchMock)

    const о = ответ()
    await обработчик('/payment-success')(
      запрос({
        OutSum: '13290',
        InvId: SITE_INV,
        SignatureValue: подпись('13290', SITE_INV),
      }),
      о
    )
    expect(о.код).toBe(200)
    expect(о.тело).toBe(`OK${SITE_INV}`)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://app.t27.ai/api/course/checkout/result')
    expect((init as any).method).toBe('POST')
  })

  it('render недоступен: не OK, 502', async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error('network down')
    })
    vi.stubGlobal('fetch', fetchMock)

    const о = ответ()
    await обработчик('/payment-success')(
      запрос({
        OutSum: '13290',
        InvId: SITE_INV,
        SignatureValue: подпись('13290', SITE_INV),
      }),
      о
    )
    expect(о.код).toBe(502)
    expect(о.тело).not.toContain('OK')
    expect(supabase.getPaymentByInvId).not.toHaveBeenCalled()
    expect(supabase.updateUserBalance).not.toHaveBeenCalled()
  })

  it('ботский счёт (< 1.9e9) идёт обычным путём, fetch не вызывается', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    supabase.getPaymentByInvId.mockResolvedValue({
      data: {
        id: 1,
        inv_id: '777',
        telegram_id: '4242',
        stars: 100,
        amount: 1000,
        status: 'PENDING',
        bot_name: 'тест_бот',
        subscription_type: null,
      },
      error: null,
    })
    supabase.supabaseAdmin.select.mockResolvedValue({
      data: [{ id: 1 }],
      error: null,
    })

    const о = ответ()
    await обработчик('/payment-success')(
      запрос({
        OutSum: '1000',
        InvId: '777',
        SignatureValue: подпись('1000', '777'),
      }),
      о
    )
    expect(fetchMock).not.toHaveBeenCalled()
    expect(supabase.updateUserBalance).toHaveBeenCalled()
  })

  it('поддельная подпись для сайтового счёта — 400, без пересылки', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const о = ответ()
    await обработчик('/payment-success')(
      запрос({
        OutSum: '13290',
        InvId: SITE_INV,
        SignatureValue: подпись('13290', SITE_INV, 'не-тот-пароль'),
      }),
      о
    )
    expect(о.код).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('нет подписи — 400', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const о = ответ()
    await обработчик('/payment-success')(
      запрос({ OutSum: '13290', InvId: SITE_INV }),
      о
    )
    expect(о.код).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
