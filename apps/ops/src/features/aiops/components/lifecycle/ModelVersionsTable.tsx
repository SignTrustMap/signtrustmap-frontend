import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowsClockwise, WarningCircle } from '@phosphor-icons/react'
import { ModalPortal } from '@/components/common/ModalPortal'
import { Pagination } from '@/components/common/Pagination'
import CustomSelect, { type OptionItem } from '@/components/common/CustomSelect'
import type { ModelVersionItem } from '@/api/services/aiops.service'
import { ModelEvaluationModal } from './ModelEvaluationModal'

type SortKey = 'newest' | 'oldest' | 'name_asc' | 'name_desc'

interface ModelVersionsTableProps {
  modelType: 'CLASSIFIER' | 'DETECTOR'
  versions: ModelVersionItem[]
  loading: boolean
  error?: string | null
  onRollback: () => Promise<void>
  onSwitch: (versionId: number) => Promise<void>
  onRefresh: () => void
}

export function ModelVersionsTable({
  modelType,
  versions,
  loading,
  error,
  onRollback,
  onSwitch,
  onRefresh,
}: ModelVersionsTableProps) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()

  const sortOptions: OptionItem[] = useMemo(
    () => [
      { value: 'newest', label: t('ops:aiops_life.sort_newest') },
      { value: 'oldest', label: t('ops:aiops_life.sort_oldest') },
      { value: 'name_asc', label: t('ops:aiops_life.sort_name_asc') },
      { value: 'name_desc', label: t('ops:aiops_life.sort_name_desc') },
    ],
    [t]
  )
  const [selectedVersionForEval, setSelectedVersionForEval] = useState<ModelVersionItem | null>(null)
  const [confirmRollbackModal, setConfirmRollbackModal] = useState(false)
  const [confirmSwitchId, setConfirmSwitchId] = useState<number | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [selectedSort, setSelectedSort] = useState<SortKey>('newest')

  const canRollback = versions.length > 1

  const sortedVersions = useMemo(() => {
    const list = [...versions]
    switch (selectedSort) {
      case 'newest':
        return list.sort((a, b) => {
          const tA = a.created_at ? new Date(a.created_at).getTime() : 0
          const tB = b.created_at ? new Date(b.created_at).getTime() : 0
          return tB - tA || b.id - a.id
        })
      case 'oldest':
        return list.sort((a, b) => {
          const tA = a.created_at ? new Date(a.created_at).getTime() : 0
          const tB = b.created_at ? new Date(b.created_at).getTime() : 0
          return tA - tB || a.id - b.id
        })
      case 'name_asc':
        return list.sort((a, b) =>
          a.version_tag.localeCompare(b.version_tag, undefined, { numeric: true, sensitivity: 'base' })
        )
      case 'name_desc':
        return list.sort((a, b) =>
          b.version_tag.localeCompare(a.version_tag, undefined, { numeric: true, sensitivity: 'base' })
        )
      default:
        return list
    }
  }, [versions, selectedSort])

  const paginatedVersions = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return sortedVersions.slice(start, start + pageSize)
  }, [sortedVersions, currentPage, pageSize])

  const handleRollbackConfirm = async () => {
    setActionLoading(true)
    try {
      await onRollback()
    } catch (err) {
      console.error('Rollback error:', err)
    } finally {
      setConfirmRollbackModal(false)
      setActionLoading(false)
    }
  }

  const handleSwitchConfirm = async () => {
    if (!confirmSwitchId) return
    const idToSwitch = confirmSwitchId
    setActionLoading(true)
    try {
      await onSwitch(idToSwitch)
    } catch (err) {
      console.error('Switch error:', err)
    } finally {
      setConfirmSwitchId(null)
      setActionLoading(false)
    }
  }

  return (
    <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-xl shadow-xs overflow-hidden text-left">
      {/* Table Header Bar */}
      <div className="px-5 py-3 border-b border-gray-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold font-mono text-gray-900 dark:text-white">
            {modelType === 'CLASSIFIER'
              ? t('ops:aiops_life.classifier_versions_title')
              : t('ops:aiops_life.detector_versions_title')}
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CustomSelect
            options={sortOptions}
            value={selectedSort}
            onChange={(val) => {
              setSelectedSort(val as SortKey)
              setCurrentPage(1)
            }}
            prefixLabel={t('ops:aiops_life.sort_prefix')}
            size="sm"
            className="w-44 sm:w-48"
          />

          <button
            type="button"
            onClick={onRefresh}
            className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-mono font-bold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
          >
            {t('ops:aiops_life.refresh')}
          </button>

          {modelType !== 'CLASSIFIER' && (
            <button
              type="button"
              onClick={() => setConfirmRollbackModal(true)}
              disabled={!canRollback || actionLoading}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                !canRollback
                  ? 'opacity-40 cursor-not-allowed bg-gray-100 dark:bg-white/5 text-gray-400 border border-transparent'
                  : 'bg-gray-100 hover:bg-gray-200 dark:bg-white/10 dark:hover:bg-white/15 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-white/10'
              }`}
            >
              {t('ops:aiops_life.rollback_previous_btn')}
            </button>
          )}
        </div>
      </div>

      {/* Table Content */}
      {loading ? (
        <div className="p-12 text-center text-xs font-mono text-gray-400">
          {t('ops:aiops_life.versions_loading')}
        </div>
      ) : error ? (
        <div className="m-4 py-10 px-6 text-center space-y-3 rounded-2xl border bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-gray-900 dark:text-white">
          <div className="w-14 h-14 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mx-auto text-red-600 dark:text-red-400">
            <WarningCircle size={32} weight="bold" />
          </div>
          <h3 className="text-base font-extrabold">
            {t('ops:aiops_life.versions_load_error_title')}
          </h3>
          <p className="text-xs text-gray-600 dark:text-gray-400 max-w-md mx-auto leading-relaxed">
            {error}
          </p>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black hover:opacity-90 transition-opacity cursor-pointer shadow-md mt-2"
          >
            <ArrowsClockwise size={15} weight="bold" />
            <span>{t('ops:aiops_life.retry')}</span>
          </button>
        </div>
      ) : versions.length === 0 ? (
        <div className="p-12 text-center text-xs font-mono text-gray-400">
          {t('ops:aiops_life.versions_empty')}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-gray-50 dark:bg-white/5 border-b border-gray-200 dark:border-white/10 text-[11px] text-gray-500 dark:text-gray-400">
              <tr>
                <th className="py-2.5 px-4 font-semibold w-16">{t('ops:aiops_life.col_id')}</th>
                <th
                  onClick={() => {
                    setSelectedSort((prev) => (prev === 'name_asc' ? 'name_desc' : 'name_asc'))
                    setCurrentPage(1)
                  }}
                  className="py-2.5 px-4 font-semibold cursor-pointer select-none hover:text-gray-900 dark:hover:text-white transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>{t('ops:aiops_life.col_version_name')}</span>
                    {selectedSort === 'name_asc' && <span className="text-[#007b8b] font-bold">↑</span>}
                    {selectedSort === 'name_desc' && <span className="text-[#007b8b] font-bold">↓</span>}
                  </div>
                </th>
                <th className="py-2.5 px-4 font-semibold text-center">{t('ops:aiops_life.col_status')}</th>
                <th className="py-2.5 px-4 font-semibold">{t('ops:aiops_life.note_label')}</th>
                <th
                  onClick={() => {
                    setSelectedSort((prev) => (prev === 'newest' ? 'oldest' : 'newest'))
                    setCurrentPage(1)
                  }}
                  className="py-2.5 px-4 font-semibold cursor-pointer select-none hover:text-gray-900 dark:hover:text-white transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>{t('ops:aiops_life.col_created_at')}</span>
                    {selectedSort === 'newest' && <span className="text-[#007b8b] font-bold">↓</span>}
                    {selectedSort === 'oldest' && <span className="text-[#007b8b] font-bold">↑</span>}
                  </div>
                </th>
                <th className="py-2.5 px-4 font-semibold text-right">{t('ops:aiops_life.col_actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/5">
              {paginatedVersions.map((ver) => (
                <tr
                  key={ver.id}
                  className={`hover:bg-gray-50/80 dark:hover:bg-white/[0.02] transition-colors ${
                    ver.is_active ? 'bg-emerald-500/5 dark:bg-emerald-500/10' : ''
                  }`}
                >
                  <td className="py-3 px-4 text-gray-400 font-bold">{ver.id}</td>

                  <td className="py-3 px-4 font-bold text-gray-900 dark:text-white">
                    <span className="select-all">{ver.version_tag}</span>
                  </td>

                  <td className="py-3 px-4 text-center">
                    {ver.is_active ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        {t('ops:aiops_life.status_active')}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gray-100 text-gray-500 dark:bg-white/5 dark:text-gray-400 border border-gray-200 dark:border-white/10">
                        {t('ops:aiops_life.status_archived')}
                      </span>
                    )}
                  </td>

                  <td className="py-3 px-4 text-gray-600 dark:text-gray-400 max-w-xs truncate">
                    {ver.note || '-'}
                  </td>

                  <td className="py-3 px-4 text-gray-400 text-[11px]">
                    {ver.created_at
                      ? new Date(ver.created_at).toLocaleString(i18n.language?.startsWith('en') ? 'en-US' : 'vi-VN')
                      : '-'}
                  </td>

                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {modelType === 'CLASSIFIER' && (
                        <button
                          type="button"
                          onClick={() => navigate(`/mlops/classifier/versions/${ver.id}`)}
                          className="px-2.5 py-1 rounded border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 text-[11px] font-bold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
                        >
                          {t('ops:aiops_life.compare')}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setSelectedVersionForEval(ver)}
                        className="px-2.5 py-1 rounded border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 text-[11px] font-bold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
                      >
                        {t('ops:aiops_life.view_evaluation')}
                      </button>

                      {!ver.is_active && (
                        <button
                          type="button"
                          onClick={() => setConfirmSwitchId(ver.id)}
                          disabled={actionLoading}
                          className="px-2.5 py-1 rounded bg-[#007b8b] hover:bg-[#006876] text-white text-[11px] font-bold transition-all shadow-2xs cursor-pointer"
                        >
                          {modelType === 'CLASSIFIER' ? t('ops:aiops_life.deploy') : t('ops:aiops_life.switch')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Standard Catalog Pagination Footer */}
      {!loading && sortedVersions.length > 0 && (
        <div className="px-5 py-3 border-t border-gray-100 dark:border-white/10 bg-gray-50/50 dark:bg-white/5">
          <Pagination
            currentPage={currentPage}
            totalItems={sortedVersions.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={(sz) => {
              setPageSize(sz)
              setCurrentPage(1)
            }}
            pageSizeOptions={[5, 10, 20]}
            itemLabel={t('ops:aiops_life.item_label_version')}
          />
        </div>
      )}

      {/* Evaluation Modal */}
      {selectedVersionForEval && (
        <ModelEvaluationModal
          version={selectedVersionForEval}
          modelType={modelType}
          onClose={() => setSelectedVersionForEval(null)}
          onSwitch={() => {
            const verId = selectedVersionForEval.id
            setSelectedVersionForEval(null)
            setConfirmSwitchId(verId)
          }}
        />
      )}

      {/* Rollback Confirmation Modal */}
      {confirmRollbackModal && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setConfirmRollbackModal(false)}
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 rounded-xl shadow-2xl p-5 space-y-4 text-left font-mono my-auto animate-in zoom-in-95"
            >
              <div>
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
                  {t('ops:aiops_life.confirm_rollback_label')}
                </span>
                <h3 className="text-base font-bold text-gray-900 dark:text-white mt-1">
                  {t('ops:aiops_life.rollback_previous_btn')}
                </h3>
              </div>

              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                {t('ops:aiops_life.confirm_rollback_desc')}
              </p>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setConfirmRollbackModal(false)}
                  disabled={actionLoading}
                  className="px-3.5 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer"
                >
                  {t('ops:aiops_life.cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleRollbackConfirm}
                  disabled={actionLoading}
                  className="px-4 py-1.5 rounded-lg bg-[#007b8b] hover:bg-[#006876] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                >
                  {actionLoading ? t('ops:aiops_life.switching') : t('ops:aiops_life.confirm_rollback_label')}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Switch Confirmation Modal */}
      {confirmSwitchId !== null && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setConfirmSwitchId(null)}
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 rounded-xl shadow-2xl p-5 space-y-4 text-left font-mono my-auto animate-in zoom-in-95"
            >
              <div>
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
                  {modelType === 'CLASSIFIER' ? t('ops:aiops_life.confirm_deploy_label') : t('ops:aiops_life.confirm_switch_label')}
                </span>
                <h3 className="text-base font-bold text-gray-900 dark:text-white mt-1">
                  {modelType === 'CLASSIFIER'
                    ? t('ops:aiops_life.deploy_to_version', { id: confirmSwitchId })
                    : t('ops:aiops_life.switch_to_version_id', { id: confirmSwitchId })}
                </h3>
              </div>

              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                {modelType === 'CLASSIFIER'
                  ? t('ops:aiops_life.confirm_deploy_desc', { id: confirmSwitchId })
                  : t('ops:aiops_life.confirm_switch_desc', { id: confirmSwitchId })}
              </p>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setConfirmSwitchId(null)}
                  disabled={actionLoading}
                  className="px-3.5 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer"
                >
                  {t('ops:aiops_life.cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleSwitchConfirm}
                  disabled={actionLoading}
                  className="px-4 py-1.5 rounded-lg bg-[#007b8b] hover:bg-[#006876] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                >
                  {actionLoading
                    ? t('ops:aiops_life.activating')
                    : modelType === 'CLASSIFIER'
                      ? t('ops:aiops_life.deploy_now')
                      : t('ops:aiops_life.switch_now')}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  )
}
