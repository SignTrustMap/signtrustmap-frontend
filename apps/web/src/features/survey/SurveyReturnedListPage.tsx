import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  CircleNotch,
  CheckCircle,
  PencilSimple,
  X,
  MapPin,
  Clock,
  ArrowLeft,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { submissionsService } from '@/api/services/submissions.service'
import { PageHeader } from '@/components/common/PageHeader'
import { DataFilterBar } from '@/components/common/DataFilterBar'
import { CustomSelect } from '@/components/common/CustomSelect'
import { Pagination } from '@/components/common/Pagination'
import { Modal } from '@/components/common/Modal'
import { usePersistedPageSize, STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import type { SurveySubmission } from '@shared/types'
import {
  isReturnedSubmissionAnnotatable,
  isReturnedSubmissionActionable,
  isReturnedSubmissionExpired,
  isReturnedSubmissionSubmitted,
} from './utils/returnedSubmissionStatus'

type ExtendedSubmission = SurveySubmission & {
  hasManualAnnotation?: boolean
  manualAnnotationStatus?: string | null
}

export default function SurveyReturnedListPage() {
  const { t } = useTranslation('common')
  const { isDark } = useTheme()
  const navigate = useNavigate()

  const [items, setItems] = useState<ExtendedSubmission[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [rawPageSize, setPageSize] = usePersistedPageSize('web:survey-returned')
  const pageSize = STANDARD_PAGE_SIZE_OPTIONS.includes(rawPageSize as any)
    ? rawPageSize
    : 10
  const [selectedItem, setSelectedItem] = useState<ExtendedSubmission | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'submitted' | 'expired'>('all')
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'name_asc'>('date_desc')

  useEffect(() => {
    let active = true
    setIsLoading(true)
    submissionsService
      .getMySubmissions({ page: 1, pageSize: 100 })
      .then((res) => {
        if (!active) return
        const raw = (res?.items || []) as ExtendedSubmission[]
        setItems(raw.filter((item) => isReturnedSubmissionAnnotatable(item)))
      })
      .catch((err) => {
        console.warn('[SurveyReturnedListPage] Failed to load submissions:', err)
        if (active) setItems([])
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = items.filter((item) => {
      if (q) {
        const coordText =
          item.latitude != null && item.longitude != null
            ? `${Number(item.latitude).toFixed(5)}, ${Number(item.longitude).toFixed(5)}`
            : ''
        const noteText = (item.note || t('survey.returned.item_default_title')).toLowerCase()
        const match =
          item.id.toLowerCase().includes(q) ||
          noteText.includes(q) ||
          coordText.includes(q)
        if (!match) return false
      }

      if (statusFilter === 'pending') return isReturnedSubmissionActionable(item)
      if (statusFilter === 'submitted') return isReturnedSubmissionSubmitted(item)
      if (statusFilter === 'expired') return isReturnedSubmissionExpired(item) && !isReturnedSubmissionSubmitted(item)
      return true
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      }
      if (sortBy === 'name_asc') {
        const aTitle = a.note || t('survey.returned.item_default_title')
        const bTitle = b.note || t('survey.returned.item_default_title')
        return aTitle.localeCompare(bTitle)
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
  }, [items, searchQuery, statusFilter, sortBy, t])

  const paginatedItems = useMemo(
    () => filteredItems.slice((page - 1) * pageSize, page * pageSize),
    [filteredItems, page, pageSize],
  )

  const getStatusMeta = (item: ExtendedSubmission) => {
    if (isReturnedSubmissionSubmitted(item)) {
      const status = (item.manualAnnotationStatus || '').toUpperCase()
      if (status === 'APPROVED') {
        return {
          label: t('survey.returned.status_approved'),
          textClass: 'text-emerald-700 dark:text-emerald-400',
        }
      }
      if (status === 'REJECTED') {
        return {
          label: t('survey.returned.status_rejected'),
          textClass: 'text-red-700 dark:text-red-400',
        }
      }
      if (status === 'CONFIRMED_NEGATIVE') {
        return {
          label: t('survey.returned.status_confirmed_negative'),
          textClass: 'text-gray-500 dark:text-gray-400',
        }
      }
      return {
        label: t('survey.returned.status_submitted'),
        textClass: 'text-[#007b8b] dark:text-[#00c4de]',
      }
    }

    if (isReturnedSubmissionExpired(item)) {
      return {
        label: t('survey.returned.status_expired'),
        textClass: 'text-gray-500 dark:text-gray-400',
      }
    }

    return {
      label: t('survey.returned.status_pending_action'),
      textClass: 'text-amber-700 dark:text-amber-400',
    }
  }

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
            <span>{t('survey.returned.page_title')}</span>
          </span>
        }
      />

      <DataFilterBar
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q)
          setPage(1)
        }}
        searchPlaceholder={t('survey.returned.search_placeholder')}
        sortOptions={[
          { id: 'date_desc', label: t('survey.sort_date_desc') },
          { id: 'date_asc', label: t('survey.sort_date_asc') },
          { id: 'name_asc', label: t('survey.returned.sort_note_asc') },
        ]}
        selectedSort={sortBy}
        onSelectSort={(val) => {
          setSortBy(val as 'date_desc' | 'date_asc' | 'name_asc')
          setPage(1)
        }}
      >
        <CustomSelect
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val as 'all' | 'pending' | 'submitted' | 'expired')
            setPage(1)
          }}
          size="sm"
          options={[
            { value: 'all', label: t('survey.filter_all_statuses') },
            { value: 'pending', label: t('survey.returned.status_pending_action') },
            { value: 'submitted', label: t('survey.returned.status_submitted') },
            { value: 'expired', label: t('survey.returned.status_expired') },
          ]}
          className="w-full sm:w-48"
        />
      </DataFilterBar>

      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
              <tr>
                <th className="py-3 px-4 font-semibold">{t('survey.returned.col_id')}</th>
                <th className="py-3 px-4 font-semibold">{t('survey.returned.col_note')}</th>
                <th className="py-3 px-4 font-semibold">{t('survey.returned.col_location')}</th>
                <th className="py-3 px-4 font-semibold">{t('survey.returned.col_status')}</th>
                <th className="py-3 px-4 font-semibold">{t('survey.returned.col_created_at')}</th>
                <th className="py-3 px-4 font-semibold text-center">{t('survey.returned.col_actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/5">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400 font-medium">
                    <div className="inline-flex items-center gap-2 text-neutral-500">
                      <CircleNotch size={18} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                      <span>{t('survey.returned.loading')}</span>
                    </div>
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 px-6 text-center">
                    <CheckCircle size={28} className="mx-auto mb-2 text-emerald-500" weight="bold" />
                    <p className="text-sm font-bold text-gray-900 dark:text-white">
                      {t('survey.returned.empty_title')}
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => {
                  const statusMeta = getStatusMeta(item)
                  const canAnnotate = isReturnedSubmissionActionable(item)
                  const coordText =
                    item.latitude != null && item.longitude != null
                      ? `${Number(item.latitude).toFixed(5)}, ${Number(item.longitude).toFixed(5)}`
                      : '—'

                  return (
                    <tr
                      key={item.id}
                      onClick={() => setSelectedItem(item)}
                      className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4 font-mono font-semibold text-[#007b8b] dark:text-[#00c4de] whitespace-nowrap">
                        <span className="group-hover:underline">#{item.id.slice(0, 8)}</span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-gray-900 dark:text-gray-100 truncate block max-w-[280px]">
                          {item.note || t('survey.returned.item_default_title')}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-gray-600 dark:text-gray-300 whitespace-nowrap">
                        {coordText}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`font-medium ${statusMeta.textClass}`}>
                          {statusMeta.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-gray-500 dark:text-gray-400 font-mono">
                        {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                      </td>

                      <td
                        className="py-3.5 px-4 text-center whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedItem(item)}
                          className="px-3 py-1 rounded-lg text-xs font-semibold bg-gray-100 hover:bg-[#007b8b] hover:text-white dark:bg-white/10 dark:hover:bg-[#00c4de] dark:hover:text-black transition-all cursor-pointer"
                        >
                          {canAnnotate
                            ? t('survey.returned.btn_annotate')
                            : t('survey.returned.btn_view_detail')}
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {!isLoading && filteredItems.length > 0 && (
          <div className="px-6 py-4 border-t border-gray-100 dark:border-white/5">
            <Pagination
              currentPage={page}
              totalItems={filteredItems.length}
              pageSize={pageSize}
              pageSizeOptions={STANDARD_PAGE_SIZE_OPTIONS}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size)
                setPage(1)
              }}
            />
          </div>
        )}
      </div>

      {/* Returned Item Modal */}
      <Modal
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        maxWidth="max-w-lg"
      >
        {selectedItem && (() => {
          const statusMeta = getStatusMeta(selectedItem)
          const canAnnotate = isReturnedSubmissionActionable(selectedItem)

          return (
            <div
              className={`rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh] text-left ${
                isDark ? 'bg-[#071317] border-white/10 text-gray-100' : 'bg-white border-[#E8E4E3] text-gray-900'
              }`}
            >
              <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
                <div>
                  <h2 className="text-base font-extrabold">{t('survey.returned.modal_title')}</h2>
                  <p className="text-xs font-mono text-gray-500 dark:text-gray-400">
                    #{selectedItem.id.slice(0, 10)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-bold ${statusMeta.textClass}`}>{statusMeta.label}</span>
                  <span className="text-gray-500 dark:text-gray-400 flex items-center gap-1 font-mono">
                    <Clock size={13} />
                    <span>{new Date(selectedItem.createdAt).toLocaleString('vi-VN')}</span>
                  </span>
                </div>

                <div
                  className={`rounded-xl p-4 space-y-2 border ${
                    isDark ? 'bg-white/[0.03] border-white/10' : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className="font-bold text-sm text-gray-900 dark:text-white">
                    {selectedItem.note || t('survey.returned.item_default_title')}
                  </div>
                  {selectedItem.latitude != null && selectedItem.longitude != null && (
                    <div className="flex items-center gap-1.5 font-mono text-gray-600 dark:text-gray-300">
                      <MapPin size={14} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />
                      <span>
                        {Number(selectedItem.latitude).toFixed(5)}, {Number(selectedItem.longitude).toFixed(5)}
                      </span>
                    </div>
                  )}
                </div>

                {canAnnotate && (
                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = selectedItem.id
                        setSelectedItem(null)
                        navigate(`/survey/returned/${encodeURIComponent(targetId)}`)
                      }}
                      className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        isDark
                          ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black'
                          : 'bg-[#007b8b] hover:bg-[#00606d] text-white'
                      }`}
                    >
                      <PencilSimple size={14} weight="bold" />
                      <span>{t('survey.returned.btn_annotate')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        })()}
      </Modal>
    </div>
  )
}
