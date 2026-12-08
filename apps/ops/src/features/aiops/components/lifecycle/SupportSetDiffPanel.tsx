import { useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ModalPortal } from '@/components/common/ModalPortal'
import { Pagination } from '@/components/common/Pagination'
import type {
  ClassifierSupportDiffResponse,
  SupportShotItem,
} from '@/api/services/aiops.service'

interface SupportSetDiffPanelProps {
  data: ClassifierSupportDiffResponse | null
  loading: boolean
}

interface PreviewShotState {
  imageUrl: string
  signCode: string
  className: string
  versionTag: string
  role: string
  statusText: string
  statusType: 'new' | 'replaced' | 'kept'
}

function ShotThumbnail({
  shot,
  badgeText,
  badgeClass,
  ringClass,
  muted,
  onClick,
}: {
  shot: SupportShotItem
  badgeText: string
  badgeClass: string
  ringClass: string
  muted?: boolean
  onClick: () => void
}) {
  const { t } = useTranslation()
  const [imgFailed, setImgFailed] = useState(false)

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative rounded-lg border overflow-hidden text-left transition-all cursor-pointer bg-gray-100/70 dark:bg-[#040B0E] ${ringClass} ${
        muted ? 'opacity-65 hover:opacity-100' : ''
      }`}
    >
      <div className="aspect-square w-full flex items-center justify-center bg-neutral-100 dark:bg-black/40 overflow-hidden">
        {imgFailed || !shot.image_url ? (
          <span className="text-[10px] font-mono text-gray-400 px-2 text-center">
            {t('ops:aiops_life.image_error')}
          </span>
        ) : (
          <img
            src={shot.image_url}
            alt={shot.s3_key}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain p-1 group-hover:scale-105 transition-transform duration-150"
          />
        )}
      </div>

      <div className="p-1.5 space-y-1 bg-white dark:bg-[#0A171C] border-t border-gray-100 dark:border-white/5">
        <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
          <span className="font-bold text-gray-600 dark:text-gray-300 truncate">
            {shot.role}
          </span>
          <span className={`px-1.5 py-0.2 rounded font-bold shrink-0 border ${badgeClass}`}>
            {badgeText}
          </span>
        </div>
      </div>
    </button>
  )
}

export function SupportSetDiffPanel({
  data,
  loading,
}: SupportSetDiffPanelProps) {
  const { t } = useTranslation()
  const [onlyChanged, setOnlyChanged] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(6)
  const [previewShot, setPreviewShot] = useState<PreviewShotState | null>(null)

  const affectedClasses = data?.affected_classes || []

  const filteredClasses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return affectedClasses
    return affectedClasses.filter(
      (c) =>
        c.sign_code.toLowerCase().includes(q) ||
        c.class_name.toLowerCase().includes(q)
    )
  }, [affectedClasses, searchQuery])

  const paginatedClasses = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return filteredClasses.slice(start, start + pageSize)
  }, [filteredClasses, currentPage, pageSize])

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-16 rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C]" />
        {[0, 1].map((idx) => (
          <div
            key={idx}
            className="p-5 rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] space-y-4"
          >
            <div className="h-5 w-48 rounded bg-gray-100 dark:bg-white/10" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="grid grid-cols-4 gap-2">
                {[0, 1, 2, 3].map((k) => (
                  <div key={k} className="aspect-square rounded-lg bg-gray-100 dark:bg-white/5" />
                ))}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[0, 1, 2, 3].map((k) => (
                  <div key={k} className="aspect-square rounded-lg bg-gray-100 dark:bg-white/5" />
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (!data || data.affected_classes_count === 0) {
    return (
      <div className="p-12 rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] text-center">
        <div className="p-8 rounded-lg border border-dashed border-gray-200 dark:border-white/10 text-xs font-mono text-gray-400">
          {!data ? t('ops:aiops_life.no_data') : t('ops:aiops_life.no_support_set_changes')}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 text-left">
      {/* Control Bar */}
      <div className="p-4 rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="font-bold text-gray-900 dark:text-white">
            {t('ops:aiops_life.updated_classes_count', { count: data.affected_classes_count })}
          </span>
          <span className="text-gray-400">·</span>
          <span className="text-gray-500 dark:text-gray-400">
            {data.compare_to_version_tag} → <strong className="text-gray-900 dark:text-white">{data.version_tag}</strong>
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="inline-flex items-center p-1 rounded-lg bg-gray-100 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 text-xs font-mono shrink-0">
            <button
              type="button"
              onClick={() => setOnlyChanged(true)}
              className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                onlyChanged
                  ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] font-bold shadow-2xs'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              {t('ops:aiops_life.only_changed')}
            </button>
            <button
              type="button"
              onClick={() => setOnlyChanged(false)}
              className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                !onlyChanged
                  ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] font-bold shadow-2xs'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              {t('ops:aiops_life.filter_all')}
            </button>
          </div>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setCurrentPage(1)
            }}
            placeholder={t('ops:aiops_life.search_sign_placeholder')}
            className="w-full sm:w-64 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-[#061115] text-xs text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-[#007b8b]"
          />
        </div>
      </div>

      {/* Classes List */}
      {filteredClasses.length === 0 ? (
        <div className="p-10 rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] text-center text-xs font-mono text-gray-400">
          {t('ops:aiops_life.no_matching_classes')}
        </div>
      ) : (
        <div className="space-y-4">
          {paginatedClasses.map((cls) => {
            const beforeKeys = new Set(cls.before_shots.map((s) => s.s3_key))
            const afterKeys = new Set(cls.after_shots.map((s) => s.s3_key))

            const replacedCount = cls.before_shots.filter((s) => !afterKeys.has(s.s3_key)).length
            const addedCount = cls.after_shots.filter((s) => !beforeKeys.has(s.s3_key)).length
            const hasDiffShots = replacedCount > 0 || addedCount > 0

            const visibleBefore =
              onlyChanged && hasDiffShots
                ? cls.before_shots.filter((s) => !afterKeys.has(s.s3_key))
                : cls.before_shots

            const visibleAfter =
              onlyChanged && hasDiffShots
                ? cls.after_shots.filter((s) => !beforeKeys.has(s.s3_key))
                : cls.after_shots

            return (
              <div
                key={cls.class_index}
                className="p-4 sm:p-5 rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100 dark:border-white/5">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-xs font-mono font-bold text-gray-900 dark:text-white">
                      {cls.sign_code}
                    </span>
                    <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                      {cls.class_name}
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                    {cls.new_verified_count > 0 && (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold">
                        {t('ops:aiops_life.verified_count_badge', { count: cls.new_verified_count })}
                      </span>
                    )}
                    {addedCount > 0 && (
                      <span className="px-2 py-0.5 rounded bg-[#007b8b]/10 text-[#007b8b] dark:text-[#00c4de] border border-[#007b8b]/20 font-bold">
                        {t('ops:aiops_life.added_count_badge', { count: addedCount })}
                      </span>
                    )}
                    {replacedCount > 0 && (
                      <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 font-bold">
                        {t('ops:aiops_life.replaced_count_badge', { count: replacedCount })}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="font-bold text-gray-600 dark:text-gray-300">
                        {t('ops:aiops_life.before_version', { version: data.compare_to_version_tag })}
                      </span>
                      <span className="text-gray-400">
                        {visibleBefore.length} / {cls.before_shots.length}
                      </span>
                    </div>

                    {visibleBefore.length === 0 ? (
                      <div className="p-6 rounded-lg border border-dashed border-gray-200 dark:border-white/10 text-center text-xs font-mono text-gray-400">
                        {cls.before_shots.length === 0
                          ? t('ops:aiops_life.new_class_no_prev_images')
                          : t('ops:aiops_life.no_replaced_images')}
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {visibleBefore.map((shot, idx) => {
                          const isReplaced = !afterKeys.has(shot.s3_key)
                          const statusText = isReplaced
                            ? t('ops:aiops_life.shot_replaced')
                            : t('ops:aiops_life.shot_kept')
                          return (
                            <ShotThumbnail
                              key={`before-${shot.s3_key}-${idx}`}
                              shot={shot}
                              badgeText={statusText}
                              badgeClass={
                                isReplaced
                                  ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25'
                                  : 'bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-white/10'
                              }
                              ringClass={
                                isReplaced
                                  ? 'border-rose-400/50 dark:border-rose-500/40'
                                  : 'border-gray-200 dark:border-white/10'
                              }
                              muted={isReplaced}
                              onClick={() =>
                                setPreviewShot({
                                  imageUrl: shot.image_url,
                                  signCode: cls.sign_code,
                                  className: cls.class_name,
                                  versionTag: data.compare_to_version_tag,
                                  role: shot.role,
                                  statusText,
                                  statusType: isReplaced ? 'replaced' : 'kept',
                                })
                              }
                            />
                          )
                        })}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="font-bold text-gray-900 dark:text-white">
                        {t('ops:aiops_life.after_version', { version: data.version_tag })}
                      </span>
                      <span className="text-gray-400">
                        {visibleAfter.length} / {cls.after_shots.length}
                      </span>
                    </div>

                    {visibleAfter.length === 0 ? (
                      <div className="p-6 rounded-lg border border-dashed border-gray-200 dark:border-white/10 text-center text-xs font-mono text-gray-400">
                        {t('ops:aiops_life.no_new_images')}
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {visibleAfter.map((shot, idx) => {
                          const isNew = !beforeKeys.has(shot.s3_key)
                          const isVerified = shot.source === 'verified_candidate'
                          const badgeText = isNew
                            ? t('ops:aiops_life.shot_new')
                            : isVerified
                            ? t('ops:aiops_life.source_verified')
                            : t('ops:aiops_life.shot_kept')

                          return (
                            <ShotThumbnail
                              key={`after-${shot.s3_key}-${idx}`}
                              shot={shot}
                              badgeText={badgeText}
                              badgeClass={
                                isNew
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                  : isVerified
                                  ? 'bg-[#007b8b]/10 text-[#007b8b] dark:text-[#00c4de] border-[#007b8b]/25'
                                  : 'bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-white/10'
                              }
                              ringClass={
                                isNew
                                  ? 'border-emerald-500/60 ring-1 ring-emerald-500/20'
                                  : 'border-gray-200 dark:border-white/10'
                              }
                              onClick={() =>
                                setPreviewShot({
                                  imageUrl: shot.image_url,
                                  signCode: cls.sign_code,
                                  className: cls.class_name,
                                  versionTag: data.version_tag,
                                  role: shot.role,
                                  statusText: badgeText,
                                  statusType: isNew ? 'new' : 'kept',
                                })
                              }
                            />
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Pagination */}
      {filteredClasses.length > 0 && (
        <div className="p-4 rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C]">
          <Pagination
            currentPage={currentPage}
            totalItems={filteredClasses.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={(sz) => {
              setPageSize(sz)
              setCurrentPage(1)
            }}
            pageSizeOptions={[6, 12, 24]}
            itemLabel={t('ops:aiops_life.item_label_class')}
          />
        </div>
      )}

      {/* Lightbox Modal */}
      {previewShot && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setPreviewShot(null)}
            className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0A171C] overflow-hidden shadow-2xl text-left"
            >
              <div className="px-4 py-3 border-b border-gray-200 dark:border-white/10 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-mono font-bold text-gray-900 dark:text-white truncate">
                    {previewShot.signCode}
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
                    {previewShot.className}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={t('ops:aiops_life.close')}
                  onClick={() => setPreviewShot(null)}
                  className="w-7 h-7 shrink-0 rounded-lg text-base font-bold text-gray-400 hover:text-gray-800 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
                >
                  ×
                </button>
              </div>

              <div className="p-5 bg-neutral-100 dark:bg-black/50 flex items-center justify-center">
                <img
                  src={previewShot.imageUrl}
                  alt={previewShot.signCode}
                  className="w-56 h-56 sm:w-64 sm:h-64 object-contain rounded-lg"
                />
              </div>

              <div className="px-4 py-3 border-t border-gray-200 dark:border-white/10 grid grid-cols-3 gap-2 text-xs font-mono">
                <div className="min-w-0">
                  <span className="text-[10px] text-gray-400 uppercase block">{t('ops:aiops_life.col_version')}</span>
                  <span className="font-bold text-gray-900 dark:text-white truncate block" title={previewShot.versionTag}>
                    {previewShot.versionTag}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 uppercase block">{t('ops:aiops_life.col_role')}</span>
                  <span className="font-bold text-gray-900 dark:text-white">
                    {previewShot.role}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 uppercase block">{t('ops:aiops_life.col_status')}</span>
                  <span
                    className={`font-bold ${
                      previewShot.statusType === 'new'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : previewShot.statusType === 'replaced'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-gray-900 dark:text-white'
                    }`}
                  >
                    {previewShot.statusText}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  )
}
