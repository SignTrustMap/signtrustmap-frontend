import { useState, useEffect, useCallback, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/context/ToastContext'
import { API_ENDPOINTS } from '@/api/endpoints'
import {
  AiopsService,
  type ALBenchmarkResponse,
  type ALBenchmarkRunRequest,
  type ALBenchmarkProgressEvent,
  type RebuildPhaseItem,
} from '@/api/services/aiops.service'

export interface ALBenchmarkConflictInfo {
  active_run_id: string
  stream_url: string
  status_url: string
  message: string
}

const MAX_CLIENT_LOGS = 2000

function extractApiErrorMessage(err: any, fallback: string): string {
  const detail = err?.response?.data?.detail
  if (typeof detail === 'string' && detail.trim()) return detail.trim()
  if (detail && typeof detail.message === 'string' && detail.message.trim()) {
    return detail.message.trim()
  }
  const msg = err?.message
  if (typeof msg === 'string' && msg.trim() && !msg.trim().startsWith('<')) return msg.trim()
  return fallback
}

export function useAlBenchmark() {
  const { t } = useTranslation('ops')
  const toast = useToast()

  const [initialLoading, setInitialLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<ALBenchmarkResponse | null>(null)
  const [status, setStatus] = useState<'COMPLETED' | 'RUNNING' | 'NOT_RUN' | string>('NOT_RUN')

  // Live execution state
  const [isLiveMode, setIsLiveMode] = useState(false)
  const [activeRunId, setActiveRunId] = useState<string | null>(null)
  const [progressPct, setProgressPct] = useState(0)
  const [currentStep, setCurrentStep] = useState<ALBenchmarkProgressEvent | null>(null)
  const [livePhases, setLivePhases] = useState<RebuildPhaseItem[]>([])
  const [rawLogs, setRawLogs] = useState<string[]>([])
  const [liveError, setLiveError] = useState<string | null>(null)
  const [isPollingFallback, setIsPollingFallback] = useState(false)
  const [conflictInfo, setConflictInfo] = useState<ALBenchmarkConflictInfo | null>(null)

  const streamCleanupRef = useRef<(() => void) | null>(null)
  const pollTimerRef = useRef<number | null>(null)
  const logOffsetRef = useRef(0)
  const mountedRef = useRef(true)

  const stopLiveListeners = useCallback(() => {
    if (streamCleanupRef.current) {
      streamCleanupRef.current()
      streamCleanupRef.current = null
    }
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current)
      pollTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      stopLiveListeners()
    }
  }, [stopLiveListeners])

  const startPollingFallback = useCallback(
    (runId: string) => {
      stopLiveListeners()
      setIsPollingFallback(true)

      const pollOnce = async () => {
        try {
          const st = await AiopsService.getAlBenchmarkRunStatus(runId, logOffsetRef.current)
          if (!mountedRef.current) return

          setProgressPct(st.progress_pct ?? 0)
          if (st.current_step) setCurrentStep(st.current_step)
          if (st.phases?.length) setLivePhases(st.phases)

          if (st.raw_logs?.length) {
            setRawLogs((prev) => {
              const merged = [...prev, ...st.raw_logs]
              return merged.length > MAX_CLIENT_LOGS ? merged.slice(-MAX_CLIENT_LOGS) : merged
            })
          }
          logOffsetRef.current = st.next_log_offset ?? logOffsetRef.current

          if (st.status === 'COMPLETED' && st.results) {
            stopLiveListeners()
            setIsPollingFallback(false)
            setActiveRunId(null)
            setStatus('COMPLETED')
            setProgressPct(100)
            setResult({
              status: 'COMPLETED',
              source: 'live',
              run_id: runId,
              active_run_id: null,
              generated_at: st.results.generated_at ?? st.finished_at ?? new Date().toISOString(),
              phases: st.results.phases ?? st.phases ?? [],
              baseline: st.results.baseline ?? null,
              config: st.results.config ?? null,
              strategies: st.results.strategies ?? {},
            })
            toast.success(t('ops:aiops_core.benchmark_completed'))
          } else if (st.status === 'FAILED') {
            stopLiveListeners()
            setIsPollingFallback(false)
            setActiveRunId(null)
            const errMsg = st.error || t('ops:aiops_core.benchmark_failed')
            setLiveError(errMsg)
            toast.error(errMsg)
          }
        } catch (err) {
          console.warn('[AL Benchmark Polling Error]', err)
        }
      }

      pollOnce()
      pollTimerRef.current = window.setInterval(pollOnce, 2000)
    },
    [stopLiveListeners, t, toast]
  )

  const attachToStream = useCallback(
    (runId: string, streamUrl?: string | null) => {
      stopLiveListeners()
      setConflictInfo(null)
      setIsLiveMode(true)
      setIsPollingFallback(false)
      setActiveRunId(runId)
      setStatus('RUNNING')
      setProgressPct(0)
      setCurrentStep(null)
      setLivePhases([])
      setRawLogs([])
      setLiveError(null)
      logOffsetRef.current = 0

      const targetStreamUrl = streamUrl || API_ENDPOINTS.AIOPS.AL_BENCHMARK_RUN_STREAM(runId)

      streamCleanupRef.current = AiopsService.subscribeAlBenchmarkStream(targetStreamUrl, {
        onPhase: (phase) => {
          if (!mountedRef.current) return
          setLivePhases((prev) => {
            const idx = prev.findIndex((p) => p.phase === phase.phase)
            if (idx >= 0) {
              const next = [...prev]
              next[idx] = phase
              return next
            }
            return [...prev, phase]
          })
        },
        onProgress: (prog) => {
          if (!mountedRef.current) return
          setProgressPct(prog.progress_pct ?? 0)
          setCurrentStep(prog)
        },
        onRawLog: (line) => {
          if (!mountedRef.current) return
          logOffsetRef.current += 1
          setRawLogs((prev) => {
            const next = [...prev, line]
            return next.length > MAX_CLIENT_LOGS ? next.slice(-MAX_CLIENT_LOGS) : next
          })
        },
        onCompleted: (completedPayload) => {
          if (!mountedRef.current) return
          stopLiveListeners()
          setIsPollingFallback(false)
          setActiveRunId(null)
          setStatus('COMPLETED')
          setProgressPct(100)
          setResult({
            ...completedPayload,
            status: 'COMPLETED',
            source: 'live',
            generated_at: completedPayload.generated_at || new Date().toISOString(),
          })
          if (completedPayload.phases?.length) {
            setLivePhases(completedPayload.phases)
          }
          toast.success(t('ops:aiops_core.benchmark_completed'))
        },
        onError: (err) => {
          if (!mountedRef.current) return
          if (err.isTransportError) {
            startPollingFallback(runId)
            return
          }
          stopLiveListeners()
          setActiveRunId(null)
          const msg = err.error || t('ops:aiops_core.benchmark_failed')
          setLiveError(msg)
          toast.error(msg)
        },
      })
    },
    [startPollingFallback, stopLiveListeners, t, toast]
  )

  const fetchLatest = useCallback(async () => {
    setInitialLoading(true)
    try {
      const data = await AiopsService.getAlBenchmark()
      if (!mountedRef.current) return

      setStatus(data.status)
      if (data.status === 'COMPLETED') {
        setResult(data)
        if (data.active_run_id) {
          setConflictInfo({
            active_run_id: data.active_run_id,
            stream_url:
              data.stream_url || API_ENDPOINTS.AIOPS.AL_BENCHMARK_RUN_STREAM(data.active_run_id),
            status_url:
              data.status_url || API_ENDPOINTS.AIOPS.AL_BENCHMARK_RUN_STATUS(data.active_run_id, 0),
            message: t('ops:aiops_core.benchmark_in_progress'),
          })
        } else {
          setConflictInfo(null)
        }
      } else if (data.status === 'RUNNING' && data.active_run_id) {
        attachToStream(data.active_run_id, data.stream_url)
      } else {
        setResult(null)
      }
    } catch (err: any) {
      if (!mountedRef.current) return
      toast.error(
        extractApiErrorMessage(
          err,
          t('ops:aiops_core.benchmark_load_error')
        )
      )
    } finally {
      if (mountedRef.current) setInitialLoading(false)
    }
  }, [attachToStream, t, toast])

  useEffect(() => {
    fetchLatest()
  }, [fetchLatest])

  const triggerBenchmark = useCallback(
    async (payload: ALBenchmarkRunRequest) => {
      setSubmitting(true)
      setLiveError(null)
      try {
        const res = await AiopsService.runOrLoadAlBenchmark(payload)
        if (!mountedRef.current) return

        if (res.source === 'cached' && res.status === 'COMPLETED') {
          stopLiveListeners()
          setIsLiveMode(false)
          setActiveRunId(null)
          setConflictInfo(null)
          setStatus('COMPLETED')
          setResult(res)
          toast.success(t('ops:aiops_core.benchmark_loaded_cached'))
          return
        }

        const runId = res.run_id || res.active_run_id
        if (runId) {
          attachToStream(runId, res.stream_url)
        }
      } catch (err: any) {
        if (!mountedRef.current) return
        if (err?.response?.status === 409) {
          const detail = err.response?.data?.detail || {}
          const activeId = detail.active_run_id
          if (activeId) {
            const info: ALBenchmarkConflictInfo = {
              active_run_id: activeId,
              stream_url: detail.stream_url || API_ENDPOINTS.AIOPS.AL_BENCHMARK_RUN_STREAM(activeId),
              status_url: detail.status_url || API_ENDPOINTS.AIOPS.AL_BENCHMARK_RUN_STATUS(activeId, 0),
              message:
                detail.message ||
                t('ops:aiops_core.benchmark_conflict'),
            }
            setConflictInfo(info)
            toast.warning(info.message)
            return
          }
        }
        toast.error(
          extractApiErrorMessage(
            err,
            t('ops:aiops_core.benchmark_run_error')
          )
        )
      } finally {
        if (mountedRef.current) setSubmitting(false)
      }
    },
    [attachToStream, stopLiveListeners, t, toast]
  )

  return {
    initialLoading,
    submitting,
    status,
    result,
    isLiveMode,
    activeRunId,
    progressPct,
    currentStep,
    livePhases,
    rawLogs,
    liveError,
    isPollingFallback,
    conflictInfo,
    fetchLatest,
    triggerBenchmark,
    attachToRun: attachToStream,
    clearRawLogs: () => setRawLogs([]),
  }
}
