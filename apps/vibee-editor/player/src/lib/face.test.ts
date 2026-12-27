import { expect, it, vi } from 'vitest'
vi.mock('@/config', () => ({ API_BASE: '' }))
import { faceOf } from './face'

it('a dying link of Telegram becomes our own address, an uploaded picture stays', () => {
  const old =
    'https://vibee-render-production.up.railway.app/proxy/image?url=https%3A%2F%2Ft.me%2Fi%2Fuserpic%2F320%2Fx'
  expect(faceOf(old, 't27_dev', 1)).toBe('/api/face/t27_dev')
  expect(faceOf(null, '', 144022504)).toBe('/api/face/144022504')
  expect(faceOf('https://app.t27.ai/s3/a.jpg', 't27_dev')).toBe(
    'https://app.t27.ai/s3/a.jpg'
  )
  expect(faceOf('null', undefined)).toBeNull()
})
