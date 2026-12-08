import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/context/ToastContext'
import { extractApiErrorMessage } from '@/api/client'
import {
  AiopsService,
  type BackboneVersionItem,
} from '@/api/services/aiops.service'

interface BackboneVersionsPanelProps {
  onCountChange?: (count: number) => void
}

export function BackboneVersionsPanel({ onCountChange }: BackboneVersionsPanelProps) {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const [backbones, setBackbones] = useState<BackboneVersionItem[]>([])
  const [loading, setLoading] = useState(false)

  const fetchBackbones = useCallback(async () => {
    setLoading(true)
    try {
      const items = await AiopsService.listBackbones()
      const list = Array.isArray(items) ? items : []
      setBackbones(list)
      onCountChange?.(list.length)
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err) || t('ops:aiops_life.backbone_load_error'))
    } finally {
      setLoading(false)
    }
  }, [onCountChange, t, toast])

  useEffect(() => {
    fetchBackbones()
  }, [fetchBackbones])

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString(i18n.language?.startsWith('en') ? 'en-US' : 'vi-VN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return iso
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#0A171C] rounded-xl border border-gray-200 dark:border-white/10 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">
              {t('ops:aiops_life.backbone_list_title')}
            </h3>
            <span className="text-xs font-mono text-gray-500">
              {t('ops:aiops_life.versions_count', { count: backbones.length })}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchBackbones}
              disabled={loading}
              className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/10 cursor-pointer disabled:opacity-50"
            >
              {t('ops:aiops_life.refresh')}
            </button>
          </div>
        </div>

        {loading && backbones.length === 0 ? (
          <div className="p-10 text-center text-xs font-mono text-gray-400">
            {t('ops:aiops_life.loading_data')}
          </div>
        ) : backbones.length === 0 ? (
          <div className="p-10 text-center text-xs font-mono text-gray-400">
            {t('ops:aiops_life.backbone_empty')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-gray-50 dark:bg-white/5 border-b border-gray-200 dark:border-white/10 text-[11px] text-gray-500 dark:text-gray-400">
                <tr>
                  <th className="py-2.5 px-4 font-semibold w-14">{t('ops:aiops_life.col_id')}</th>
                  <th className="py-2.5 px-4 font-semibold">{t('ops:aiops_life.col_backbone_tag')}</th>
                  <th className="py-2.5 px-4 font-semibold text-right">{t('ops:aiops_life.col_embedding_dim')}</th>
                  <th className="py-2.5 px-4 font-semibold text-right">{t('ops:aiops_life.col_input_size')}</th>
                  <th className="py-2.5 px-4 font-semibold text-right">{t('ops:aiops_life.col_eval_samples')}</th>
                  <th className="py-2.5 px-4 font-semibold text-right">{t('ops:aiops_life.col_candidate_embeddings')}</th>
                  <th className="py-2.5 px-4 font-semibold text-center">{t('ops:aiops_life.col_status')}</th>
                  <th className="py-2.5 px-4 font-semibold">{t('ops:aiops_life.col_created_at')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                {backbones.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-gray-50/70 dark:hover:bg-white/2 transition-colors"
                  >
                    <td className="py-2.5 px-4 text-gray-500">#{item.id}</td>
                    <td className="py-2.5 px-4">
                      <div className="font-bold text-gray-900 dark:text-white">
                        {item.backbone_tag}
                      </div>
                      {item.note && (
                        <div className="text-[11px] text-gray-500 mt-0.5">{item.note}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right text-gray-700 dark:text-gray-300">
                      {item.embedding_dim}
                    </td>
                    <td className="py-2.5 px-4 text-right text-gray-700 dark:text-gray-300">
                      {item.input_size}
                    </td>
                    <td className="py-2.5 px-4 text-right text-gray-700 dark:text-gray-300">
                      {item.evaluation_samples_count}
                    </td>
                    <td className="py-2.5 px-4 text-right text-gray-700 dark:text-gray-300">
                      {item.candidate_embeddings_count}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          item.is_active
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                            : 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-400'
                        }`}
                      >
                        {item.is_active ? t('ops:aiops_life.status_active') : t('ops:aiops_life.status_inactive')}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-gray-500 whitespace-nowrap">
                      {formatDate(item.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
