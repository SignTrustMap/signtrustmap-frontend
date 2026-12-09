import { useTranslation } from 'react-i18next'
import { useToast } from '@/context/ToastContext'
import { CheckCircle, ArrowCounterClockwise } from '@phosphor-icons/react'

interface CandidateEvaluationTabProps {
  activeModelVersion: string
  setActiveModelVersion: React.Dispatch<React.SetStateAction<string>>
  candidateModelVersion: string
  candidateStatus: 'pending_review' | 'promoted' | 'rejected'
  setCandidateStatus: React.Dispatch<React.SetStateAction<'pending_review' | 'promoted' | 'rejected'>>
}

export function CandidateEvaluationTab({
  activeModelVersion,
  setActiveModelVersion,
  candidateModelVersion,
  candidateStatus,
  setCandidateStatus,
}: CandidateEvaluationTabProps) {
  const { t } = useTranslation('ops')
  const toast = useToast()

  return (
    <div className="space-y-4 text-left">
      {/* Automated Lifecycle Status Banner */}
      <div className="p-4 rounded-xl border bg-gradient-to-r from-teal-500/10 via-cyan-500/5 to-transparent border-[#007b8b]/20 dark:border-[#00c4de]/20 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#007b8b] dark:text-[#00c4de]">
              {t('ops:aiops_core.cand_banner_badge')}
            </span>
          </div>
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">
            {t('ops:aiops_core.cand_banner_title')}
          </h3>
          <p className="text-xs text-gray-600 dark:text-gray-300 max-w-2xl leading-relaxed">
            {t('ops:aiops_core.cand_banner_desc')}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 shrink-0">
          <div className="px-3 py-1 rounded-lg border border-white/10 bg-black/20 text-xs font-mono">
            <span className="text-gray-400">{t('ops:aiops_core.cand_status_label')} </span>
            <span className="font-bold text-emerald-400">{t('ops:aiops_core.cand_status_auto_trigger')}</span>
          </div>
        </div>
      </div>

      {/* Side-by-Side Model Comparison Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Active Model Card */}
        <div className="p-5 rounded-xl border bg-white dark:bg-[#0A171C] border-[#E8E4E3] dark:border-white/10 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                {t('ops:aiops_core.cand_prod_badge')}
              </span>
              <h4 className="text-base font-bold text-gray-900 dark:text-white mt-1 font-mono">
                {activeModelVersion}
              </h4>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t('ops:aiops_core.cand_prod_arch')}
              </p>
            </div>

            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <CheckCircle size={13} weight="fill" />
              <span>{t('ops:aiops_core.cand_active_badge')}</span>
            </div>
          </div>

          {/* Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10">
              <span className="text-[10px] font-bold text-gray-400 uppercase block font-mono">mAP@0.5</span>
              <span className="text-base font-extrabold font-mono text-gray-900 dark:text-white">93.8%</span>
            </div>
            <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10">
              <span className="text-[10px] font-bold text-gray-400 uppercase block font-mono">mAP@50:95</span>
              <span className="text-base font-extrabold font-mono text-gray-900 dark:text-white">78.4%</span>
            </div>
            <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10">
              <span className="text-[10px] font-bold text-gray-400 uppercase block font-mono">Precision</span>
              <span className="text-base font-extrabold font-mono text-gray-900 dark:text-white">94.2%</span>
            </div>
            <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10">
              <span className="text-[10px] font-bold text-gray-400 uppercase block font-mono">Recall</span>
              <span className="text-base font-extrabold font-mono text-gray-900 dark:text-white">92.1%</span>
            </div>
          </div>

          {/* Telemetry info */}
          <div className="space-y-1.5 text-xs font-mono border-t border-gray-100 dark:border-white/10 pt-3 text-gray-600 dark:text-gray-400 text-[11px]">
            <div className="flex justify-between">
              <span>{t('ops:aiops_core.cand_latency_label')}</span>
              <span className="font-bold text-gray-900 dark:text-white">{t('ops:aiops_core.cand_prod_latency_val')}</span>
            </div>
            <div className="flex justify-between">
              <span>{t('ops:aiops_core.cand_dataset_size_label')}</span>
              <span className="font-bold text-gray-900 dark:text-white">{t('ops:aiops_core.cand_prod_dataset_val')}</span>
            </div>
            <div className="flex justify-between">
              <span>{t('ops:aiops_core.cand_weights_file_label')}</span>
              <span className="truncate max-w-[200px] text-gray-500">best_yolov11x_v2.3_prod.pt</span>
            </div>
          </div>
        </div>

        {/* Candidate Model Card */}
        <div
          className={`p-5 rounded-xl border shadow-xs space-y-4 relative transition-all ${
            candidateStatus === 'promoted'
              ? 'bg-emerald-500/5 border-emerald-500/30'
              : candidateStatus === 'rejected'
              ? 'bg-red-500/5 border-red-500/30 opacity-75'
              : 'bg-white dark:bg-[#0A171C] border-[#007b8b]/40 dark:border-[#00c4de]/40 ring-1 ring-[#007b8b]/20 dark:ring-[#00c4de]/20'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                {t('ops:aiops_core.cand_candidate_badge')}
              </span>
              <h4 className="text-base font-bold text-gray-900 dark:text-white mt-1 font-mono">
                {candidateModelVersion}
              </h4>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t('ops:aiops_core.cand_candidate_desc')}
              </p>
            </div>

            <div>
              {candidateStatus === 'promoted' ? (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                  {t('ops:aiops_core.cand_status_promoted')}
                </span>
              ) : candidateStatus === 'rejected' ? (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30">
                  {t('ops:aiops_core.cand_status_rejected')}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                  {t('ops:aiops_core.cand_status_pending')}
                </span>
              )}
            </div>
          </div>

          {/* Metrics Grid with Green Deltas */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-2.5 rounded-lg bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/20">
              <span className="text-[10px] font-bold text-gray-400 uppercase block font-mono">mAP@0.5</span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-base font-extrabold font-mono text-emerald-600 dark:text-emerald-400">95.6%</span>
                <span className="text-[10px] font-bold text-emerald-500">+1.8%</span>
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/20">
              <span className="text-[10px] font-bold text-gray-400 uppercase block font-mono">mAP@50:95</span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-base font-extrabold font-mono text-emerald-600 dark:text-emerald-400">81.2%</span>
                <span className="text-[10px] font-bold text-emerald-500">+2.8%</span>
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/20">
              <span className="text-[10px] font-bold text-gray-400 uppercase block font-mono">Precision</span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-base font-extrabold font-mono text-emerald-600 dark:text-emerald-400">95.8%</span>
                <span className="text-[10px] font-bold text-emerald-500">+1.6%</span>
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/20">
              <span className="text-[10px] font-bold text-gray-400 uppercase block font-mono">Recall</span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-base font-extrabold font-mono text-emerald-600 dark:text-emerald-400">94.0%</span>
                <span className="text-[10px] font-bold text-emerald-500">+1.9%</span>
              </div>
            </div>
          </div>

          {/* Telemetry info */}
          <div className="space-y-1.5 text-xs font-mono border-t border-gray-100 dark:border-white/10 pt-3 text-gray-600 dark:text-gray-400 text-[11px]">
            <div className="flex justify-between">
              <span>{t('ops:aiops_core.cand_latency_label')}</span>
              <span className="font-bold text-gray-900 dark:text-white">{t('ops:aiops_core.cand_candidate_latency_val')}</span>
            </div>
            <div className="flex justify-between">
              <span>{t('ops:aiops_core.cand_dataset_size_label')}</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">{t('ops:aiops_core.cand_candidate_dataset_val')}</span>
            </div>
            <div className="flex justify-between">
              <span>{t('ops:aiops_core.cand_weights_file_label')}</span>
              <span className="truncate max-w-[200px] text-gray-500">candidate_yolov11x_v2.4_epoch120.pt</span>
            </div>
          </div>
        </div>
      </div>

      {/* Class-specific Accuracy Breakdown */}
      <div className="p-5 rounded-xl border bg-white dark:bg-[#0A171C] border-[#E8E4E3] dark:border-white/10 shadow-xs space-y-3">
        <div>
          <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase font-mono tracking-wide">
            {t('ops:aiops_core.cand_challenging_title')}
          </h4>
          <p className="text-[11px] text-gray-500 dark:text-gray-400">
            {t('ops:aiops_core.cand_challenging_desc')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
          <div className="p-3 rounded-lg border border-gray-100 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02]">
            <div className="flex justify-between font-bold mb-1">
              <span>{t('ops:aiops_core.cand_class_w201')}</span>
              <span className="text-emerald-500 font-bold">+5.9%</span>
            </div>
            <div className="text-[11px] text-gray-500">v2.3: 88.2% ➔ v2.4: 94.1%</div>
          </div>
          <div className="p-3 rounded-lg border border-gray-100 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02]">
            <div className="flex justify-between font-bold mb-1">
              <span>{t('ops:aiops_core.cand_class_p102')}</span>
              <span className="text-emerald-500 font-bold">+5.3%</span>
            </div>
            <div className="text-[11px] text-gray-500">v2.3: 91.0% ➔ v2.4: 96.3%</div>
          </div>
          <div className="p-3 rounded-lg border border-gray-100 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02]">
            <div className="flex justify-between font-bold mb-1">
              <span>{t('ops:aiops_core.cand_class_r301a')}</span>
              <span className="text-emerald-500 font-bold">+5.9%</span>
            </div>
            <div className="text-[11px] text-gray-500">v2.3: 86.5% ➔ v2.4: 92.4%</div>
          </div>
          <div className="p-3 rounded-lg border border-gray-100 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02]">
            <div className="flex justify-between font-bold mb-1">
              <span>{t('ops:aiops_core.cand_class_p127')}</span>
              <span className="text-emerald-500 font-bold">+5.6%</span>
            </div>
            <div className="text-[11px] text-gray-500">v2.3: 89.4% ➔ v2.4: 95.0%</div>
          </div>
        </div>
      </div>

      {/* Admin Governed Actions Bar */}
      <div className="p-4 rounded-xl border bg-gray-50 dark:bg-white/[0.03] border-gray-200 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
        <span className="text-xs text-gray-600 dark:text-gray-300">
          {t('ops:aiops_core.cand_audit_notice')}
        </span>

        <div className="flex items-center gap-2 shrink-0">
          {candidateStatus === 'pending_review' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setCandidateStatus('rejected')
                  toast.info(t('ops:aiops_core.cand_toast_rejected'))
                }}
                className="px-3.5 py-1.5 text-xs font-bold rounded-lg border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
              >
                {t('ops:aiops_core.cand_btn_reject')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCandidateStatus('promoted')
                  setActiveModelVersion('YOLOv11x-v2.4')
                  toast.success(t('ops:aiops_core.cand_toast_promoted'))
                }}
                className="px-4 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer"
              >
                {t('ops:aiops_core.cand_btn_approve')}
              </button>
            </>
          ) : candidateStatus === 'promoted' ? (
            <button
              type="button"
              onClick={() => {
                setCandidateStatus('pending_review')
                setActiveModelVersion('YOLOv11x-v2.3')
                toast.warning(t('ops:aiops_core.cand_toast_rollback'))
              }}
              className="px-3.5 py-1.5 text-xs font-bold rounded-lg border border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <ArrowCounterClockwise size={13} weight="bold" />
              <span>{t('ops:aiops_core.cand_btn_rollback')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCandidateStatus('pending_review')
                toast.info(t('ops:aiops_core.cand_toast_reopened'))
              }}
              className="px-3.5 py-1.5 text-xs font-bold rounded-lg border border-gray-300 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-white/10 transition-colors cursor-pointer"
            >
              {t('ops:aiops_core.cand_btn_reopen')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
