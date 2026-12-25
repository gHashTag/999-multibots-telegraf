import { describe, it, expect, beforeEach, vi } from 'vitest'
import fs from 'fs/promises'
import path from 'path'

// Мокаем модули
vi.mock('fs/promises')
vi.mock('replicate')

describe('Storyboard Generator', () => {
  const testPhotoPath =
    '/Users/playra/bible_vibecoder/assets/ai-stars/playom.jpg'
  const testScenario = `# 🕊️ Молитва Этики ИИ

## Музыкальная Версия для Клубного Трека

### Раскадровка (30 кадров):

**[00:00-00:05] INTRO - Пробуждение**
1. **Кадр 1:** Рассвет над Бурдж-Халифа
2. **Кадр 2:** Крупный план: глаза девушки открываются
3. **Кадр 3:** Она в белой парандже`

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('generateStoryboardFromPhoto', () => {
    it('должен проверить существование исходной фотографии', async () => {
      // Arrange
      vi.mocked(fs.access).mockRejectedValue(new Error('File not found'))

      // Act & Assert
      await expect(
        generateStoryboardFromPhoto(testPhotoPath, testScenario)
      ).rejects.toThrow('Фото не найдено')
    })

    it('должен извлечь кадры из сценария', async () => {
      // Arrange
      vi.mocked(fs.access).mockResolvedValue(undefined)
      vi.mocked(fs.readFile).mockResolvedValue(Buffer.from('fake image'))

      // Act
      const result = await generateStoryboardFromPhoto(
        testPhotoPath,
        testScenario
      )

      // Assert
      expect(result.frames).toHaveLength(3)
      expect(result.frames[0].number).toBe(1)
      expect(result.frames[0].description).toContain('Рассвет над Бурдж-Халифа')
    })

    it('должен создать промпты для каждого кадра с учетом контекста референса', async () => {
      // Arrange
      vi.mocked(fs.access).mockResolvedValue(undefined)
      vi.mocked(fs.readFile).mockResolvedValue(Buffer.from('fake image'))

      // Act
      const result = await generateStoryboardFromPhoto(
        testPhotoPath,
        testScenario
      )

      // Assert
      expect(result.frames[0].prompt).toContain('cinematic shot')
      expect(result.frames[0].prompt).toContain('consistent character')
      expect(result.frames[0].prompt).toContain('Dubai skyline')
    })

    it('должен использовать контекст из референсной фотографии', async () => {
      // Arrange
      vi.mocked(fs.access).mockResolvedValue(undefined)
      vi.mocked(fs.readFile).mockResolvedValue(Buffer.from('fake image'))

      // Act
      const result = await generateStoryboardFromPhoto(
        testPhotoPath,
        testScenario
      )

      // Assert
      expect(result.referenceImagePath).toBe(testPhotoPath)
      expect(result.frames[0].referenceContext).toBeDefined()
      expect(result.frames[0].referenceContext).toContain(
        'same person as reference'
      )
    })

    it('должен сгенерировать изображения для каждого кадра', async () => {
      // Arrange
      vi.mocked(fs.access).mockResolvedValue(undefined)
      vi.mocked(fs.readFile).mockResolvedValue(Buffer.from('fake image'))
      vi.mocked(fs.mkdir).mockResolvedValue(undefined)
      vi.mocked(fs.writeFile).mockResolvedValue(undefined)

      // Act
      const result = await generateStoryboardFromPhoto(
        testPhotoPath,
        testScenario
      )

      // Assert
      expect(result.outputDirectory).toContain('storyboard_')
      expect(result.frames[0].outputPath).toContain('frame_01.jpg')
      expect(fs.writeFile).toHaveBeenCalledTimes(3)
    })

    it('должен создать финальную раскадровку в формате HTML', async () => {
      // Arrange
      vi.mocked(fs.access).mockResolvedValue(undefined)
      vi.mocked(fs.readFile).mockResolvedValue(Buffer.from('fake image'))
      vi.mocked(fs.mkdir).mockResolvedValue(undefined)
      vi.mocked(fs.writeFile).mockResolvedValue(undefined)

      // Act
      const result = await generateStoryboardFromPhoto(
        testPhotoPath,
        testScenario
      )

      // Assert
      expect(result.htmlPath).toContain('storyboard.html')
      const writeFileCalls = vi.mocked(fs.writeFile).mock.calls
      const htmlCall = writeFileCalls.find(call =>
        (call[0] as string).includes('storyboard.html')
      )
      expect(htmlCall).toBeDefined()
      expect(htmlCall?.[1]).toContain('<html>')
      expect(htmlCall?.[1]).toContain('frame_01.jpg')
    })

    it('должен обработать ошибки генерации изображений', async () => {
      // Arrange
      vi.mocked(fs.access).mockResolvedValue(undefined)
      vi.mocked(fs.readFile).mockResolvedValue(Buffer.from('fake image'))
      const mockReplicateError = new Error('API limit exceeded')

      // Act & Assert
      await expect(
        generateStoryboardFromPhoto(testPhotoPath, testScenario, {
          mockError: mockReplicateError,
        })
      ).rejects.toThrow('Ошибка генерации изображений')
    })
  })
})
