import { useState, useEffect, useRef, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeft,
  Trash,
  Check,
  CircleNotch,
  MagnifyingGlass,
  WarningCircle,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { submissionsService } from '@/api/services/submissions.service'
import { catalogService, type BackendCatalogSignType } from '@/api/services/catalog.service'
import { PageHeader } from '@/components/common/PageHeader'
import { isReturnedSubmissionExpired, isReturnedSubmissionSubmitted } from './utils/returnedSubmissionStatus'

interface BoundingBox {
  id: string
  xmin: number
  ymin: number
  xmax: number
  ymax: number
  signTypeId?: number
  signCode?: string
  signName?: string
}

const MAX_BOXES = 7

const FILTER_TABS = [
  { id: 'ALL', key: 'survey.returned.filter_all' },
  { id: 'P', key: 'survey.returned.filter_p' },
  { id: 'W', key: 'survey.returned.filter_w' },
  { id: 'R', key: 'survey.returned.filter_r' },
  { id: 'I', key: 'survey.returned.filter_i' },
  { id: 'T', key: 'survey.returned.filter_t' },
] as const

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[.\-_]/g, '')
    .trim()
}

function getBoxColor(signCode?: string): string {
  const ch = (signCode || '').trim().charAt(0).toUpperCase()
  switch (ch) {
    case 'P':
      return '#EF4444'
    case 'W':
      return '#F59E0B'
    case 'R':
      return '#3B82F6'
    case 'I':
      return '#10B981'
    case 'T':
      return '#F97316'
    default:
      return '#00c4de'
  }
}

export default function SurveyReturnedDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation('common')
  const { isDark } = useTheme()
  const toast = useToast()

  const [isLoading, setIsLoading] = useState(true)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [mediaFileId, setMediaFileId] = useState<string | null>(null)
  const [submissionMeta, setSubmissionMeta] = useState<any>(null)
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null)

  const [signs, setSigns] = useState<BackendCatalogSignType[]>([])
  const [categoryTab, setCategoryTab] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState('')

  const [boxes, setBoxes] = useState<BoundingBox[]>([])
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Drawing state
  const containerRef = useRef<HTMLDivElement>(null)
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null)
  const [drawCurrent, setDrawCurrent] = useState<{ x: number; y: number } | null>(null)

  useEffect(() => {
    if (!id) return
    let active = true
    setIsLoading(true)

    Promise.all([
      submissionsService.getSubmissionStatus(id),
      catalogService.getAllSignTypes({ isActive: true }),
    ])
      .then(([statusRes, catalogRes]) => {
        if (!active) return
        setSubmissionMeta(statusRes?.submission || null)
        const mediaFiles = statusRes?.mediaFiles || []
        const firstImage =
          mediaFiles.find((m) => m.media_type === 'IMAGE') || mediaFiles[0]
        if (firstImage) {
          setMediaFileId(firstImage.id || null)
          setImageUrl(firstImage.file_url || null)
        }
        setSigns(catalogRes?.items || [])
      })
      .catch((err) => {
        console.warn('[SurveyReturnedDetailPage] Load failed:', err)
        toast.error(t('survey.returned.load_error'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const filteredSigns = useMemo(() => {
    const q = normalizeSearch(searchQuery)
    return signs.filter((sign) => {
      const code = sign.signCode || ''
      const matchesCat = categoryTab === 'ALL' || code.toUpperCase().startsWith(categoryTab)
      if (!matchesCat) return false
      if (!q) return true
      return (
        normalizeSearch(code).includes(q) ||
        normalizeSearch(sign.nameVi || '').includes(q) ||
        normalizeSearch(sign.nameEn || '').includes(q)
      )
    })
  }, [signs, categoryTab, searchQuery])

  const selectedBox = useMemo(
    () => boxes.find((b) => b.id === selectedBoxId) || null,
    [boxes, selectedBoxId]
  )

  const isLocked = useMemo(() => {
    if (!submissionMeta) return false
    return isReturnedSubmissionSubmitted(submissionMeta) || isReturnedSubmissionExpired(submissionMeta)
  }, [submissionMeta])

  const getRelativePoint = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return null
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    return { x, y }
  }

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isLocked || boxes.length >= MAX_BOXES) return
    const pt = getRelativePoint(e)
    if (!pt) return
    setDrawStart(pt)
    setDrawCurrent(pt)
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!drawStart) return
    const pt = getRelativePoint(e)
    if (pt) setDrawCurrent(pt)
  }

  const handleMouseUp = () => {
    if (!drawStart || !drawCurrent) return
    const xmin = Math.min(drawStart.x, drawCurrent.x)
    const ymin = Math.min(drawStart.y, drawCurrent.y)
    const xmax = Math.max(drawStart.x, drawCurrent.x)
    const ymax = Math.max(drawStart.y, drawCurrent.y)

    setDrawStart(null)
    setDrawCurrent(null)

    if (xmax - xmin < 0.02 || ymax - ymin < 0.02) return

    const newBox: BoundingBox = {
      id: `box-${Date.now()}`,
      xmin,
      ymin,
      xmax,
      ymax,
    }
    setBoxes((prev) => [...prev, newBox])
    setSelectedBoxId(newBox.id)
  }

  const handleAssignSign = (sign: BackendCatalogSignType) => {
    if (!selectedBoxId) return
    setBoxes((prev) =>
      prev.map((box) =>
        box.id === selectedBoxId
          ? {
              ...box,
              signTypeId: sign.id,
              signCode: sign.signCode,
              signName: sign.nameVi || sign.nameEn,
            }
          : box
      )
    )
  }

  const handleDeleteBox = (boxId: string) => {
    setBoxes((prev) => prev.filter((b) => b.id !== boxId))
    if (selectedBoxId === boxId) {
      setSelectedBoxId(null)
    }
  }

  const handleSubmitAnnotations = async () => {
    if (!id || !mediaFileId) return
    if (boxes.length === 0) {
      toast.warning(t('survey.returned.draw_box_required'))
      return
    }
    if (boxes.some((b) => !b.signTypeId)) {
      toast.warning(t('survey.returned.select_sign_required'))
      return
    }

    setIsSubmitting(true)
    try {
      for (const box of boxes) {
        await submissionsService.submitManualAnnotation(id, {
          mediaFileId,
          signTypeId: box.signTypeId,
          boundingBox: {
            xmin: box.xmin,
            ymin: box.ymin,
            xmax: box.xmax,
            ymax: box.ymax,
            imgWidth: naturalSize?.w,
            imgHeight: naturalSize?.h,
          },
          notes: notes.trim() || undefined,
        })
      }
      toast.success(t('survey.returned.submit_success'))
      navigate('/survey/returned')
    } catch (err: any) {
      toast.error(err?.message || t('survey.returned.submit_error'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmNoSign = async () => {
    if (!id || !mediaFileId) return
    setIsSubmitting(true)
    try {
      await submissionsService.submitManualAnnotation(id, {
        mediaFileId,
        boundingBox: {
          xmin: 0,
          ymin: 0,
          xmax: 0,
          ymax: 0,
          imgWidth: naturalSize?.w,
          imgHeight: naturalSize?.h,
        },
        notes: notes.trim() || t('survey.returned.no_sign_default_note'),
      })
      toast.success(t('survey.returned.confirm_no_sign_success'))
      navigate('/survey/returned')
    } catch (err: any) {
      toast.error(err?.message || t('survey.returned.submit_error'))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center py-24">
        <CircleNotch size={32} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
      </div>
    )
  }

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 text-left">
      <PageHeader
        title={
          <span className="inline-flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => navigate('/survey/returned')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border tracking-normal transition-colors cursor-pointer ${
                isDark
                  ? 'bg-white/5 border-white/10 text-gray-200 hover:bg-white/10'
                  : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50 shadow-xs'
              }`}
            >
              <ArrowLeft size={15} weight="bold" />
              <span>{t('survey.returned.btn_back')}</span>
            </button>
            <span>{t('survey.returned.detail_title')}</span>
          </span>
        }
      />

      {isLocked && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-xs font-semibold flex items-center gap-2">
          <WarningCircle size={18} weight="bold" />
          <span>{t('survey.returned.locked_notice')}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Image Canvas */}
        <div className="lg:col-span-7 space-y-3">
          <div
            className={`p-3 rounded-2xl border ${
              isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-[#E8E4E3]'
            }`}
          >
            <div className="flex items-center justify-between text-xs mb-2.5 px-1">
              <span className="font-bold text-gray-700 dark:text-gray-300">
                {t('survey.returned.canvas_hint')}
              </span>
              <span className="font-mono font-bold text-[#007b8b] dark:text-[#00c4de]">
                {boxes.length} / {MAX_BOXES}
              </span>
            </div>

            {imageUrl ? (
              <div
                ref={containerRef}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={() => {
                  setDrawStart(null)
                  setDrawCurrent(null)
                }}
                className="relative w-full select-none overflow-hidden rounded-xl bg-black cursor-crosshair"
              >
                <img
                  src={imageUrl}
                  alt="Returned submission"
                  draggable={false}
                  onLoad={(e) => {
                    setNaturalSize({
                      w: e.currentTarget.naturalWidth,
                      h: e.currentTarget.naturalHeight,
                    })
                  }}
                  className="w-full h-auto block pointer-events-none"
                />

                {boxes.map((box, idx) => {
                  const isSelected = box.id === selectedBoxId
                  const color = getBoxColor(box.signCode)
                  return (
                    <div
                      key={box.id}
                      onMouseDown={(e) => {
                        e.stopPropagation()
                        setSelectedBoxId(box.id)
                      }}
                      style={{
                        left: `${box.xmin * 100}%`,
                        top: `${box.ymin * 100}%`,
                        width: `${(box.xmax - box.xmin) * 100}%`,
                        height: `${(box.ymax - box.ymin) * 100}%`,
                        borderColor: color,
                        backgroundColor: isSelected ? `${color}30` : `${color}15`,
                      }}
                      className="absolute border-2 cursor-pointer transition-colors"
                    >
                      <span
                        style={{ backgroundColor: color }}
                        className="absolute -top-5 left-0 px-1.5 py-0.5 rounded text-[10px] font-bold text-white whitespace-nowrap shadow"
                      >
                        {box.signCode || `#${idx + 1}`}
                      </span>
                    </div>
                  )
                })}

                {drawStart && drawCurrent && (
                  <div
                    style={{
                      left: `${Math.min(drawStart.x, drawCurrent.x) * 100}%`,
                      top: `${Math.min(drawStart.y, drawCurrent.y) * 100}%`,
                      width: `${Math.abs(drawCurrent.x - drawStart.x) * 100}%`,
                      height: `${Math.abs(drawCurrent.y - drawStart.y) * 100}%`,
                    }}
                    className="absolute border-2 border-dashed border-[#00c4de] bg-[#00c4de]/20 pointer-events-none"
                  />
                )}
              </div>
            ) : (
              <div className="py-16 text-center text-xs text-gray-500">
                {t('survey.returned.no_image')}
              </div>
            )}
          </div>

          {boxes.length > 0 && (
            <div
              className={`p-4 rounded-2xl border space-y-2 ${
                isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-[#E8E4E3]'
              }`}
            >
              <span className="text-xs font-bold text-gray-700 dark:text-gray-300 block">
                {t('survey.returned.boxes_list_title')}
              </span>
              <div className="flex flex-wrap gap-2">
                {boxes.map((box, idx) => (
                  <div
                    key={box.id}
                    onClick={() => setSelectedBoxId(box.id)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      box.id === selectedBoxId
                        ? 'border-[#007b8b] bg-[#007b8b]/10 text-[#007b8b] dark:border-[#00c4de] dark:bg-[#00c4de]/10 dark:text-[#00c4de]'
                        : isDark
                          ? 'border-white/10 text-gray-300'
                          : 'border-gray-200 text-gray-700'
                    }`}
                  >
                    <span>
                      #{idx + 1} • {box.signCode || t('survey.returned.unassigned_box')}
                    </span>
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDeleteBox(box.id)
                        }}
                        className="text-red-500 hover:text-red-600 cursor-pointer"
                      >
                        <Trash size={13} weight="bold" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Sign Picker & Submit Form */}
        <div
          className={`lg:col-span-5 p-5 rounded-2xl border space-y-4 ${
            isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-[#E8E4E3]'
          }`}
        >
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-1">
              {selectedBox
                ? t('survey.returned.pick_sign_for_box', { code: selectedBox.signCode || '—' })
                : t('survey.returned.pick_sign_prompt')}
            </h3>

            <div className="flex flex-wrap gap-1.5 mt-2">
              {FILTER_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryTab(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    categoryTab === tab.id
                      ? 'bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black'
                      : isDark
                        ? 'bg-white/5 text-gray-300 hover:bg-white/10'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {t(tab.key)}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <MagnifyingGlass
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('survey.returned.search_sign_placeholder')}
              className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs focus:outline-none ${
                isDark
                  ? 'bg-black/40 border-white/10 text-white placeholder:text-gray-500'
                  : 'bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400'
              }`}
            />
          </div>

          <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
            {filteredSigns.slice(0, 60).map((sign) => {
              const isAssigned = selectedBox?.signTypeId === sign.id
              return (
                <button
                  key={sign.id}
                  type="button"
                  disabled={!selectedBox || isLocked}
                  onClick={() => handleAssignSign(sign)}
                  className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    isAssigned
                      ? 'border-[#007b8b] bg-[#007b8b]/10 dark:border-[#00c4de] dark:bg-[#00c4de]/10'
                      : isDark
                        ? 'border-white/10 hover:bg-white/5'
                        : 'border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="font-mono font-extrabold text-xs text-[#007b8b] dark:text-[#00c4de]">
                      {sign.signCode}
                    </span>
                    <p className="text-xs font-semibold text-gray-900 dark:text-white truncate">
                      {sign.nameVi || sign.nameEn}
                    </p>
                  </div>
                  {isAssigned && <Check size={16} weight="bold" className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />}
                </button>
              )
            })}
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              {t('survey.returned.notes_label')}
            </label>
            <textarea
              rows={2}
              maxLength={500}
              disabled={isLocked}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('survey.returned.notes_placeholder')}
              className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                isDark
                  ? 'bg-black/40 border-white/10 text-white placeholder:text-gray-500'
                  : 'bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400'
              }`}
            />
          </div>

          {!isLocked && (
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-gray-200 dark:border-white/10">
              <button
                type="button"
                disabled={isSubmitting || !mediaFileId}
                onClick={handleConfirmNoSign}
                className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer disabled:opacity-40 ${
                  isDark
                    ? 'border-white/15 text-gray-200 hover:bg-white/5'
                    : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                {t('survey.returned.btn_confirm_no_sign')}
              </button>
              <button
                type="button"
                disabled={isSubmitting || boxes.length === 0 || !mediaFileId}
                onClick={handleSubmitAnnotations}
                className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 ${
                  isDark
                    ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black'
                    : 'bg-[#007b8b] hover:bg-[#00606d] text-white'
                }`}
              >
                {isSubmitting ? t('survey.returned.btn_submitting') : t('survey.returned.btn_submit_annotation')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
