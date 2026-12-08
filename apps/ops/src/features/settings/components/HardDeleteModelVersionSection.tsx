import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, CircleNotch, MagnifyingGlass, X } from '@phosphor-icons/react'
import { useToast } from '@/context/ToastContext'
import { extractApiErrorMessage } from '@/api/client'
import {
  AiopsService,
  type ModelVersionItem,
} from '@/api/services/aiops.service'
import { ModalPortal } from '@/components/common/ModalPortal'

interface HardDeleteModelVersionSectionProps {
  isEn: boolean
}

type ModelKind = 'CLASSIFIER' | 'DETECTOR'
type StatusFilter = 'all' | 'active' | 'inactive'

export function HardDeleteModelVersionSection({ isEn }: HardDeleteModelVersionSectionProps) {
  const toast = useToast()

  const [modelKind, setModelKind] = useState<ModelKind>('CLASSIFIER')
  const [versions, setVersions] = useState<ModelVersionItem[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedVersion, setSelectedVersion] = useState<ModelVersionItem | null>(null)
  const [draftVersion, setDraftVersion] = useState<ModelVersionItem | null>(null)
  const [isPickerOpen, setIsPickerOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const fetchVersions = useCallback(async (kind: ModelKind) => {
    setLoading(true)
    try {
      const data =
        kind === 'CLASSIFIER'
          ? await AiopsService.getClassifierVersions()
          : await AiopsService.getDetectorVersions()
      setVersions(Array.isArray(data) ? data : [])
    } catch {
      setVersions([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setSelectedVersion(null)
    fetchVersions(modelKind)
  }, [modelKind, fetchVersions])

  useEffect(() => {
    if (!isPickerOpen) return
    setSearchQuery('')
    setStatusFilter('all')
    setDraftVersion(selectedVersion)
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPickerOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isPickerOpen, selectedVersion])

  useEffect(() => {
    if (!isConfirmOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        setIsConfirmOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isConfirmOpen, isDeleting])

  const filteredVersions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return versions.filter((v) => {
      if (statusFilter === 'active' && !v.is_active) return false
      if (statusFilter === 'inactive' && v.is_active) return false
      if (!q) return true
      return (
        v.version_tag.toLowerCase().includes(q) ||
        (v.note && v.note.toLowerCase().includes(q)) ||
        String(v.id).includes(q)
      )
    })
  }, [versions, searchQuery, statusFilter])

  const blockReason = useMemo(() => {
    if (!selectedVersion) return null
    if (selectedVersion.is_active) {
      return isEn ? 'Cannot delete an Active version' : 'Không thể xóa phiên bản đang Active'
    }
    if (versions.length <= 1) {
      return isEn
        ? 'Cannot delete the only remaining version'
        : 'Không thể xóa phiên bản duy nhất còn lại'
    }
    return null
  }, [selectedVersion, versions.length, isEn])

  const handleDelete = async () => {
    if (!selectedVersion || blockReason) return
    setIsDeleting(true)
    try {
      const res =
        modelKind === 'CLASSIFIER'
          ? await AiopsService.deleteClassifierVersion(selectedVersion.id)
          : await AiopsService.deleteDetectorVersion(selectedVersion.id)

      toast.success(
        isEn
          ? `Deleted ${res.deleted_version_tag}, relinked ${res.relinked_records} records`
          : `Đã xóa phiên bản ${res.deleted_version_tag}, chuyển liên kết ${res.relinked_records} bản ghi`
      )
      setSelectedVersion(null)
      setIsConfirmOpen(false)
      await fetchVersions(modelKind)
    } catch (err: any) {
      toast.error(
        extractApiErrorMessage(err) ||
          (isEn ? 'Could not delete model version' : 'Không thể xóa phiên bản model')
      )
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <>
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-gray-900 dark:text-white">
            {isEn ? 'Delete model version' : 'Xóa phiên bản model'}
          </h2>

          <div className="inline-flex items-center p-1 rounded-lg bg-gray-100 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setModelKind('CLASSIFIER')}
              className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                modelKind === 'CLASSIFIER'
                  ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] font-bold shadow-2xs'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              Classifier
            </button>
            <button
              type="button"
              onClick={() => setModelKind('DETECTOR')}
              className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                modelKind === 'DETECTOR'
                  ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] font-bold shadow-2xs'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              Detector
            </button>
          </div>
        </div>

        <div
          className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl text-xs transition-colors ${
            selectedVersion
              ? 'border border-gray-200 dark:border-white/15 bg-white dark:bg-black/40'
              : 'border border-dashed border-gray-300 dark:border-white/20 bg-white/70 dark:bg-black/20 hover:border-[#007b8b]/60 dark:hover:border-[#00c4de]/60'
          }`}
        >
          <button
            type="button"
            onClick={() => setIsPickerOpen(true)}
            className="flex-1 flex items-center gap-3 min-w-0 text-left cursor-pointer"
          >
            {selectedVersion ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-mono font-bold text-[#007b8b] dark:text-[#00c4de] truncate">
                  {selectedVersion.version_tag}
                </span>
                <span
                  className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                    selectedVersion.is_active
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                      : 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-400'
                  }`}
                >
                  {selectedVersion.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
            ) : (
              <>
                <MagnifyingGlass size={15} className="text-gray-400 shrink-0" />
                <span className="text-gray-500 dark:text-gray-400">
                  {isEn ? 'No version selected' : 'Chưa chọn phiên bản'}
                </span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {selectedVersion && (
              <button
                type="button"
                onClick={() => setSelectedVersion(null)}
                title={isEn ? 'Clear selection' : 'Bỏ chọn'}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsPickerOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-[#007b8b]/10 dark:bg-white/10 dark:hover:bg-[#00c4de]/15 text-gray-700 hover:text-[#007b8b] dark:text-gray-200 dark:hover:text-[#00c4de] font-semibold transition-colors cursor-pointer"
            >
              {selectedVersion
                ? isEn
                  ? 'Change version'
                  : 'Đổi phiên bản'
                : isEn
                  ? 'Select version'
                  : 'Chọn từ danh sách'}
            </button>
          </div>
        </div>

        {blockReason && (
          <div className="text-xs text-amber-600 dark:text-amber-400 font-medium">
            {blockReason}
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="button"
            disabled={!selectedVersion || Boolean(blockReason) || isDeleting}
            onClick={() => setIsConfirmOpen(true)}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isEn ? 'Delete version' : 'Xóa phiên bản'}
          </button>
        </div>
      </div>

      {isPickerOpen && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs"
            onClick={() => setIsPickerOpen(false)}
          >
            <div
              className="bg-white dark:bg-[#071317] border border-gray-200 dark:border-white/10 rounded-2xl shadow-2xl max-w-4xl w-full h-[80vh] max-h-[84vh] flex flex-col overflow-hidden text-gray-800 dark:text-gray-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 sm:px-6 border-b border-gray-200 dark:border-white/10 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                  <h3 className="font-extrabold text-base sm:text-lg text-gray-900 dark:text-white">
                    {isEn
                      ? `Select ${modelKind === 'CLASSIFIER' ? 'Classifier' : 'Detector'} Version`
                      : `Chọn phiên bản ${modelKind === 'CLASSIFIER' ? 'Classifier' : 'Detector'}`}
                  </h3>
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    {versions.length} {isEn ? 'versions' : 'phiên bản'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setIsPickerOpen(false)}
                  className="w-9 h-9 rounded-xl border border-gray-200 dark:border-white/10 flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                  aria-label={isEn ? 'Close' : 'Đóng'}
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              <div className="p-3.5 sm:p-4 border-b border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-black/30 shrink-0">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="relative flex-1 min-w-0">
                    <MagnifyingGlass
                      size={18}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Search by version tag or note...'
                          : 'Tìm theo tên phiên bản hoặc ghi chú...'
                      }
                      className="w-full pl-10 pr-9 py-2 text-xs sm:text-sm font-medium rounded-xl border bg-white dark:bg-black/50 border-gray-300 dark:border-white/15 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] focus:ring-2 focus:ring-[#007b8b]/20 dark:focus:ring-[#00c4de]/20 transition-all"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-600 dark:hover:text-white p-1 rounded-md cursor-pointer transition-colors"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  <div className="inline-flex items-center p-1 rounded-xl bg-white dark:bg-black/40 border border-gray-200 dark:border-white/10 text-xs font-semibold shrink-0">
                    {(['all', 'inactive', 'active'] as StatusFilter[]).map((filter) => (
                      <button
                        key={filter}
                        type="button"
                        onClick={() => setStatusFilter(filter)}
                        className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                          statusFilter === filter
                            ? 'bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black font-bold'
                            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                        }`}
                      >
                        {filter === 'all'
                          ? isEn
                            ? 'All'
                            : 'Tất cả'
                          : filter === 'active'
                            ? 'Active'
                            : 'Inactive'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-2">
                {loading ? (
                  <div className="py-16 text-center space-y-3">
                    <CircleNotch
                      size={24}
                      className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto"
                    />
                    <p className="text-xs text-gray-500">
                      {isEn ? 'Loading versions...' : 'Đang tải danh sách phiên bản...'}
                    </p>
                  </div>
                ) : filteredVersions.length === 0 ? (
                  <div className="py-16 text-center space-y-2">
                    <p className="text-sm font-bold text-gray-800 dark:text-gray-200">
                      {isEn ? 'No matching versions found' : 'Không tìm thấy phiên bản phù hợp'}
                    </p>
                  </div>
                ) : (
                  filteredVersions.map((ver) => {
                    const isSelected = draftVersion?.id === ver.id
                    return (
                      <div
                        key={ver.id}
                        onClick={() => setDraftVersion(isSelected ? null : ver)}
                        className={`py-2.5 px-3.5 sm:px-4 rounded-xl border transition-all cursor-pointer group flex items-center justify-between gap-3 shadow-2xs ${
                          isSelected
                            ? 'bg-[#007b8b]/5 dark:bg-[#00c4de]/10 border-[#007b8b] dark:border-[#00c4de] ring-1 ring-[#007b8b]/25 dark:ring-[#00c4de]/25'
                            : 'bg-white dark:bg-white/[0.02] border-gray-100 dark:border-white/5 hover:bg-gray-50/80 dark:hover:bg-white/[0.06] hover:border-[#007b8b]/40 dark:hover:border-[#00c4de]/40'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300 shrink-0">
                              #{ver.id}
                            </span>
                            <h4 className="font-mono font-bold text-xs sm:text-sm text-gray-900 dark:text-white truncate">
                              {ver.version_tag}
                            </h4>
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                                ver.is_active
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                                  : 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-400'
                              }`}
                            >
                              {ver.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                          {ver.note && (
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                              {ver.note}
                            </p>
                          )}
                        </div>

                        <div className="shrink-0 flex items-center">
                          <span
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                              isSelected
                                ? 'bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black shadow-xs'
                                : 'bg-[#007b8b]/10 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de] group-hover:bg-[#007b8b] group-hover:text-white dark:group-hover:bg-[#00c4de] dark:group-hover:text-black'
                            }`}
                          >
                            {isSelected && <Check size={13} weight="bold" />}
                            <span>
                              {isSelected
                                ? isEn
                                  ? 'Selected'
                                  : 'Đã chọn'
                                : isEn
                                  ? 'Select'
                                  : 'Chọn phiên bản'}
                            </span>
                          </span>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              <div className="p-3 sm:p-4 border-t border-gray-200 dark:border-white/10 flex items-center justify-end gap-3 text-xs bg-gray-50/70 dark:bg-white/[0.01] shrink-0">
                <button
                  type="button"
                  disabled={!draftVersion}
                  onClick={() => {
                    if (!draftVersion) return
                    setSelectedVersion(draftVersion)
                    setIsPickerOpen(false)
                  }}
                  className={`inline-flex items-center justify-center px-5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 shadow-xs ${
                    draftVersion
                      ? 'bg-[#007b8b] hover:bg-[#006471] dark:bg-[#00c4de] dark:hover:bg-[#00b2c9] text-white dark:text-black shadow-[#007b8b]/20 cursor-pointer'
                      : 'bg-gray-200 dark:bg-white/10 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  {isEn ? 'Select this version' : 'Chọn phiên bản này'}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {isConfirmOpen && selectedVersion && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => !isDeleting && setIsConfirmOpen(false)}
            className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/15 rounded-2xl max-w-sm w-full shadow-2xl overflow-hidden text-left"
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 dark:border-white/10">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  {isEn ? 'Confirm delete version' : 'Xác nhận xóa phiên bản'}
                </h3>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setIsConfirmOpen(false)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                  aria-label={isEn ? 'Close' : 'Đóng'}
                >
                  <X size={16} weight="bold" />
                </button>
              </div>

              <div className="px-5 py-4 text-xs sm:text-sm text-gray-700 dark:text-gray-300">
                {isEn ? (
                  <>
                    Are you sure you want to delete{' '}
                    <span className="font-mono font-bold text-gray-900 dark:text-white">
                      {selectedVersion.version_tag}
                    </span>
                    ?
                  </>
                ) : (
                  <>
                    Bạn có chắc chắn muốn xóa phiên bản{' '}
                    <span className="font-mono font-bold text-gray-900 dark:text-white">
                      {selectedVersion.version_tag}
                    </span>{' '}
                    không?
                  </>
                )}
              </div>

              <div className="px-5 py-3 border-t border-gray-100 dark:border-white/10 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setIsConfirmOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isEn ? 'Cancel' : 'Hủy'}
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleDelete}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isDeleting && <CircleNotch size={14} className="animate-spin" />}
                  <span>
                    {isDeleting
                      ? isEn
                        ? 'Deleting...'
                        : 'Đang xóa...'
                      : isEn
                        ? 'Delete version'
                        : 'Xóa phiên bản'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  )
}
