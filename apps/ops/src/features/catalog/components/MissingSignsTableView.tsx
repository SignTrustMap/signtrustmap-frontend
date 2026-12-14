import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Image as ImageIcon } from '@phosphor-icons/react'
import { Pagination } from '@/components/common/Pagination'
import { STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import { TableEmptyRow } from '@/components/common/ListEmptyState'
import { UserIdentityButton } from '@/components/common/UserProfileDetailModal'
import type { UserProfileSummary } from '@/api/services/user.service'
import type { MissingSignTypeReport } from '@/data'

interface MissingSignsTableViewProps {
  reports: MissingSignTypeReport[]
  totalItems: number
  currentPage: number
  pageSize: number
  isCollapsed: boolean
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  onSelectReport: (report: MissingSignTypeReport) => void
  onInspectUser?: (userId: string, summary?: UserProfileSummary | null) => void
  hasFilter?: boolean
  onResetFilter?: () => void
}

function formatDate(val?: string, lang?: string): string {
  if (!val) return '—'
  try {
    const d = new Date(val)
    if (isNaN(d.getTime())) return val
    const hours = String(d.getHours()).padStart(2, '0')
    const minutes = String(d.getMinutes()).padStart(2, '0')
    const datePart = lang?.startsWith('en')
      ? d.toLocaleDateString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' })
      : d.toLocaleDateString('vi-VN', { year: 'numeric', month: '2-digit', day: '2-digit' })
    return `${hours}:${minutes} • ${datePart}`
  } catch {
    return val
  }
}

function getCategoryName(
  category: string | undefined,
  categoryId: number | null | undefined,
  t: TFunction<['ops', 'common']>
): string {
  let id = categoryId
  if (!id && category && category.startsWith('cat_')) {
    const parsed = parseInt(category.replace('cat_', ''), 10)
    if (!Number.isNaN(parsed)) id = parsed
  }
  if (id === 1 || category === 'prohibitory') return t('ops:catalog_comp.cat_prohibitory')
  if (id === 2 || category === 'warning') return t('ops:catalog_comp.cat_warning')
  if (id === 3 || category === 'mandatory') return t('ops:catalog_comp.cat_mandatory')
  if (id === 4 || category === 'guide' || category === 'information') return t('ops:catalog_comp.cat_guide')
  if (id === 5 || category === 'supplementary') return t('ops:catalog_comp.cat_supplementary')
  return category || t('ops:catalog_comp.cat_other')
}

function getStatusDisplay(status: MissingSignTypeReport['status'], t: TFunction<['ops', 'common']>) {
  switch (status) {
    case 'Open':
      return {
        label: t('ops:catalog_comp.table_status_open'),
        textColor: 'text-amber-600 dark:text-amber-400',
      }
    case 'Escalated':
      return {
        label: t('ops:catalog_comp.badge_status_escalated'),
        textColor: 'text-indigo-600 dark:text-indigo-400',
      }
    case 'Approved':
      return {
        label: t('ops:catalog_comp.badge_status_approved'),
        textColor: 'text-emerald-600 dark:text-emerald-400',
      }
    case 'Merged':
      return {
        label: t('ops:catalog_comp.badge_status_merged'),
        textColor: 'text-purple-600 dark:text-purple-400',
      }
    case 'Incomplete':
      return {
        label: t('ops:catalog_comp.badge_status_incomplete'),
        textColor: 'text-orange-600 dark:text-orange-400',
      }
    case 'Rejected':
      return {
        label: t('ops:catalog_comp.badge_status_rejected'),
        textColor: 'text-rose-600 dark:text-rose-400',
      }
    default:
      return {
        label: status || t('ops:catalog_comp.status_unknown'),
        textColor: 'text-gray-600 dark:text-gray-400',
      }
  }
}

function getShortReporter(report: MissingSignTypeReport): string {
  if (report.reporterId) {
    return `#${report.reporterId.slice(0, 8)}`
  }
  const raw = report.reportedBy || ''
  if (raw.startsWith('Reviewer #')) {
    return `#${raw.replace('Reviewer #', '').slice(0, 8)}`
  }
  if (raw.startsWith('Reviewer ')) {
    return `#${raw.replace('Reviewer ', '').slice(0, 8)}`
  }
  return raw ? `#${raw.slice(0, 8)}` : 'N/A'
}

export function MissingSignsTableView({
  reports,
  totalItems,
  currentPage,
  pageSize,
  isCollapsed: _isCollapsed,
  onPageChange,
  onPageSizeChange,
  onSelectReport,
  onInspectUser,
  hasFilter = false,
  onResetFilter,
}: MissingSignsTableViewProps) {
  const { t, i18n } = useTranslation(['ops', 'common'])

  return (
    <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
            <tr>
              <th className="py-3 px-4 font-semibold whitespace-nowrap">{t('ops:catalog_comp.th_proposal_id')}</th>
              <th className="py-3 px-4 font-semibold min-w-[200px]">{t('ops:catalog_comp.th_target_entity')}</th>
              <th className="py-3 px-4 font-semibold whitespace-nowrap">{t('ops:catalog_comp.th_actual_image')}</th>
              <th className="py-3 px-4 font-semibold whitespace-nowrap">{t('ops:catalog_comp.th_category')}</th>
              <th className="py-3 px-4 font-semibold whitespace-nowrap">{t('ops:catalog_comp.th_reporter')}</th>
              <th className="py-3 px-4 font-semibold whitespace-nowrap">{t('ops:catalog_comp.th_created_at')}</th>
              <th className="py-3 px-4 font-semibold whitespace-nowrap">{t('ops:catalog_comp.th_status')}</th>
              <th className="py-3 px-4 font-semibold text-center whitespace-nowrap">{t('ops:catalog_comp.th_details')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-white/5">
            {reports.length === 0 ? (
              <TableEmptyRow
                colSpan={8}
                isEn={i18n.language?.startsWith('en')}
                hasFilter={hasFilter}
                onReset={onResetFilter}
              />
            ) : (
              reports.map((report) => {
                const status = getStatusDisplay(report.status, t)
                const categoryName = getCategoryName(report.category, report.proposedCategoryId, t)
                const shortReporter = getShortReporter(report)

                return (
                  <tr
                    key={report.id}
                    onClick={() => onSelectReport(report)}
                    className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                  >
                    {/* 1. New-type ID: truncated, subtle mono accent */}
                    <td className="py-3.5 px-4 font-mono font-semibold text-[#007b8b] dark:text-[#00c4de] whitespace-nowrap">
                      <span className="group-hover:underline">#{report.id.slice(0, 8)}</span>
                    </td>

                    {/* 2. Proposed Sign Name */}
                    <td className="py-3.5 px-4 font-medium text-gray-900 dark:text-gray-100">
                      <span className="group-hover:text-[#007b8b] dark:group-hover:text-[#00c4de] transition-colors">
                        {report.tempLabel}
                      </span>
                    </td>

                    {/* Actual Image */}
                    <td className="py-3.5 px-4">
                      {report.cropImageUrl || report.sampleImageUrl || report.bestFrameUrl ? (
                        <img
                          src={report.cropImageUrl || report.sampleImageUrl || report.bestFrameUrl}
                          alt={report.tempLabel}
                          loading="lazy"
                          className="w-9 h-9 rounded-lg object-cover border border-gray-200 dark:border-white/10 bg-neutral-100 dark:bg-black/30"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-100 dark:bg-white/5 flex items-center justify-center text-gray-400">
                          <ImageIcon size={16} />
                        </div>
                      )}
                    </td>

                    {/* 3. Sign Group */}
                    <td className="py-3.5 px-4 text-gray-700 dark:text-gray-300 whitespace-nowrap">
                      {categoryName}
                    </td>

                    {/* 4. Creator (prefer display name, fallback to UUID; click to view profile) */}
                    <td className="py-3.5 px-4 font-mono text-[11px] text-gray-600 dark:text-gray-400 whitespace-nowrap max-w-[180px]">
                      {report.reporterId && onInspectUser ? (
                        <UserIdentityButton
                          userId={report.reporterId}
                          initialUser={report.reporter}
                          isEn={i18n.language?.startsWith('en')}
                          onOpenProfile={onInspectUser}
                          className="max-w-full"
                        />
                      ) : (
                        shortReporter
                      )}
                    </td>

                    {/* 6. Created At */}
                    <td className="py-3.5 px-4 text-gray-500 dark:text-gray-400 font-mono text-[11px] whitespace-nowrap">
                      {formatDate(report.reportedAt, i18n.language)}
                    </td>

                    {/* 7. Status */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className={`font-medium ${status.textColor}`}>
                        {status.label}
                      </span>
                    </td>

                    {/* 8. Details Action */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onSelectReport(report)
                        }}
                        className="px-3 py-1 rounded-lg text-xs font-semibold bg-gray-100 hover:bg-[#007b8b] hover:text-white dark:bg-white/10 dark:hover:bg-[#00c4de] dark:hover:text-black transition-all cursor-pointer"
                      >
                        {t('ops:catalog_comp.btn_details')}
                      </button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-6 py-4 border-t border-gray-100 dark:border-white/5">
        <Pagination
          currentPage={currentPage}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          pageSizeOptions={STANDARD_PAGE_SIZE_OPTIONS}
        />
      </div>
    </div>
  )
}

export default MissingSignsTableView
