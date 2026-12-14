import { useState, useEffect, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ShieldCheck,
  ClockCounterClockwise,
  ArrowLeft,
  CircleNotch,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { useTranslation } from 'react-i18next'
import { revalidationService } from '@/api/services/revalidation.service'
import { PageHeader } from '@shared/ui'
import { resolveImageUrl } from '@/features/product/utils/signUrlHelpers'
import { RevalidationComparisonCard } from './components/RevalidationComparisonCard'

type ImageViewMode = 'crop' | 'context'
type RevalDecision = 'STILL_ACTIVE' | 'CHANGED' | 'REMOVED' | 'CANNOT_VERIFY'

interface RevalQueueItem {
  id: string
  evidenceId: string
  taskId: string
  signCode: string
  signName: string
  address: string
  histCropUrl: string
  histContextUrl: string
  histDate: string
  newMediaUrl: string
  newDate: string
  surveyorNote?: string
  status: 'Pending' | 'Voted'
}

function mapQueueItem(raw: any): RevalQueueItem {
  const vs = raw.verifiedSign || {}
  const ev = raw.evidence || {}
  const task = raw.task || {}
  const signCode = vs.signCode || vs.sign_code || task.signCode || task.sign_code || 'QCVN'
  const signName = vs.nameVi || vs.name_vi || vs.nameEn || vs.name_en || signCode

  const rawCrop = vs.signCropUrl || vs.sign_crop_url
  const rawContext = vs.actualFrameUrl || vs.frameUrl || vs.bestFrameUrl || rawCrop
  const rawNew = ev.mediaUrl || ev.media_url

  const lat = ev.latitude ?? vs.latitude ?? task.latitude
  const lng = ev.longitude ?? vs.longitude ?? task.longitude
  const address =
    vs.displayAddress ||
    vs.roadName ||
    task.displayAddress ||
    task.roadName ||
    (lat != null && lng != null ? `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}` : '—')

  return {
    id: ev.id || raw.id || task.id,
    evidenceId: ev.id || raw.evidenceId || raw.id,
    taskId: task.id || ev.taskId || raw.taskId || '',
    signCode,
    signName,
    address,
    histCropUrl: resolveImageUrl(rawCrop, signCode),
    histContextUrl: resolveImageUrl(rawContext, signCode),
    histDate: vs.lastVerifiedAt || vs.createdAt || '',
    newMediaUrl: resolveImageUrl(rawNew, signCode),
    newDate: ev.capturedAt || ev.createdAt || '',
    surveyorNote: ev.note || task.reason || '',
    status: 'Pending',
  }
}

export function RevalidationReviewPage() {
  const { t } = useTranslation('common')
  const { isDark } = useTheme()
  const toast = useToast()
  const [searchParams] = useSearchParams()

  const taskIdParam = searchParams.get('taskId') || undefined
  const questClaimIdParam = searchParams.get('questClaimId') || undefined

  const [items, setItems] = useState<RevalQueueItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [histView, setHistView] = useState<ImageViewMode>('crop')
  const [histImgError, setHistImgError] = useState(false)
  const [newImgError, setNewImgError] = useState(false)

  const loadQueue = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await revalidationService.getEvidenceQueue({
        page: 1,
        pageSize: 20,
        taskId: taskIdParam,
      })
      setItems((res.items || []).map(mapQueueItem))
      setCurrentIndex(0)
    } catch (err) {
      console.warn('[RevalidationReviewPage] Failed to load evidence queue:', err)
      setItems([])
    } finally {
      setIsLoading(false)
    }
  }, [taskIdParam])

  useEffect(() => {
    void loadQueue()
  }, [loadQueue])

  const currentItem = items[currentIndex] || null

  useEffect(() => {
    setHistImgError(false)
    setNewImgError(false)
  }, [currentItem?.id, histView])

  const getToggleTabClass = (active: boolean) => {
    if (active) {
      return isDark
        ? 'bg-[#00c4de] text-black font-black shadow-xs'
        : 'bg-[#007b8b] text-white font-black shadow-xs'
    }
    return 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
  }

  const handleRevalDecision = useCallback(
    async (action: 'confirm' | 'update' | 'retire' | 'unclear') => {
      if (!currentItem || isSubmitting) return

      const decisionMap: Record<typeof action, RevalDecision> = {
        confirm: 'STILL_ACTIVE',
        update: 'CHANGED',
        retire: 'REMOVED',
        unclear: 'CANNOT_VERIFY',
      }

      setIsSubmitting(true)
      try {
        await revalidationService.voteOnEvidence(currentItem.evidenceId, {
          decision: decisionMap[action],
          questClaimId: questClaimIdParam,
        })

        toast.success(
          t('reviewer.reval_toast_voted', {
            code: currentItem.signCode,
          })
        )

        setItems((prev) => prev.filter((item) => item.id !== currentItem.id))
        setCurrentIndex((idx) => Math.max(0, Math.min(idx, items.length - 2)))
      } catch (err: any) {
        toast.error(err?.message || t('reviewer.reval_toast_error'))
      } finally {
        setIsSubmitting(false)
      }
    },
    [currentItem, isSubmitting, questClaimIdParam, items.length, t, toast]
  )

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return
      if (!currentItem || isSubmitting) return
      if (e.key === '1') {
        e.preventDefault()
        void handleRevalDecision('confirm')
      } else if (e.key === '2') {
        e.preventDefault()
        void handleRevalDecision('update')
      } else if (e.key === '3') {
        e.preventDefault()
        void handleRevalDecision('retire')
      } else if (e.key === '4') {
        e.preventDefault()
        void handleRevalDecision('unclear')
      } else if (e.key === 'ArrowRight' && currentIndex < items.length - 1) {
        setCurrentIndex((i) => i + 1)
      } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
        setCurrentIndex((i) => i - 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentItem, isSubmitting, currentIndex, items.length, handleRevalDecision])

  const historicalSrc = currentItem
    ? histView === 'crop'
      ? currentItem.histCropUrl
      : currentItem.histContextUrl
    : ''

  return (
    <div className="min-h-screen pb-12 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        <PageHeader
          title={
            <span className="inline-flex items-center gap-3 flex-wrap">
              <Link
                to="/review/bounty?tab=claimed"
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold tracking-normal transition-colors ${
                  isDark
                    ? 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-200'
                    : 'bg-white hover:bg-gray-50 border-gray-200 text-gray-700 shadow-xs'
                }`}
              >
                <ArrowLeft size={15} weight="bold" />
                <span>{t('reviewer.bounty.btn_back')}</span>
              </Link>
              <span>{t('reviewer.reval_page_title')}</span>
            </span>
          }
          actions={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadQueue()}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  isDark
                    ? 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-300'
                    : 'bg-white hover:bg-gray-100 border-gray-200 text-gray-700 shadow-xs'
                }`}
              >
                <ClockCounterClockwise size={15} />
                <span>{t('reviewer.btn_refresh_queue')}</span>
              </button>
            </div>
          }
        />

        {isLoading ? (
          <div className="p-16 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#071317] flex flex-col items-center justify-center gap-3">
            <CircleNotch size={32} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
            <span className="text-sm font-semibold text-gray-500">
              {t('reviewer.loading_reval_queue')}
            </span>
          </div>
        ) : !currentItem ? (
          <div className="p-16 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#071317] text-center space-y-4">
            <ShieldCheck size={36} className="mx-auto text-emerald-500" weight="duotone" />
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              {t('reviewer.reval_queue_empty')}
            </h3>
            <div className="flex justify-center gap-3">
              <Link
                to="/review/bounty"
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black"
              >
                {t('reviewer.btn_back_bounty')}
              </Link>
            </div>
          </div>
        ) : (
          <RevalidationComparisonCard
            currentItem={currentItem}
            currentIndex={currentIndex}
            totalItems={items.length}
            histView={histView}
            historicalSrc={historicalSrc}
            histImgError={histImgError}
            newImgError={newImgError}
            isSubmitting={isSubmitting}
            getToggleTabClass={getToggleTabClass}
            onChangeHistView={setHistView}
            onHistImgError={() => setHistImgError(true)}
            onNewImgError={() => setNewImgError(true)}
            onPrev={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            onNext={() => setCurrentIndex((i) => Math.min(items.length - 1, i + 1))}
            onDecision={(action) => void handleRevalDecision(action)}
          />
        )}
      </div>
    </div>
  )
}
