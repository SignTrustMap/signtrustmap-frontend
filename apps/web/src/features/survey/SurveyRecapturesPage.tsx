import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Camera,
  MapPin,
  UploadSimple,
  X,
  CircleNotch,
  CheckCircle,
  ArrowLeft,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { reviewsService, type SurveyorRecaptureItem } from '@/api/services/reviews.service'
import { resolveImageUrl } from '@/features/product/utils/signUrlHelpers'
import { PageHeader } from '@/components/common/PageHeader'
import { DataFilterBar } from '@/components/common/DataFilterBar'
import { CustomSelect } from '@/components/common/CustomSelect'
import { Modal } from '@/components/common/Modal'
import { Pagination } from '@/components/common/Pagination'
import { usePersistedPageSize } from '@shared/ui'
import { extractImageFileMetadata } from './utils/imageExif'

const REASON_TEXT_MAP: Record<string, string> = {
  MISSING_TYPE_RECAPTURE_REQUESTED: 'text-[#007b8b] dark:text-[#00c4de]',
  BLURRY: 'text-red-700 dark:text-red-400',
  POOR_LIGHTING: 'text-amber-700 dark:text-amber-400',
  WRONG_ANGLE: 'text-amber-700 dark:text-amber-400',
  OCCLUDED: 'text-purple-700 dark:text-purple-400',
  MISSING_CONTEXT: 'text-blue-700 dark:text-blue-400',
  OTHER: 'text-gray-600 dark:text-gray-400',
}

const RECAPTURE_PAGE_SIZE_OPTIONS = [9, 18, 45] as const

export default function SurveyRecapturesPage() {
  const { t } = useTranslation('common')
  const { isDark } = useTheme()
  const toast = useToast()
  const navigate = useNavigate()

  const [items, setItems] = useState<SurveyorRecaptureItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [rawPageSize, setPageSize] = usePersistedPageSize('web:survey-recaptures')
  const pageSize = (RECAPTURE_PAGE_SIZE_OPTIONS as readonly number[]).includes(rawPageSize)
    ? rawPageSize
    : 9
  const [total, setTotal] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all')
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'sign_asc'>('date_desc')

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

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = items.filter((item) => {
      if (q) {
        const coord = `${item.latitude.toFixed(5)}, ${item.longitude.toFixed(5)}`
        const match =
          (item.sign_code || '').toLowerCase().includes(q) ||
          (item.name_vi || '').toLowerCase().includes(q) ||
          (item.name_en || '').toLowerCase().includes(q) ||
          (item.note || '').toLowerCase().includes(q) ||
          coord.includes(q)
        if (!match) return false
      }
      const isCompleted = Boolean(item.completed_at)
      if (statusFilter === 'pending') return !isCompleted
      if (statusFilter === 'completed') return isCompleted
      return true
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') {
        return new Date(a.requested_at).getTime() - new Date(b.requested_at).getTime()
      }
      if (sortBy === 'sign_asc') {
        return (a.sign_code || '').localeCompare(b.sign_code || '')
      }
      return new Date(b.requested_at).getTime() - new Date(a.requested_at).getTime()
    })
  }, [items, searchQuery, statusFilter, sortBy])

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 text-left transition-colors">
      <PageHeader
        bordered
        title={
          <span className="inline-flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => navigate('/workspace')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border tracking-normal transition-colors cursor-pointer ${
                isDark
                  ? 'bg-white/5 border-white/10 text-gray-200 hover:bg-white/10'
                  : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50 shadow-xs'
              }`}
            >
              <ArrowLeft size={15} weight="bold" />
              <span>{t('reviewer.bounty.btn_back')}</span>
            </button>
            <span>{t('survey.recaptures.page_title')}</span>
          </span>
        }
      />

      <DataFilterBar
        searchQuery={searchQuery}
        onSearchChange={(q) => setSearchQuery(q)}
        searchPlaceholder={t('survey.recaptures.search_placeholder')}
        sortOptions={[
          { id: 'date_desc', label: t('survey.sort_date_desc') },
          { id: 'date_asc', label: t('survey.sort_date_asc') },
          { id: 'sign_asc', label: t('survey.recaptures.sort_sign_asc') },
        ]}
        selectedSort={sortBy}
        onSelectSort={(val) => setSortBy(val as 'date_desc' | 'date_asc' | 'sign_asc')}
      >
        <CustomSelect
          value={statusFilter}
          onChange={(val) => setStatusFilter(val as 'all' | 'pending' | 'completed')}
          size="sm"
          options={[
            { value: 'all', label: t('survey.filter_all_statuses') },
            { value: 'pending', label: t('survey.recaptures.status_pending') },
            { value: 'completed', label: t('survey.recaptures.status_completed') },
          ]}
          className="w-full sm:w-48"
        />
      </DataFilterBar>

      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
              <tr>
                <th className="py-3 px-4 font-semibold">{t('survey.recaptures.col_sign')}</th>
                <th className="py-3 px-4 font-semibold">{t('survey.recaptures.col_location')}</th>
                <th className="py-3 px-4 font-semibold">{t('survey.recaptures.col_reason')}</th>
                <th className="py-3 px-4 font-semibold">{t('survey.recaptures.col_status')}</th>
                <th className="py-3 px-4 font-semibold">{t('survey.recaptures.col_requested_at')}</th>
                <th className="py-3 px-4 font-semibold text-center">{t('survey.recaptures.col_actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/5">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400 font-medium">
                    <div className="inline-flex items-center gap-2 text-neutral-500">
                      <CircleNotch size={18} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                      <span>{t('survey.recaptures.loading')}</span>
                    </div>
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 px-6 text-center">
                    <CheckCircle size={28} className="mx-auto mb-2 text-emerald-500" weight="bold" />
                    <p className="text-sm font-bold text-gray-900 dark:text-white">
                      {t('survey.recaptures.empty_title')}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const rawImg = item.sign_crop_url || item.best_frame_url
                  const imageUrl = rawImg ? resolveImageUrl(rawImg, item.sign_code || undefined) : ''
                  const reasonTextClass = REASON_TEXT_MAP[item.reason] || REASON_TEXT_MAP.OTHER
                  const isCompleted = Boolean(item.completed_at)
                  const signName = item.name_vi || item.name_en || t('survey.recaptures.sign_fallback')

                  return (
                    <tr
                      key={item.request_id}
                      onClick={() => handleOpenUpload(item)}
                      className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                            {imageUrl ? (
                              <img src={imageUrl} alt={signName} className="w-full h-full object-cover" />
                            ) : (
                              <Camera size={16} className="text-gray-400" />
                            )}
                          </div>
                          <div className="min-w-0 max-w-[240px]">
                            <span className="font-mono font-bold text-[#007b8b] dark:text-[#00c4de] text-[11px] block">
                              {item.sign_code || t('survey.recaptures.unknown_sign')}
                            </span>
                            <span className="font-semibold text-gray-900 dark:text-white truncate block" title={signName}>
                              {signName}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-gray-600 dark:text-gray-300 whitespace-nowrap">
                        {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`font-medium ${reasonTextClass}`}>
                          {getReasonLabel(item.reason)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            isCompleted
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {isCompleted
                            ? t('survey.recaptures.status_completed')
                            : t('survey.recaptures.status_pending')}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-gray-500 dark:text-gray-400 font-mono">
                        {new Date(item.requested_at).toLocaleDateString('vi-VN')}
                      </td>

                      <td
                        className="py-3.5 px-4 text-center whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={isCompleted}
                          onClick={() => handleOpenUpload(item)}
                          className="px-3 py-1 rounded-lg text-xs font-semibold bg-gray-100 hover:bg-[#007b8b] hover:text-white dark:bg-white/10 dark:hover:bg-[#00c4de] dark:hover:text-black transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isCompleted
                            ? t('survey.recaptures.btn_submitted')
                            : t('survey.recaptures.btn_upload_new')}
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {!isLoading && total > 0 && (
          <div className="px-6 py-4 border-t border-gray-100 dark:border-white/5">
            <Pagination
              currentPage={page}
              totalItems={total}
              pageSize={pageSize}
              pageSizeOptions={[...RECAPTURE_PAGE_SIZE_OPTIONS]}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size)
                setPage(1)
              }}
            />
          </div>
        )}
      </div>

      {/* Recapture Detail & Upload Modal */}
      <Modal
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        maxWidth="max-w-lg"
      >
        {selectedItem && (() => {
          const rawImg = selectedItem.sign_crop_url || selectedItem.best_frame_url
          const currentImgUrl = rawImg ? resolveImageUrl(rawImg, selectedItem.sign_code || undefined) : ''
          const isCompleted = Boolean(selectedItem.completed_at)
          const reasonTextClass = REASON_TEXT_MAP[selectedItem.reason] || REASON_TEXT_MAP.OTHER

          return (
            <div
              className={`w-full rounded-2xl border shadow-2xl text-left max-h-[88vh] overflow-hidden flex flex-col ${
                isDark ? 'bg-[#071317] border-white/15 text-white' : 'bg-white border-[#E8E4E3] text-gray-900'
              }`}
            >
              <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex items-start justify-between gap-3 shrink-0">
                <div>
                  <h2 className="text-base font-extrabold">{t('survey.recaptures.modal_title')}</h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    {selectedItem.sign_code ? `${selectedItem.sign_code} • ` : ''}
                    {selectedItem.name_vi || selectedItem.name_en || t('survey.recaptures.sign_fallback')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4 overflow-y-auto flex-1">
                {currentImgUrl && (
                  <div className="rounded-xl overflow-hidden border border-gray-200 dark:border-white/10 bg-black/10 max-h-48">
                    <img
                      src={currentImgUrl}
                      alt={selectedItem.sign_code || 'Recapture'}
                      className="w-full h-44 object-contain mx-auto"
                    />
                  </div>
                )}

                <div
                  className={`rounded-xl p-3.5 border text-xs space-y-1.5 ${
                    isDark ? 'bg-white/[0.03] border-white/10' : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className={`font-bold ${reasonTextClass}`}>
                    {getReasonLabel(selectedItem.reason)}
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-gray-600 dark:text-gray-300">
                    <MapPin size={13} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />
                    <span>
                      {selectedItem.latitude.toFixed(5)}, {selectedItem.longitude.toFixed(5)}
                    </span>
                  </div>
                  {selectedItem.note && (
                    <p className="text-gray-600 dark:text-gray-400 pt-1">{selectedItem.note}</p>
                  )}
                </div>

                {!isCompleted && (
                  <>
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
                            className="max-h-48 rounded-lg object-contain border border-white/15"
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

                    <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-200 dark:border-white/10">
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
                  </>
                )}
              </form>
            </div>
          )
        })()}
      </Modal>
    </div>
  )
}
