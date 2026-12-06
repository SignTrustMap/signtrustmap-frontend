import { useCallback, useEffect, useState } from 'react'
import { useToast } from '@/context/ToastContext'
import { extractApiErrorMessage } from '@/api/client'
import {
  AiopsService,
  type BackboneVersionItem,
} from '@/api/services/aiops.service'
import { BackboneCreateModal } from './BackboneCreateModal'

interface BackboneVersionsPanelProps {
  onCountChange?: (count: number) => void
}

export function BackboneVersionsPanel({ onCountChange }: BackboneVersionsPanelProps) {
  const toast = useToast()
  const [backbones, setBackbones] = useState<BackboneVersionItem[]>([])
  const [loading, setLoading] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)

  const fetchBackbones = useCallback(async () => {
    setLoading(true)
    try {
      const items = await AiopsService.listBackbones()
      const list = Array.isArray(items) ? items : []
      setBackbones(list)
      onCountChange?.(list.length)
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err) || 'Không thể tải danh sách Backbone')
    } finally {
      setLoading(false)
    }
  }, [onCountChange, toast])

  useEffect(() => {
    fetchBackbones()
  }, [fetchBackbones])

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('vi-VN', {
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
              Danh sách Backbone
            </h3>
            <span className="text-xs font-mono text-gray-500">
              {backbones.length} phiên bản
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchBackbones}
              disabled={loading}
              className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/10 cursor-pointer disabled:opacity-50"
            >
              Làm mới
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-[#007b8b] hover:bg-[#006674] text-xs font-semibold text-white cursor-pointer"
            >
              Đăng ký Backbone
            </button>
          </div>
        </div>

        {loading && backbones.length === 0 ? (
          <div className="p-10 text-center text-xs font-mono text-gray-400">
            Đang tải dữ liệu...
          </div>
        ) : backbones.length === 0 ? (
          <div className="p-10 text-center text-xs font-mono text-gray-400">
            Chưa có Backbone nào trong hệ thống
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-gray-50 dark:bg-white/5 border-b border-gray-200 dark:border-white/10 text-[11px] text-gray-500 dark:text-gray-400">
                <tr>
                  <th className="py-2.5 px-4 font-semibold w-14">ID</th>
                  <th className="py-2.5 px-4 font-semibold">Backbone Tag</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Embedding Dim</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Input Size</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Evaluation Samples</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Candidate Embeddings</th>
                  <th className="py-2.5 px-4 font-semibold text-center">Trạng thái</th>
                  <th className="py-2.5 px-4 font-semibold">Thời gian tạo</th>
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
                        {item.is_active ? 'Active' : 'Inactive'}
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

      <BackboneCreateModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={fetchBackbones}
      />
    </div>
  )
}
