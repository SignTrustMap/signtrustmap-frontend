import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Camera,
  MapPin,
  UploadSimple,
  X,
  CircleNotch,
  Plus,
  CheckCircle,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { reviewsService, type SurveyorRecaptureItem } from '@/api/services/reviews.service'
import { PageHeader } from '@/components/common/PageHeader'
import { Modal } from '@/components/common/Modal'
import { Pagination } from '@/components/common/Pagination'
import { usePersistedPageSize, STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import { extractImageFileMetadata } from './utils/imageExif'

const REASON_STYLE_MAP: Record<string, string> = {
  MISSING_TYPE_RECAPTURE_REQUESTED: 'bg-[#007b8b]/15 text-[#007b8b] dark:bg-[#00c4de]/15 dark:text-[#00c4de]',
  BLURRY: 'bg-red-500/15 text-red-600 dark:text-red-400',
  POOR_LIGHTING: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  WRONG_ANGLE: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  OCCLUDED: 'bg-purple-500/15 text-purple-600 dark:text-purple-400',
  MISSING_CONTEXT: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
  OTHER: 'bg-gray-500/15 text-gray-600 dark:text-gray-400',
}

export default function SurveyRecapturesPage() {
  const { t } = useTranslation('common')
  const { isDark } = useTheme()
  const toast = useToast()

  const [items, setItems] = useState<SurveyorRecaptureItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [rawPageSize, setPageSize] = usePersistedPageSize('web:survey-recaptures')
  const pageSize = STANDARD_PAGE_SIZE_OPTIONS.includes(rawPageSize as any) ? rawPageSize : 10
  const [total, setTotal] = useState(0)

  // Recapture upload modal
  const [selectedItem, setSelectedItem] = useState<SurveyorRecaptureItem | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [lat, setLat] = useState<number>(0)
  const [lng, setLng] = useState<number>(0)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const loadRecaptures = useCallback(async (targetPage: number, targetSize: number) => {
    setIsLoading(true)
    try {
      const res = await reviewsService.getMyRecaptures({ page: targetPage, pageSize: targetSize })
      setItems(res?.items || [])
      setTotal(res?.total || 0)
    } catch (err) {
      console.warn('[SurveyRecapturesPage] Failed to load recaptures:', err)
      setItems([])
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadRecaptures(page, pageSize)
  }, [loadRecaptures, page, pageSize])

  const handleOpenUpload = (item: SurveyorRecaptureItem) => {
    setSelectedItem(item)
    setFile(null)
    setPreview(null)
    setLat(item.latitude)
    setLng(item.longitude)
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0]
    if (!picked) return
    setFile(picked)
    const reader = new FileReader()
    reader.onload = () => setPreview(reader.result as string)
    reader.readAsDataURL(picked)

    try {
      const meta = await extractImageFileMetadata(picked)
      if (meta.latitude && meta.longitude) {
        setLat(meta.latitude)
        setLng(meta.longitude)
      }
    } catch {
      // keep item coordinates
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedItem || !file) return

    setIsSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('latitude', String(lat))
      formData.append('longitude', String(lng))
      formData.append('signCrop', file)
      formData.append('bestFrame', file)

      await reviewsService.submitCandidateRecapture(selectedItem.candidate_id, formData)
      toast.success(t('survey.recaptures.toast_success'))
      setSelectedItem(null)
      await loadRecaptures(page, pageSize)
    } catch (err: any) {
      toast.error(err?.message || t('survey.recaptures.toast_error'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const getReasonLabel = (reason: string) => {
    const key = `survey.recaptures.reasons.${reason}`
    const translated = t(key)
    return translated === key ? t('survey.recaptures.reasons.OTHER') : translated
  }

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 text-left transition-colors">
      <PageHeader
        title={t('survey.recaptures.page_title')}
        actions={
          <div className="flex items-center gap-3 shrink-0">
            <div
              className={`px-3.5 py-2 rounded-2xl border text-center min-w-28 ${
                isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-[#E8E4E3] shadow-xs'
              }`}
            >
              <span className="text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 tracking-wider block">
                {t('survey.recaptures.total_label')}
              </span>
              <span className="text-base font-extrabold font-mono text-[#007b8b] dark:text-[#00c4de]">
                {total}
              </span>
            </div>

            <Link
              to="/survey?mode=photo_gps"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] dark:bg-[#00c4de] dark:hover:bg-[#38dbf1] text-white dark:text-black shadow-sm transition-colors"
            >
              <Plus size={15} weight="bold" />
              <span>{t('survey.btn_add_photo')}</span>
            </Link>
          </div>
        }
      />

      {isLoading ? (
        <div
          className={`p-12 rounded-2xl border flex flex-col items-center justify-center gap-3 ${
            isDark ? 'bg-[#071317] border-white/10 text-gray-300' : 'bg-white border-[#E8E4E3] text-gray-600'
          }`}
        >
          <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
          <span className="text-sm font-semibold">{t('survey.recaptures.loading')}</span>
        </div>
      ) : items.length === 0 ? (
        <div
          className={`p-12 rounded-2xl border text-center ${
            isDark ? 'bg-[#071317] border-white/10 text-gray-400' : 'bg-white border-[#E8E4E3] text-gray-600'
          }`}
        >
          <CheckCircle size={32} className="mx-auto mb-3 text-emerald-500" weight="bold" />
          <p className="text-base font-bold text-gray-900 dark:text-white">
            {t('survey.recaptures.empty_title')}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item) => {
              const imageUrl = item.sign_crop_url || item.best_frame_url
              const reasonStyle = REASON_STYLE_MAP[item.reason] || REASON_STYLE_MAP.OTHER
              const isCompleted = Boolean(item.completed_at)
              return (
                <div
                  key={item.request_id}
                  className={`p-5 rounded-2xl border flex flex-col justify-between transition-all ${
                    isDark
                      ? 'bg-[#071317] border-white/10 hover:border-white/20'
                      : 'bg-white border-[#E8E4E3] hover:shadow-md'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <span className="font-mono font-extrabold text-xs px-2.5 py-1 rounded-md bg-[#007b8b]/15 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de]">
                        {item.sign_code || t('survey.recaptures.unknown_sign')}
                      </span>
                      <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${reasonStyle}`}>
                        {getReasonLabel(item.reason)}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-gray-900 dark:text-white mb-1.5">
                      {item.name_vi || item.name_en || t('survey.recaptures.sign_fallback')}
                    </h3>

                    <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1.5 mb-3 font-mono">
                      <MapPin size={14} className="shrink-0 text-[#007b8b] dark:text-[#00c4de]" />
                      <span>
                        {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
                      </span>
                    </p>

                    {imageUrl && (
                      <div className="rounded-xl overflow-hidden aspect-video mb-3 bg-black/20 border border-white/10">
                        <img
                          src={imageUrl}
                          alt={item.sign_code || 'Recapture'}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    {item.note && (
                      <p className="text-xs text-gray-600 dark:text-gray-400 mb-3 line-clamp-2">
                        {item.note}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-gray-200 dark:border-white/10">
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {new Date(item.requested_at).toLocaleDateString('vi-VN')}
                    </span>

                    <button
                      type="button"
                      disabled={isCompleted}
                      onClick={() => handleOpenUpload(item)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                        isCompleted
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : isDark
                            ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black'
                            : 'bg-[#007b8b] hover:bg-[#00606d] text-white'
                      }`}
                    >
                      <Camera size={14} weight="bold" />
                      <span>
                        {isCompleted
                          ? t('survey.recaptures.btn_submitted')
                          : t('survey.recaptures.btn_upload_new')}
                      </span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          {total > 0 && (
            <Pagination
              currentPage={page}
              totalItems={total}
              pageSize={pageSize}
              pageSizeOptions={STANDARD_PAGE_SIZE_OPTIONS}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size)
                setPage(1)
              }}
            />
          )}
        </>
      )}

      <Modal
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        maxWidth="max-w-lg"
      >
        {selectedItem && (
          <div
            className={`w-full rounded-2xl border p-6 shadow-2xl text-left ${
              isDark ? 'bg-[#071317] border-white/15 text-white' : 'bg-white border-[#E8E4E3] text-gray-900'
            }`}
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-gray-200 dark:border-white/10">
              <div>
                <h2 className="text-lg font-bold">{t('survey.recaptures.modal_title')}</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {selectedItem.name_vi || selectedItem.sign_code || t('survey.recaptures.sign_fallback')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div
                className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-colors relative ${
                  isDark
                    ? 'border-white/20 hover:border-[#00c4de]/60 bg-white/5'
                    : 'border-gray-300 hover:border-[#007b8b]/60 bg-gray-50'
                }`}
              >
                <input
                  type="file"
                  accept="image/*"
                  required
                  onChange={handleFileChange}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
                {preview ? (
                  <div className="flex flex-col items-center gap-2">
                    <img
                      src={preview}
                      alt="Recapture preview"
                      className="max-h-52 rounded-lg object-contain border border-white/15"
                    />
                    <span className="text-xs text-emerald-500 font-bold">{file?.name}</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-4 text-gray-400">
                    <UploadSimple size={28} className="mb-2 text-[#007b8b] dark:text-[#00c4de]" />
                    <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
                      {t('survey.recaptures.upload_cta')}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-gray-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 cursor-pointer"
                >
                  {t('survey.recaptures.btn_cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !file}
                  className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isDark
                      ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black disabled:opacity-40'
                      : 'bg-[#007b8b] hover:bg-[#00606d] text-white disabled:opacity-40'
                  }`}
                >
                  {isSubmitting ? t('survey.recaptures.btn_submitting') : t('survey.recaptures.btn_submit')}
                </button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  )
}
