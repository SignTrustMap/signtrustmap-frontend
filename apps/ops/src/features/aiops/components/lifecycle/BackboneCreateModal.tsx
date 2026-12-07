import { useEffect, useState } from 'react'
import { X } from '@phosphor-icons/react'
import { ModalPortal } from '@/components/common/ModalPortal'
import { useToast } from '@/context/ToastContext'
import { extractApiErrorMessage } from '@/api/client'
import { AiopsService } from '@/api/services/aiops.service'

interface BackboneCreateModalProps {
  isOpen: boolean
  onClose: () => void
  onCreated: () => void
}

export function BackboneCreateModal({
  isOpen,
  onClose,
  onCreated,
}: BackboneCreateModalProps) {
  const toast = useToast()
  const [backboneTag, setBackboneTag] = useState('')
  const [embeddingDim, setEmbeddingDim] = useState('512')
  const [inputSize, setInputSize] = useState('256')
  const [artifactPath, setArtifactPath] = useState('')
  const [note, setNote] = useState('')
  const [isActive, setIsActive] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setBackboneTag('')
    setEmbeddingDim('512')
    setInputSize('256')
    setArtifactPath('')
    setNote('')
    setIsActive(false)
    setErrorMsg(null)
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, submitting, onClose])

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    const trimmedTag = backboneTag.trim()
    if (!trimmedTag) {
      setErrorMsg('Vui lòng nhập Backbone Tag')
      return
    }

    const parsedDim = Number(embeddingDim)
    if (!Number.isInteger(parsedDim) || parsedDim < 64 || parsedDim > 4096) {
      setErrorMsg('Embedding Dim phải là số nguyên từ 64 đến 4096')
      return
    }

    const parsedInput = Number(inputSize)
    if (!Number.isInteger(parsedInput) || parsedInput < 64 || parsedInput > 1024) {
      setErrorMsg('Input Size phải là số nguyên từ 64 đến 1024')
      return
    }

    setSubmitting(true)
    try {
      await AiopsService.createBackbone({
        backbone_tag: trimmedTag,
        embedding_dim: parsedDim,
        input_size: parsedInput,
        artifact_path: artifactPath.trim() ? artifactPath.trim() : null,
        is_active: isActive,
        note: note.trim() ? note.trim() : null,
      })
      toast.success(`Đã đăng ký Backbone ${trimmedTag}`)
      onCreated()
      onClose()
    } catch (err: any) {
      const msg = extractApiErrorMessage(err) || 'Không thể đăng ký Backbone'
      setErrorMsg(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
        onClick={() => !submitting && onClose()}
      >
        <div
          className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">
              Đăng ký Backbone mới
            </h3>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Backbone Tag
              </label>
              <input
                type="text"
                value={backboneTag}
                onChange={(e) => setBackboneTag(e.target.value)}
                placeholder="mobileclip_s2"
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-white/15 bg-white dark:bg-black/40 text-gray-900 dark:text-white font-mono focus:outline-none focus:border-[#007b8b]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Embedding Dim
                </label>
                <input
                  type="number"
                  min={64}
                  max={4096}
                  value={embeddingDim}
                  onChange={(e) => setEmbeddingDim(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-white/15 bg-white dark:bg-black/40 text-gray-900 dark:text-white font-mono focus:outline-none focus:border-[#007b8b]"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Input Size
                </label>
                <input
                  type="number"
                  min={64}
                  max={1024}
                  value={inputSize}
                  onChange={(e) => setInputSize(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-white/15 bg-white dark:bg-black/40 text-gray-900 dark:text-white font-mono focus:outline-none focus:border-[#007b8b]"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Artifact Path
              </label>
              <input
                type="text"
                value={artifactPath}
                onChange={(e) => setArtifactPath(e.target.value)}
                placeholder="/models/backbones/mobileclip_s2.onnx"
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-white/15 bg-white dark:bg-black/40 text-gray-900 dark:text-white font-mono focus:outline-none focus:border-[#007b8b]"
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Ghi chú
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-white/15 bg-white dark:bg-black/40 text-gray-900 dark:text-white focus:outline-none focus:border-[#007b8b]"
              />
            </div>

            <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded border-gray-300 text-[#007b8b] focus:ring-[#007b8b]"
              />
              <span className="text-gray-700 dark:text-gray-300 font-medium">
                Kích hoạt ngay sau khi đăng ký
              </span>
            </label>

            {errorMsg && (
              <div className="px-3 py-2 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/40 text-red-700 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300 font-semibold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-3.5 py-1.5 rounded-lg bg-[#007b8b] hover:bg-[#006674] text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Đang lưu...' : 'Đăng ký'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  )
}
