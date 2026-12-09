import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/context/ToastContext'
import { ArrowsClockwise, Image as ImageIcon, WarningCircle } from '@phosphor-icons/react'
import CustomSelect, { type OptionItem } from '@/components/common/CustomSelect'
import { FullScreenDropzone } from '@/components/common/FullScreenDropzone'
import {
  AiopsService,
  type ModelVersionItem,
  type InferenceTestResponse,
} from '@/api/services/aiops.service'

interface InferenceSandboxPanelProps {
  versions: ModelVersionItem[]
  initialVersionId?: number | null
}

function formatDateTime(dateStr?: string): string {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return dateStr
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  return `${hh}:${mm} · ${dd}/${mo}/${d.getFullYear()}`
}

export function InferenceSandboxPanel({
  versions,
  initialVersionId,
}: InferenceSandboxPanelProps) {
  const { t } = useTranslation()
  const toast = useToast()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [selectedVersionId, setSelectedVersionId] = useState<string>(() => {
    if (initialVersionId) return String(initialVersionId)
    const inactiveLatest = versions.find((v) => !v.is_active)
    const activeVer = versions.find((v) => v.is_active)
    return inactiveLatest
      ? String(inactiveLatest.id)
      : activeVer
      ? String(activeVer.id)
      : ''
  })

  useEffect(() => {
    if (initialVersionId) {
      setSelectedVersionId(String(initialVersionId))
    }
  }, [initialVersionId])

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState<boolean>(false)
  const [detectConf, setDetectConf] = useState<number>(0.35)
  const [isRunning, setIsRunning] = useState<boolean>(false)

  const [activeResult, setActiveResult] = useState<InferenceTestResponse | null>(null)
  const [selectedDetIdx, setSelectedDetIdx] = useState<number>(0)

  // History state
  const [historyItems, setHistoryItems] = useState<InferenceTestResponse[]>([])
  const [historyTotal, setHistoryTotal] = useState<number>(0)
  const [historyLoading, setHistoryLoading] = useState<boolean>(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [filterBySelectedVersion, setFilterBySelectedVersion] = useState<boolean>(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true)
    setHistoryError(null)
    try {
      const versionFilter =
        filterBySelectedVersion && selectedVersionId
          ? Number(selectedVersionId)
          : undefined
      const res = await AiopsService.getInferenceTestHistory({
        classifier_version_id: versionFilter,
        limit: 20,
        offset: 0,
      })
      setHistoryItems(Array.isArray(res?.items) ? res.items : [])
      setHistoryTotal(res?.total ?? 0)
    } catch (err: any) {
      console.warn('Could not load inference test history:', err)
      setHistoryError(
        err?.response?.data?.detail ||
          err?.message ||
          t('ops:aiops_life.sandbox_history_load_error')
      )
    } finally {
      setHistoryLoading(false)
    }
  }, [filterBySelectedVersion, selectedVersionId, t])

  useEffect(() => {
    fetchHistory()
  }, [fetchHistory])

  const handleFileSelect = useCallback((file: File | null) => {
    if (!file || !file.type.startsWith('image/')) return
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return URL.createObjectURL(file)
    })
    setSelectedFile(file)
  }, [])

  // Support Ctrl+V paste image from clipboard
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) {
            handleFileSelect(file)
            break
          }
        }
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [handleFileSelect])

  const handleClearFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setSelectedFile(null)
    setPreviewUrl(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleRunTest = async () => {
    if (!selectedFile) {
      toast.error(t('ops:aiops_life.sandbox_select_image_error'))
      return
    }
    setIsRunning(true)
    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      if (selectedVersionId) {
        formData.append('classifier_version_id', selectedVersionId)
      }
      formData.append('detect_conf', String(detectConf))

      const res = await AiopsService.runInferenceTest(formData)
      setActiveResult(res)
      setSelectedDetIdx(0)
      toast.success(
        res.detections_count > 0
          ? t('ops:aiops_life.sandbox_detected_toast', {
              count: res.detections_count,
              ms: res.inference_time_ms,
            })
          : t('ops:aiops_life.sandbox_no_detection_toast')
      )
      fetchHistory()
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.message ||
          t('ops:aiops_life.sandbox_run_error')
      )
    } finally {
      setIsRunning(false)
    }
  }

  const handleSelectHistoryItem = async (item: InferenceTestResponse) => {
    setActiveResult(item)
    setSelectedDetIdx(0)
    try {
      const detail = await AiopsService.getInferenceTestDetail(item.test_id)
      setActiveResult(detail)
    } catch {
      // Keep item data if detail endpoint fails
    }
  }

  const handleDeleteHistoryItem = async (testId: number) => {
    setDeletingId(testId)
    try {
      await AiopsService.deleteInferenceTest(testId)
      setHistoryItems((prev) => prev.filter((x) => x.test_id !== testId))
      setHistoryTotal((prev) => Math.max(0, prev - 1))
      if (activeResult?.test_id === testId) {
        setActiveResult(null)
      }
      toast.success(t('ops:aiops_life.sandbox_delete_success'))
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail || err?.message || t('ops:aiops_life.sandbox_delete_error')
      )
    } finally {
      setDeletingId(null)
    }
  }

  const versionOptions: OptionItem[] = useMemo(() => {
    if (versions.length === 0) {
      return [{ value: '', label: t('ops:aiops_life.currently_active') }]
    }
    return [...versions]
      .sort((a, b) => Number(b.is_active) - Number(a.is_active) || b.id - a.id)
      .map((v) => ({
        value: String(v.id),
        label: `${v.version_tag} · ${v.is_active ? t('ops:aiops_life.status_active') : t('ops:aiops_life.status_archived')}`,
      }))
  }, [versions, t])

  const activeDetections = activeResult?.detections || []
  const focusedDetection = activeDetections[selectedDetIdx] || activeDetections[0] || null

  return (
    <div className="space-y-4 text-left">
      {/* Main 2-column Sandbox Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Configuration & Image Upload */}
        <div className="lg:col-span-5 p-5 rounded-xl border bg-white dark:bg-[#0A171C] border-[#E8E4E3] dark:border-white/10 shadow-xs space-y-4 flex flex-col">
          {/* Version selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-mono font-bold text-gray-700 dark:text-gray-300 block">
              {t('ops:aiops_life.sandbox_classifier_version')}
            </label>
            <CustomSelect
              options={versionOptions}
              value={selectedVersionId}
              onChange={(val) => setSelectedVersionId(String(val))}
              placeholder={t('ops:aiops_life.sandbox_select_version_placeholder')}
              size="sm"
              direction="down"
              portal
              className="w-full"
              buttonClassName="w-full font-mono text-xs text-gray-900 dark:text-white"
            />
          </div>

          {/* Image Upload with Drag & Drop + Paste */}
          <FullScreenDropzone
            enabled={!isRunning}
            onDropFiles={(files) => handleFileSelect(files?.[0] || null)}
          />
          <div className="space-y-1.5">
            <label className="text-xs font-mono font-bold text-gray-700 dark:text-gray-300 block">
              {t('ops:aiops_life.sandbox_test_image')}
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.bmp"
              onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
              className="hidden"
            />
            {previewUrl && selectedFile ? (
              <div className="p-3 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/60 dark:bg-[#061115] space-y-2.5">
                <div className="aspect-video w-full rounded-lg overflow-hidden bg-neutral-100 dark:bg-black/40 border border-gray-200 dark:border-white/10 flex items-center justify-center">
                  <img
                    src={previewUrl}
                    alt={selectedFile.name}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-gray-700 dark:text-gray-300 truncate">
                    {selectedFile.name}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[#007b8b] dark:text-[#00c4de] font-bold hover:underline cursor-pointer"
                    >
                      {t('ops:aiops_life.sandbox_change_image')}
                    </button>
                    <button
                      type="button"
                      onClick={handleClearFile}
                      className="text-rose-600 dark:text-rose-400 font-bold hover:underline cursor-pointer"
                    >
                      {t('ops:aiops_life.delete')}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDragging(true)
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setIsDragging(false)
                  handleFileSelect(e.dataTransfer.files?.[0] || null)
                }}
                className={`w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-2.5 rounded-xl text-xs transition-colors border border-dashed ${
                  isDragging
                    ? 'border-[#007b8b] bg-[#007b8b]/5 dark:border-[#00c4de]'
                    : 'border-gray-300 dark:border-white/20 bg-white/70 dark:bg-black/20 hover:border-[#007b8b]/60 dark:hover:border-[#00c4de]/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 flex items-center gap-3 min-w-0 text-left cursor-pointer"
                >
                  <ImageIcon size={15} className="text-gray-400 shrink-0" />
                  <span className="text-gray-500 dark:text-gray-400 truncate">
                    {t('ops:aiops_life.sandbox_dropzone_hint')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-[#007b8b]/10 dark:bg-white/10 dark:hover:bg-[#00c4de]/15 text-gray-700 hover:text-[#007b8b] dark:text-gray-200 dark:hover:text-[#00c4de] font-semibold transition-colors cursor-pointer shrink-0"
                >
                  {t('ops:aiops_life.sandbox_choose_image')}
                </button>
              </div>
            )}
          </div>

          {/* Detect confidence slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <label className="font-bold text-gray-700 dark:text-gray-300">
                {t('ops:aiops_life.sandbox_detect_threshold')}
              </label>
              <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-white/10 font-bold text-gray-900 dark:text-white">
                {detectConf.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.95}
              step={0.05}
              value={detectConf}
              onChange={(e) => setDetectConf(Number(e.target.value))}
              className="w-full accent-[#007b8b] cursor-pointer"
            />
          </div>

          {/* Run Button */}
          <button
            type="button"
            onClick={handleRunTest}
            disabled={isRunning || !selectedFile}
            className="w-full py-2.5 px-4 rounded-xl bg-[#007b8b] hover:bg-[#006876] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-mono font-bold transition-colors shadow-xs cursor-pointer flex items-center justify-center gap-2 mt-auto"
          >
            {isRunning && (
              <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            )}
            <span>{isRunning ? t('ops:aiops_life.sandbox_running') : t('ops:aiops_life.sandbox_run')}</span>
          </button>
        </div>

        {/* Right: Result Viewer */}
        <div className="lg:col-span-7 p-5 rounded-xl border bg-white dark:bg-[#0A171C] border-[#E8E4E3] dark:border-white/10 shadow-xs space-y-4 flex flex-col">
          {!activeResult ? (
            <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center text-center space-y-1.5">
              <div className="text-sm font-bold font-mono text-gray-700 dark:text-gray-200">
                {t('ops:aiops_life.sandbox_no_result')}
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t('ops:aiops_life.sandbox_no_result_hint')}
              </p>
            </div>
          ) : (
            <>
              {/* Result Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100 dark:border-white/10">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-bold text-gray-900 dark:text-white truncate">
                      {activeResult.original_filename}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#007b8b]/10 text-[#007b8b] dark:text-[#00c4de] border border-[#007b8b]/20">
                      {activeResult.classifier_version?.version_tag}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                        activeResult.classifier_version?.is_active
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                          : 'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-white/10'
                      }`}
                    >
                      {activeResult.classifier_version?.is_active ? t('ops:aiops_life.status_active') : t('ops:aiops_life.status_archived')}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-[11px] font-mono text-gray-500 dark:text-gray-400">
                  <span>{t('ops:aiops_life.sandbox_detections_label')} <strong className="text-gray-900 dark:text-white">{activeResult.detections_count}</strong></span>
                  <span>{t('ops:aiops_life.sandbox_time_label')} <strong className="text-gray-900 dark:text-white">{activeResult.inference_time_ms} ms</strong></span>
                  <span>{t('ops:aiops_life.sandbox_total_classes_label')} <strong className="text-gray-900 dark:text-white">{activeResult.classifier_version?.total_classes ?? '-'}</strong></span>
                </div>
              </div>

              {/* Image + Bounding Box Overlay */}
              <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-neutral-100 dark:bg-black/50 p-3 flex items-center justify-center overflow-hidden">
                <div className="relative inline-block max-w-full">
                  <img
                    src={activeResult.image_url}
                    alt={activeResult.original_filename}
                    className="max-h-[420px] w-auto block rounded-lg"
                  />
                  {activeResult.image_width > 0 &&
                    activeResult.image_height > 0 &&
                    activeDetections.map((det, idx) => {
                      const [x1, y1, x2, y2] = det.box_xyxy
                      const leftPct = (x1 / activeResult.image_width) * 100
                      const topPct = (y1 / activeResult.image_height) * 100
                      const widthPct = ((x2 - x1) / activeResult.image_width) * 100
                      const heightPct = ((y2 - y1) / activeResult.image_height) * 100
                      const isNew = Boolean(det.top1?.is_new_in_version)
                      const isFocused = idx === selectedDetIdx
                      const confPct = ((det.top1?.classify_confidence ?? det.top1?.confidence ?? 0) * 100).toFixed(1)

                      return (
                        <button
                          key={`${idx}-${det.top1?.standard_code}`}
                          type="button"
                          onClick={() => setSelectedDetIdx(idx)}
                          style={{
                            left: `${leftPct}%`,
                            top: `${topPct}%`,
                            width: `${widthPct}%`,
                            height: `${heightPct}%`,
                          }}
                          className={`absolute border-2 transition-all cursor-pointer text-left ${
                            isNew
                              ? 'border-amber-400 bg-amber-400/15'
                              : 'border-[#00c4de] bg-[#00c4de]/10'
                          } ${isFocused ? 'ring-2 ring-white shadow-md z-10' : 'opacity-85 hover:opacity-100'}`}
                        >
                          <span
                            className={`absolute -top-5 left-0 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold whitespace-nowrap shadow-xs ${
                              isNew
                                ? 'bg-amber-400 text-black'
                                : 'bg-[#007b8b] text-white'
                            }`}
                          >
                            {isNew ? t('ops:aiops_life.new_badge_prefix') : ''}
                            {det.top1?.standard_code} · {confPct}%
                          </span>
                        </button>
                      )
                    })}
                </div>
              </div>

              {/* NO_DETECTION state */}
              {activeResult.status === 'NO_DETECTION' || activeDetections.length === 0 ? (
                <div className="p-4 rounded-xl border border-amber-500/25 bg-amber-500/5 text-xs space-y-1">
                  <div className="font-mono font-bold text-amber-700 dark:text-amber-300">
                    {t('ops:aiops_life.sandbox_no_signs_detected')}
                  </div>
                  <p className="text-gray-600 dark:text-gray-300">
                    {t('ops:aiops_life.sandbox_no_signs_hint')}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Detection Selector Pills */}
                  {activeDetections.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {activeDetections.map((det, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedDetIdx(idx)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer ${
                            idx === selectedDetIdx
                              ? 'bg-[#007b8b] text-white border-[#007b8b]'
                              : 'bg-gray-50 dark:bg-[#061115] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-white/10'
                          }`}
                        >
                          {t('ops:aiops_life.sandbox_sign_pill', { index: idx + 1 })} · {det.top1?.standard_code}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Focused Detection Top-1 & Top-5 */}
                  {focusedDetection && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {/* Top-1 Summary */}
                      <div className="p-3.5 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-[#061115] space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono uppercase font-bold text-gray-400">
                            {t('ops:aiops_life.sandbox_top1_result')}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {focusedDetection.top1?.is_new_in_version && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25">
                                {t('ops:aiops_life.new_class_badge')}
                              </span>
                            )}
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-gray-200/70 dark:bg-white/10 text-gray-700 dark:text-gray-300">
                              {focusedDetection.source === 'full_image_fallback'
                                ? t('ops:aiops_life.sandbox_full_image_fallback')
                                : t('ops:aiops_life.source_detector')}
                            </span>
                          </div>
                        </div>

                        <div>
                          <div className="text-base font-mono font-extrabold text-gray-900 dark:text-white">
                            {focusedDetection.top1?.standard_code}
                          </div>
                          <div className="text-xs text-gray-700 dark:text-gray-300 mt-0.5">
                            {focusedDetection.top1?.name_vi || focusedDetection.top1?.class_name}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-200/70 dark:border-white/10 text-[11px] font-mono">
                          <div>
                            <span className="text-gray-400 block">{t('ops:aiops_life.sandbox_classify_conf')}</span>
                            <strong className="text-gray-900 dark:text-white">
                              {((focusedDetection.top1?.classify_confidence ?? focusedDetection.top1?.confidence ?? 0) * 100).toFixed(2)}%
                            </strong>
                          </div>
                          <div>
                            <span className="text-gray-400 block">{t('ops:aiops_life.sandbox_detect_conf')}</span>
                            <strong className="text-gray-900 dark:text-white">
                              {(focusedDetection.detect_confidence * 100).toFixed(1)}%
                            </strong>
                          </div>
                        </div>

                        <div className="text-[11px] font-mono text-gray-500 dark:text-gray-400">
                          box_yolo:{' '}
                          <span className="text-gray-800 dark:text-gray-200">
                            {focusedDetection.box_yolo.map((n) => Number(n).toFixed(3)).join(', ')}
                          </span>
                        </div>
                      </div>

                      {/* Top-5 Table */}
                      <div className="p-3.5 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-[#061115] space-y-2">
                        <span className="text-[10px] font-mono uppercase font-bold text-gray-400 block">
                          {t('ops:aiops_life.sandbox_top5_predictions')}
                        </span>
                        <div className="space-y-2">
                          {(focusedDetection.top5 || []).map((pred, pIdx) => {
                            const pct = (pred.classify_confidence ?? pred.confidence ?? 0) * 100
                            return (
                              <div key={`${pIdx}-${pred.standard_code}`} className="space-y-1">
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <div className="min-w-0 flex items-center gap-1.5">
                                    <span className="font-mono text-[10px] text-gray-400 w-4 shrink-0">
                                      #{pIdx + 1}
                                    </span>
                                    <span className="font-mono font-bold text-gray-900 dark:text-white shrink-0">
                                      {pred.standard_code}
                                    </span>
                                    {pred.is_new_in_version && (
                                      <span className="px-1 py-0.2 rounded text-[9px] font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                                        {t('ops:aiops_life.new_badge')}
                                      </span>
                                    )}
                                    <span className="text-gray-600 dark:text-gray-300 truncate">
                                      {pred.name_vi || pred.class_name}
                                    </span>
                                  </div>
                                  <span className="font-mono font-bold text-gray-900 dark:text-white shrink-0">
                                    {pct.toFixed(1)}%
                                  </span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-gray-200 dark:bg-white/10 overflow-hidden">
                                  <div
                                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                                    className={`h-full rounded-full ${
                                      pIdx === 0 ? 'bg-[#007b8b] dark:bg-[#00c4de]' : 'bg-gray-400 dark:bg-white/30'
                                    }`}
                                  />
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Saved Test History */}
      <div className="p-5 rounded-xl border bg-white dark:bg-[#0A171C] border-[#E8E4E3] dark:border-white/10 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-bold font-mono text-gray-900 dark:text-white">
              {t('ops:aiops_life.sandbox_history_title')}
            </h4>
            {historyTotal > 0 && (
              <span className="text-xs font-mono text-gray-400">
                {historyTotal}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs font-mono">
            <label className="flex items-center gap-1.5 text-gray-600 dark:text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={filterBySelectedVersion}
                onChange={(e) => setFilterBySelectedVersion(e.target.checked)}
                className="accent-[#007b8b] cursor-pointer"
              />
              <span>{t('ops:aiops_life.sandbox_filter_by_selected_version')}</span>
            </label>
            <button
              type="button"
              onClick={fetchHistory}
              disabled={historyLoading}
              className="px-2.5 py-1 rounded-md border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 font-semibold text-gray-700 dark:text-gray-300 cursor-pointer disabled:opacity-50"
            >
              {t('ops:aiops_life.refresh')}
            </button>
          </div>
        </div>

        {historyLoading ? (
          <div className="py-8 text-center text-xs font-mono text-gray-400">
            {t('ops:aiops_life.sandbox_history_loading')}
          </div>
        ) : historyError ? (
          <div className="py-10 px-6 text-center space-y-3 rounded-2xl border bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-gray-900 dark:text-white">
            <div className="w-14 h-14 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mx-auto text-red-600 dark:text-red-400">
              <WarningCircle size={32} weight="bold" />
            </div>
            <h3 className="text-base font-extrabold">
              {t('ops:aiops_life.sandbox_history_load_error_title')}
            </h3>
            <p className="text-xs text-gray-600 dark:text-gray-400 max-w-md mx-auto leading-relaxed">
              {historyError}
            </p>
            <button
              type="button"
              onClick={fetchHistory}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black hover:opacity-90 transition-opacity cursor-pointer shadow-md mt-2"
            >
              <ArrowsClockwise size={15} weight="bold" />
              <span>{t('ops:aiops_life.retry')}</span>
            </button>
          </div>
        ) : historyItems.length === 0 ? (
          <div className="py-8 text-center text-xs font-mono text-gray-400 border border-dashed border-gray-200 dark:border-white/10 rounded-lg">
            {t('ops:aiops_life.sandbox_history_empty')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {historyItems.map((item) => {
              const isSelected = activeResult?.test_id === item.test_id
              const top1Code = item.detections?.[0]?.top1?.standard_code
              return (
                <div
                  key={item.test_id}
                  className={`p-3 rounded-xl border transition-colors flex items-center gap-3 ${
                    isSelected
                      ? 'border-[#007b8b] bg-[#007b8b]/[0.04] dark:border-[#00c4de]'
                      : 'border-gray-200 dark:border-white/10 bg-gray-50/40 dark:bg-[#061115]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectHistoryItem(item)}
                    className="w-14 h-14 rounded-lg border border-gray-200 dark:border-white/10 bg-neutral-100 dark:bg-black/40 overflow-hidden shrink-0 cursor-pointer"
                  >
                    <img
                      src={item.image_url}
                      alt={item.original_filename}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </button>

                  <div className="flex-1 min-w-0 space-y-1">
                    <button
                      type="button"
                      onClick={() => handleSelectHistoryItem(item)}
                      className="text-xs font-mono font-bold text-gray-900 dark:text-white truncate block w-full text-left hover:text-[#007b8b] dark:hover:text-[#00c4de] cursor-pointer"
                    >
                      {item.original_filename}
                    </button>
                    <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-mono">
                      <span className="px-1.5 py-0.5 rounded bg-gray-200/70 dark:bg-white/10 text-gray-700 dark:text-gray-300 font-bold">
                        {item.classifier_version?.version_tag}
                      </span>
                      {top1Code && (
                        <span className="px-1.5 py-0.5 rounded bg-[#007b8b]/10 text-[#007b8b] dark:text-[#00c4de] font-bold">
                          {top1Code}
                        </span>
                      )}
                      <span className="text-gray-400">
                        {t('ops:aiops_life.sandbox_history_meta', {
                          count: item.detections_count,
                          ms: item.inference_time_ms,
                        })}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-gray-400">
                      <span>{formatDateTime(item.created_at)}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteHistoryItem(item.test_id)}
                        disabled={deletingId === item.test_id}
                        className="text-rose-600 dark:text-rose-400 font-bold hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {deletingId === item.test_id ? t('ops:aiops_life.deleting') : t('ops:aiops_life.delete')}
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
