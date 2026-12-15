import { useState, useRef, useEffect } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import { RENDER_URL } from '@/config'
import {
  templatesAtom,
  selectedTemplateIdAtom,
  selectTemplateAtom,
  removeTemplateAtom,
  addTemplateAtom,
  saveCurrentSettingsAtom,
  templateSettingsAtom,
  coverImageAtom,
  type Template,
} from '@/atoms'
import {
  serverTemplatesAtom,
  serverTemplatesLoadingAtom,
  serverTemplatesErrorAtom,
  loadServerTemplatesAtom,
  applyServerTemplateAtom,
} from '@/atoms/serverTemplates'
import { useLanguage } from '@/hooks/useLanguage'
import {
  LayoutTemplate,
  Check,
  Trash2,
  Plus,
  Download,
  Upload,
} from 'lucide-react'
import './TemplatesPanel.css'

// Default cover for built-in templates
const DEFAULT_COVER = '/covers/poster.jpeg'

/**
 * A PREVIEW THAT ONLY PLAYS WHILE IT IS SEEN.
 *
 * Five looping videos in the side panel: the browser starts muted autoplay
 * with no sound and no restrictions, but there is no reason to decode frames
 * for cards that have scrolled out of view. An IntersectionObserver starts
 * the preview when it enters the visible zone and pauses it on exit — what
 * is visible always plays, what is hidden does not burn the battery.
 */
function CanonPreview({ src }: { src: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    const io = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            void el.play().catch(() => {})
          } else {
            el.pause()
          }
        }
      },
      { threshold: 0.25 }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <video
      ref={videoRef}
      className="canon-video"
      src={src}
      autoPlay
      loop
      muted
      playsInline
      preload="metadata"
    />
  )
}

export function TemplatesPanel() {
  const { t } = useLanguage()
  const templates = useAtomValue(templatesAtom)
  const selectedTemplateId = useAtomValue(selectedTemplateIdAtom)
  const selectTemplate = useSetAtom(selectTemplateAtom)
  const removeTemplate = useSetAtom(removeTemplateAtom)
  const addTemplate = useSetAtom(addTemplateAtom)
  const saveCurrentSettings = useSetAtom(saveCurrentSettingsAtom)
  const templateSettings = useAtomValue(templateSettingsAtom)
  const currentCoverImage = useAtomValue(coverImageAtom)
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set())

  // Настоящие шаблоны сервера. Локальный массив остаётся личными
  // пресетами человека, но выбирать КАНОН (нуар / сплит / гравюра) можно
  // только из того, что сервер реально умеет отрендерить.
  const serverTemplates = useAtomValue(serverTemplatesAtom)
  const serverLoading = useAtomValue(serverTemplatesLoadingAtom)
  const serverError = useAtomValue(serverTemplatesErrorAtom)
  const loadServerTemplates = useSetAtom(loadServerTemplatesAtom)
  const applyServerTemplate = useSetAtom(applyServerTemplateAtom)
  useEffect(() => {
    void loadServerTemplates()
  }, [loadServerTemplates])
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleExportSettings = () => {
    const data: Record<string, unknown> = {}
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && (key.startsWith('vibee-') || key.startsWith('editor:'))) {
        try {
          data[key] = JSON.parse(localStorage.getItem(key)!)
        } catch {
          data[key] = localStorage.getItem(key)
        }
      }
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `vibee-settings-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportSettings = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result as string)
        for (const [key, value] of Object.entries(data)) {
          localStorage.setItem(
            key,
            typeof value === 'string' ? value : JSON.stringify(value)
          )
        }
        window.location.reload()
      } catch {
        alert('Invalid settings file')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  // The selected CANON (a server template), not a local preset: the line
  // under the grid tells the truth only when a canon is actually selected.
  // For a local template the lookup in the server list yields undefined, and
  // the note with an empty name would be a false alarm.
  const selectedCanon = serverTemplates.find(t => t.id === selectedTemplateId)

  // Get thumbnail from saved settings, current state, or default
  const getThumbnail = (template: Template): string | undefined => {
    // For currently selected template - use current cover image
    if (template.id === selectedTemplateId) {
      return currentCoverImage || DEFAULT_COVER
    }
    // For other templates - use saved settings
    const settings = templateSettings[template.id]
    if (settings?.coverImage) {
      return settings.coverImage
    }
    // For built-in templates - use default cover
    if (!template.isUserCreated) {
      return DEFAULT_COVER
    }
    return undefined
  }

  const handleImageError = (templateId: string) => {
    setFailedImages(prev => new Set(prev).add(templateId))
  }

  const handleDelete = (e: React.MouseEvent, templateId: string) => {
    e.stopPropagation()
    if (confirm(t('templates.confirmDelete'))) {
      removeTemplate(templateId)
    }
  }

  const handleAddTemplate = () => {
    const name = prompt('Template name:')
    if (!name?.trim()) return

    addTemplate({
      name: name.trim(),
      description: `User template: ${name.trim()}`,
      compositionId: 'SplitTalkingHead',
      defaultProps: {},
    })
    // Save current editor settings into the new template
    saveCurrentSettings()
  }

  return (
    <div className="templates-panel">
      {/* Каноны сервера: единственный источник правды о том, что рендерится */}
      <div className="template-section">
        <div className="template-section-title">{t('templates.canons')}</div>
        {serverLoading ? (
          <div className="template-empty">{t('common.loading')}</div>
        ) : serverError ? (
          <div className="template-empty template-error">{serverError}</div>
        ) : serverTemplates.length === 0 ? (
          <div className="template-empty">{t('templates.noneOnServer')}</div>
        ) : (
          /*
           * A CANON IS CHOSEN WITH THE EYES, NOT BY READING.
           *
           * The template used to be shown as text: the external storage with
           * posters died ("Application not found" across the whole Railway
           * tile), every poster request failed, and `.template-card-cover`
           * had no styles at all — a canon card was a column of description
           * with no picture. Now the preview is a 5-second render of the
           * composition itself (public/canon-previews), and it takes the
           * card. The full description stays in `title`: it is needed once
           * the person has chosen and wants to know the rules, not while
           * browsing the showcase.
           */
          <div className="canon-grid">
            {serverTemplates.map(tpl => {
              // Relative address — served by the same server that answered /templates.
              const preview =
                tpl.sample && tpl.sample.startsWith('/')
                  ? `${RENDER_URL}${tpl.sample}`
                  : tpl.sample
              return (
                <div
                  key={tpl.id}
                  className={`template-card canon-card ${selectedTemplateId === tpl.id ? 'selected' : ''}`}
                  onClick={() => applyServerTemplate(tpl)}
                  title={tpl.about}
                >
                  <div className="canon-preview">
                    {preview ? (
                      <CanonPreview src={preview} />
                    ) : (
                      <div className="canon-preview-fallback">
                        <LayoutTemplate size={20} />
                      </div>
                    )}
                  </div>
                  <div className="canon-body">
                    <span className="canon-title" style={{ color: tpl.accent }}>
                      {tpl.title}
                    </span>
                    <span className="template-card-meta">
                      {tpl.width}×{tpl.height} · {tpl.fps} fps
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
        {/*
          A CANON THE EDITOR CANNOT BUILD IS CALLED A SERVER ONE.
          The editor builds exactly one composition — the split reel. Noir,
          engraving, Lila and promo are rendered by the server and will not
          land on the timeline: the click highlighted the card, and here is
          why the preview did not fill up.
        */}
        {selectedCanon && selectedCanon.id !== 'SplitTalkingHead' && (
          <div className="canon-note">
            {t('templates.canonServerOnly', { title: selectedCanon.title })}
          </div>
        )}
      </div>

      {/* Grid of template cards */}
      <div className="template-grid">
        {templates.map(template => {
          const isSelected = template.id === selectedTemplateId

          return (
            <div
              key={template.id}
              className={`template-card ${isSelected ? 'selected' : ''}`}
              onClick={() => selectTemplate(template.id)}
              title={template.description}
            >
              <div className="template-card-thumbnail">
                {getThumbnail(template) && !failedImages.has(template.id) ? (
                  <img
                    src={getThumbnail(template)}
                    alt={template.name}
                    onError={() => handleImageError(template.id)}
                  />
                ) : (
                  <LayoutTemplate size={24} />
                )}
                {isSelected && (
                  <div className="template-card-check">
                    <Check size={14} />
                  </div>
                )}
                {/* Overlay with name */}
                <div className="template-card-overlay">
                  <span className="template-card-name">{template.name}</span>
                </div>
              </div>
              {template.isUserCreated && (
                <button
                  className="template-card-delete"
                  onClick={e => handleDelete(e, template.id)}
                  title={t('templates.delete')}
                >
                  <Trash2 size={10} />
                </button>
              )}
            </div>
          )
        })}

        {/* Add new template card */}
        <div
          className="template-card template-card-add"
          onClick={handleAddTemplate}
          title="Save current settings as template"
        >
          <div className="template-card-thumbnail">
            <Plus size={24} />
            <div className="template-card-overlay">
              <span className="template-card-name">Save Template</span>
            </div>
          </div>
        </div>
      </div>

      {/* Export/Import settings */}
      <div className="templates-transfer">
        <button
          className="templates-transfer-btn"
          onClick={handleExportSettings}
          title="Export all settings"
        >
          <Download size={13} />
          <span>Export</span>
        </button>
        <button
          className="templates-transfer-btn"
          onClick={() => fileInputRef.current?.click()}
          title="Import settings"
        >
          <Upload size={13} />
          <span>Import</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          onChange={handleImportSettings}
          style={{ display: 'none' }}
        />
      </div>
    </div>
  )
}
