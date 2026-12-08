import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useParams, useSearchParams, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowsLeftRight } from '@phosphor-icons/react'
import { useToast } from '@/context/ToastContext'
import CustomSelect, { type OptionItem } from '@/components/common/CustomSelect'
import { ModalPortal } from '@/components/common/ModalPortal'
import {
  AiopsService,
  type ModelVersionItem,
  type EvaluationMetricsResponse,
  type ClassifierEvaluationBreakdownResponse,
  type ClassifierEvaluationSamplesResponse,
  type ClassifierSupportDiffResponse,
  type ClassEvaluationDeltaItem,
} from '@/api/services/aiops.service'
import { catalogService } from '@/api/services/catalog.service'
import { OverallMetricsDiffStrip } from './components/lifecycle/OverallMetricsDiffStrip'
import { ClassDeltaDivergingChart } from './components/lifecycle/ClassDeltaDivergingChart'
import {
  ConfusionDiffHeatmap,
  type ConfusionCellSelection,
} from './components/lifecycle/ConfusionDiffHeatmap'
import {
  EvaluationSamplesInspector,
  type SampleChangeTypeFilter,
} from './components/lifecycle/EvaluationSamplesInspector'
import { SupportSetDiffPanel } from './components/lifecycle/SupportSetDiffPanel'

type DetailTab = 'evaluation' | 'support'
type EvalSplit = 'TEST' | 'VAL'

function extractErrorMessage(err: any, fallback: string): string {
  const detail = err?.response?.data?.detail
  if (typeof detail === 'string' && detail.trim()) {
    return detail.trim()
  }
  const msg = err?.message
  if (typeof msg === 'string' && msg.trim() && !msg.trim().startsWith('<')) {
    return msg.trim()
  }
  return fallback
}

export default function ClassifierVersionDetailPage() {
  const { t, i18n } = useTranslation('ops')
  const { versionId } = useParams<{ versionId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const toastRef = useRef(toast)
  toastRef.current = toast

  const basePortalRoute = location.pathname.startsWith('/aiops') ? '/aiops' : '/mlops'
  const baseVersionRoute = `${basePortalRoute}/classifier/versions`

  const parsedVersionId = Number(versionId)
  const isValidVersionId = Number.isInteger(parsedVersionId) && parsedVersionId > 0

  // URL-synced state
  const tabParam = searchParams.get('tab') === 'support' ? 'support' : 'evaluation'
  const splitParam: EvalSplit = searchParams.get('split')?.toUpperCase() === 'VAL' ? 'VAL' : 'TEST'
  const compareToRaw = searchParams.get('compareTo')
  const compareToId =
    compareToRaw && Number.isInteger(Number(compareToRaw)) && Number(compareToRaw) !== parsedVersionId
      ? Number(compareToRaw)
      : undefined

  // Version & Metadata State
  const [versions, setVersions] = useState<ModelVersionItem[]>([])
  const [evalMeta, setEvalMeta] = useState<EvaluationMetricsResponse | null>(null)
  const [metaLoading, setMetaLoading] = useState(true)

  // Breakdown State
  const [breakdown, setBreakdown] = useState<ClassifierEvaluationBreakdownResponse | null>(null)
  const [breakdownLoading, setBreakdownLoading] = useState(false)

  // Support Diff State
  const [supportDiff, setSupportDiff] = useState<ClassifierSupportDiffResponse | null>(null)
  const [supportLoading, setSupportLoading] = useState(false)

  // Samples Inspector State
  const [samplesData, setSamplesData] = useState<ClassifierEvaluationSamplesResponse | null>(null)
  const [samplesLoading, setSamplesLoading] = useState(false)
  const [signNameByCode, setSignNameByCode] = useState<Record<string, string>>({})

  const [changeType, setChangeType] = useState<SampleChangeTypeFilter>('improved')
  const [trueClassFilter, setTrueClassFilter] = useState<{ classIndex: number; label: string } | null>(null)
  const [predClassFilter, setPredClassFilter] = useState<{ classIndex: number; label: string } | null>(null)
  const [samplePage, setSamplePage] = useState(1)
  const [samplePageSize, setSamplePageSize] = useState(12)
  const userPickedFilterRef = useRef(false)
  const samplesSectionRef = useRef<HTMLDivElement | null>(null)
  const metaReqIdRef = useRef(0)
  const breakdownReqIdRef = useRef(0)
  const supportReqIdRef = useRef(0)
  const samplesReqIdRef = useRef(0)

  // Deploy confirmation state
  const [isDeploying, setIsDeploying] = useState(false)
  const [showDeployConfirm, setShowDeployConfirm] = useState(false)

  useEffect(() => {
    if (!isValidVersionId) {
      toastRef.current.error(
        t('ops:aiops_core.cv_invalid_version_msg'),
        t('ops:aiops_core.cv_invalid_version_title')
      )
    }
  }, [isValidVersionId, t])

  useEffect(() => {
    userPickedFilterRef.current = false
    setTrueClassFilter(null)
    setPredClassFilter(null)
    setChangeType('improved')
    setSamplePage(1)
  }, [parsedVersionId])

  const updateUrlParams = useCallback(
    (updates: { tab?: DetailTab; split?: EvalSplit; compareTo?: number | null }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (updates.tab) next.set('tab', updates.tab)
          if (updates.split) next.set('split', updates.split)
          if (updates.compareTo !== undefined) {
            if (updates.compareTo === null) {
              next.delete('compareTo')
            } else {
              next.set('compareTo', String(updates.compareTo))
            }
          }
          return next
        },
        { replace: true }
      )
    },
    [setSearchParams]
  )

  // Fetch versions list + target evaluation metadata
  const fetchVersionMeta = useCallback(async () => {
    if (!isValidVersionId) {
      setMetaLoading(false)
      return
    }
    const reqId = ++metaReqIdRef.current
    setMetaLoading(true)
    try {
      const [versionsResult, evaluationResult] = await Promise.allSettled([
        AiopsService.getClassifierVersions(),
        AiopsService.getClassifierEvaluation(parsedVersionId),
      ])
      if (reqId !== metaReqIdRef.current) return

      if (versionsResult.status === 'fulfilled') {
        setVersions(versionsResult.value)
        if (versionsResult.value.length < 2) {
          toastRef.current.info(
            t('ops:aiops_core.cv_need_two_versions_msg'),
            t('ops:aiops_core.cv_need_two_versions_title')
          )
        }
      }

      if (evaluationResult.status === 'fulfilled') {
        setEvalMeta(evaluationResult.value)
      } else {
        setEvalMeta(null)
        const err = evaluationResult.reason
        toastRef.current.error(
          extractErrorMessage(err, t('ops:aiops_core.cv_load_version_error')),
          t('ops:aiops_core.cv_load_error_title'),
          6000,
          { label: t('ops:aiops_core.retry'), onClick: () => fetchVersionMeta() }
        )
      }

      if (versionsResult.status === 'rejected' && evaluationResult.status === 'fulfilled') {
        toastRef.current.error(
          extractErrorMessage(versionsResult.reason, t('ops:aiops_core.cv_load_versions_error')),
          t('ops:aiops_core.cv_load_error_title'),
          6000,
          { label: t('ops:aiops_core.retry'), onClick: () => fetchVersionMeta() }
        )
      }
    } finally {
      if (reqId === metaReqIdRef.current) {
        setMetaLoading(false)
      }
    }
  }, [isValidVersionId, parsedVersionId, t])

  useEffect(() => {
    fetchVersionMeta()
  }, [fetchVersionMeta])

  const currentVersion = useMemo(
    () => versions.find((v) => v.id === parsedVersionId) || null,
    [versions, parsedVersionId]
  )

  const otherVersions = useMemo(
    () => versions.filter((v) => v.id !== parsedVersionId),
    [versions, parsedVersionId]
  )

  const canCompare = otherVersions.length > 0

  const effectiveCompareToId = useMemo(() => {
    if (!canCompare) return undefined
    if (compareToId && otherVersions.some((v) => v.id === compareToId)) {
      return compareToId
    }
    const activeOther = otherVersions.find((v) => v.is_active)
    return activeOther ? activeOther.id : otherVersions[0]?.id
  }, [canCompare, compareToId, otherVersions])

  const targetSelectOptions: OptionItem[] = useMemo(
    () =>
      versions.map((v) => ({
        value: String(v.id),
        label: v.version_tag,
      })),
    [versions]
  )

  const compareSelectOptions: OptionItem[] = useMemo(
    () =>
      otherVersions.map((v) => ({
        value: String(v.id),
        label: v.is_active
          ? t('ops:aiops_core.cv_version_active_suffix', { tag: v.version_tag })
          : v.version_tag,
      })),
    [otherVersions, t]
  )

  // Fetch Breakdown
  const fetchBreakdown = useCallback(async () => {
    if (!isValidVersionId || !canCompare) return
    const reqId = ++breakdownReqIdRef.current
    setBreakdownLoading(true)
    try {
      const res = await AiopsService.getClassifierEvaluationBreakdown(
        parsedVersionId,
        effectiveCompareToId,
        splitParam
      )
      if (reqId !== breakdownReqIdRef.current) return
      setBreakdown(res)
    } catch (err: any) {
      if (reqId !== breakdownReqIdRef.current) return
      setBreakdown(null)
      toastRef.current.error(
        extractErrorMessage(err, t('ops:aiops_core.cv_load_breakdown_error')),
        t('ops:aiops_core.cv_breakdown_title'),
        6000,
        { label: t('ops:aiops_core.retry'), onClick: () => fetchBreakdown() }
      )
    } finally {
      if (reqId === breakdownReqIdRef.current) {
        setBreakdownLoading(false)
      }
    }
  }, [isValidVersionId, canCompare, parsedVersionId, effectiveCompareToId, splitParam, t])

  useEffect(() => {
    if (!metaLoading && canCompare) {
      fetchBreakdown()
    }
  }, [metaLoading, canCompare, fetchBreakdown])

  // Fetch Support Diff when Support tab is opened
  const fetchSupportDiff = useCallback(async () => {
    if (!isValidVersionId || !canCompare) return
    const reqId = ++supportReqIdRef.current
    setSupportLoading(true)
    try {
      const res = await AiopsService.getClassifierSupportDiff(parsedVersionId, effectiveCompareToId)
      if (reqId !== supportReqIdRef.current) return
      setSupportDiff(res)
    } catch (err: any) {
      if (reqId !== supportReqIdRef.current) return
      setSupportDiff(null)
      toastRef.current.error(
        extractErrorMessage(err, t('ops:aiops_core.cv_load_support_error')),
        t('ops:aiops_core.cv_support_set_title'),
        6000,
        { label: t('ops:aiops_core.retry'), onClick: () => fetchSupportDiff() }
      )
    } finally {
      if (reqId === supportReqIdRef.current) {
        setSupportLoading(false)
      }
    }
  }, [isValidVersionId, canCompare, parsedVersionId, effectiveCompareToId, t])

  useEffect(() => {
    if (!metaLoading && canCompare && tabParam === 'support') {
      fetchSupportDiff()
    }
  }, [metaLoading, canCompare, tabParam, fetchSupportDiff])

  // Fetch Samples
  const fetchSamples = useCallback(async () => {
    if (!isValidVersionId || !canCompare) return
    const reqId = ++samplesReqIdRef.current
    setSamplesLoading(true)
    try {
      const res = await AiopsService.getClassifierEvaluationSamples(parsedVersionId, {
        compare_to: effectiveCompareToId,
        split: splitParam,
        change_type: changeType,
        true_class_index: trueClassFilter?.classIndex,
        pred_class_index: predClassFilter?.classIndex,
        limit: samplePageSize,
        offset: (samplePage - 1) * samplePageSize,
      })
      if (reqId !== samplesReqIdRef.current) return
      setSamplesData(res)

      if (
        !userPickedFilterRef.current &&
        changeType === 'improved' &&
        res.summary.improved_count === 0 &&
        res.summary.regressed_count > 0
      ) {
        userPickedFilterRef.current = true
        setChangeType('regressed')
        setSamplePage(1)
      }
    } catch (err: any) {
      if (reqId !== samplesReqIdRef.current) return
      setSamplesData(null)
      toastRef.current.error(
        extractErrorMessage(err, t('ops:aiops_core.cv_load_samples_error')),
        t('ops:aiops_core.cv_eval_samples_title'),
        6000,
        { label: t('ops:aiops_core.retry'), onClick: () => fetchSamples() }
      )
    } finally {
      if (reqId === samplesReqIdRef.current) {
        setSamplesLoading(false)
      }
    }
  }, [
    isValidVersionId,
    canCompare,
    parsedVersionId,
    effectiveCompareToId,
    splitParam,
    changeType,
    trueClassFilter,
    predClassFilter,
    samplePageSize,
    samplePage,
    t,
  ])

  useEffect(() => {
    if (!metaLoading && canCompare) {
      fetchSamples()
    }
  }, [metaLoading, canCompare, fetchSamples])

  // Fetch Catalog sign names (nameVi / nameEn) for Eval Samples display
  useEffect(() => {
    let active = true
    catalogService
      .getAllSignTypes()
      .then((res) => {
        if (!active || !Array.isArray(res?.items)) return
        const map: Record<string, string> = {}
        for (const item of res.items) {
          const code = item.signCode?.trim().toUpperCase()
          const name = i18n.language?.startsWith('en')
            ? item.nameEn?.trim() || item.nameVi?.trim()
            : item.nameVi?.trim() || item.nameEn?.trim()
          if (code && name) {
            map[code] = name
          }
        }
        setSignNameByCode(map)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [i18n.language])

  const scrollToSamplesIfNeeded = () => {
    const el = samplesSectionRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.top > window.innerHeight - 100 || rect.top < 0) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const handleSelectChartClass = (
    item: ClassEvaluationDeltaItem,
    nextChangeType: 'improved' | 'regressed'
  ) => {
    userPickedFilterRef.current = true
    setTrueClassFilter({
      classIndex: item.class_index,
      label: `${item.sign_code} - ${item.class_name}`,
    })
    setPredClassFilter(null)
    setChangeType(nextChangeType)
    setSamplePage(1)
    scrollToSamplesIfNeeded()
  }

  const handleSelectHeatmapCell = (selection: ConfusionCellSelection) => {
    userPickedFilterRef.current = true
    setTrueClassFilter({
      classIndex: selection.trueClassIndex,
      label: selection.trueSignCode,
    })
    if (selection.predClassIndex !== undefined && selection.predSignCode) {
      setPredClassFilter({
        classIndex: selection.predClassIndex,
        label: selection.predSignCode,
      })
    } else {
      setPredClassFilter(null)
    }
    setChangeType(selection.changeType)
    setSamplePage(1)
    scrollToSamplesIfNeeded()
  }

  const handleClearAllFilters = () => {
    userPickedFilterRef.current = true
    setTrueClassFilter(null)
    setPredClassFilter(null)
    setChangeType('all')
    setSamplePage(1)
  }

  const navigateToVersion = (nextVersionId: number, nextCompareToId?: number) => {
    const nextParams = new URLSearchParams(searchParams)
    if (nextCompareToId !== undefined && nextCompareToId !== nextVersionId) {
      nextParams.set('compareTo', String(nextCompareToId))
    } else {
      nextParams.delete('compareTo')
    }
    userPickedFilterRef.current = false
    setTrueClassFilter(null)
    setPredClassFilter(null)
    setChangeType('improved')
    setSamplePage(1)
    const query = nextParams.toString()
    navigate(`${baseVersionRoute}/${nextVersionId}${query ? `?${query}` : ''}`)
  }

  const handleTargetVersionChange = (val: string) => {
    const nextId = Number(val)
    if (!Number.isInteger(nextId) || nextId <= 0 || nextId === parsedVersionId) return
    const nextCompare = nextId === effectiveCompareToId ? parsedVersionId : effectiveCompareToId
    navigateToVersion(nextId, nextCompare)
  }

  const handleSwapComparison = () => {
    if (!canCompare || effectiveCompareToId === undefined || effectiveCompareToId === parsedVersionId) {
      return
    }
    navigateToVersion(effectiveCompareToId, parsedVersionId)
  }

  const handleCompareChange = (val: string) => {
    const nextId = Number(val)
    userPickedFilterRef.current = false
    setTrueClassFilter(null)
    setPredClassFilter(null)
    setChangeType('improved')
    setSamplePage(1)
    updateUrlParams({ compareTo: nextId })
  }

  const handleSplitChange = (nextSplit: EvalSplit) => {
    if (nextSplit === splitParam) return
    userPickedFilterRef.current = false
    setTrueClassFilter(null)
    setPredClassFilter(null)
    setChangeType('improved')
    setSamplePage(1)
    updateUrlParams({ split: nextSplit })
  }

  const top1DeltaItem = breakdown?.overall_items?.find((x) => x.key === 'top1_accuracy')
  const isAccuracyDegraded = Boolean(top1DeltaItem && top1DeltaItem.delta < 0)

  const executeDeploy = async () => {
    if (!isValidVersionId) return
    setIsDeploying(true)
    try {
      const res = await AiopsService.deployClassifier(parsedVersionId)
      toastRef.current.success(
        res.message || t('ops:aiops_core.cv_deploy_success', { tag: res.version_tag }),
        t('ops:aiops_core.cv_deploy_title')
      )
      setShowDeployConfirm(false)
      await fetchVersionMeta()
    } catch (err: any) {
      toastRef.current.error(
        extractErrorMessage(err, t('ops:aiops_core.cv_deploy_error')),
        t('ops:aiops_core.cv_deploy_error_title')
      )
    } finally {
      setIsDeploying(false)
    }
  }

  const hasVersionData = Boolean(evalMeta || currentVersion)
  const isActiveVersion = Boolean(evalMeta?.is_active ?? currentVersion?.is_active)
  const displayTag =
    evalMeta?.version_tag ||
    currentVersion?.version_tag ||
    (isValidVersionId
      ? t('ops:aiops_core.cv_version_number', { id: parsedVersionId })
      : t('ops:aiops_core.cv_classifier_version'))
  const displayCreatedAt = evalMeta?.created_at || currentVersion?.created_at

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4 w-full text-left">
      {/* Unified Summary Card: Header + Metrics + Tabs */}
      <div className="rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs overflow-hidden">
        {/* Top Row: Version Title & Controls */}
        <div className="px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-gray-100 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate(`${basePortalRoute}?tab=versions`)}
              className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-mono font-bold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
            >
              ← {t('ops:aiops_core.cv_back')}
            </button>

            {targetSelectOptions.length > 0 ? (
              <CustomSelect
                options={targetSelectOptions}
                value={String(parsedVersionId)}
                onChange={handleTargetVersionChange}
                placeholder={displayTag}
                size="sm"
                direction="down"
                portal
                className="w-48 sm:w-56"
                buttonClassName="font-mono font-bold text-gray-900 dark:text-white"
              />
            ) : (
              <h1 className="text-base sm:text-lg font-extrabold font-mono text-gray-900 dark:text-white truncate">
                {displayTag}
              </h1>
            )}

            {!metaLoading && hasVersionData && (
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                  isActiveVersion
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                    : 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-white/10'
                }`}
              >
                {isActiveVersion ? t('ops:aiops_core.cv_status_active') : t('ops:aiops_core.cv_status_archived')}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canCompare && effectiveCompareToId !== undefined && (
              <>
                <button
                  type="button"
                  onClick={handleSwapComparison}
                  title={t('ops:aiops_core.cv_swap_title')}
                  aria-label={t('ops:aiops_core.cv_swap_aria')}
                  className="p-1.5 rounded-xl border border-gray-200/80 dark:border-white/10 bg-white dark:bg-[#071317] hover:bg-gray-50 dark:hover:bg-white/5 hover:border-[#00c4de]/50 text-gray-600 dark:text-gray-300 hover:text-[#007b8b] dark:hover:text-[#00c4de] transition-colors shadow-2xs cursor-pointer"
                >
                  <ArrowsLeftRight size={15} weight="bold" />
                </button>

                <CustomSelect
                  options={compareSelectOptions}
                  value={String(effectiveCompareToId)}
                  onChange={handleCompareChange}
                  prefixLabel={t('ops:aiops_core.cv_baseline_prefix')}
                  size="sm"
                  direction="down"
                  portal
                  className="w-52 sm:w-60"
                />
              </>
            )}

            <div className="inline-flex items-center p-0.5 rounded-lg bg-gray-100 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 text-xs font-mono">
              {(['TEST', 'VAL'] as const).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => handleSplitChange(sp)}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    splitParam === sp
                      ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] font-bold shadow-2xs'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  {sp}
                </button>
              ))}
            </div>

            {!metaLoading && hasVersionData && !isActiveVersion && (
              <button
                type="button"
                disabled={isDeploying}
                onClick={() => setShowDeployConfirm(true)}
                className="px-4 py-1.5 rounded-lg bg-[#007b8b] hover:bg-[#006876] text-white text-xs font-mono font-bold transition-colors shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isDeploying ? t('ops:aiops_core.cv_deploying') : t('ops:aiops_core.cv_deploy_btn')}
              </button>
            )}
          </div>
        </div>

        {/* Middle Row: 4-Column Divided Overall Metrics (renders '-' boilerplate when no data) */}
        <OverallMetricsDiffStrip
          items={breakdown?.overall_items || []}
          loading={metaLoading || breakdownLoading}
        />

        {/* Bottom Bar: Mode Switcher */}
        <div className="px-4 sm:px-5 py-2.5 bg-gray-50/70 dark:bg-[#061115] border-t border-gray-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 text-xs font-mono">
            <button
              type="button"
              onClick={() => updateUrlParams({ tab: 'evaluation' })}
              className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                tabParam === 'evaluation'
                  ? 'bg-white dark:bg-[#0A171C] text-gray-900 dark:text-white font-bold shadow-2xs border border-gray-200/80 dark:border-white/10'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              {t('ops:aiops_core.cv_tab_evaluation')}
            </button>
            <button
              type="button"
              onClick={() => updateUrlParams({ tab: 'support' })}
              className={`px-3 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                tabParam === 'support'
                  ? 'bg-white dark:bg-[#0A171C] text-gray-900 dark:text-white font-bold shadow-2xs border border-gray-200/80 dark:border-white/10'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <span>{t('ops:aiops_core.cv_support_set_title')}</span>
              {supportDiff && (
                <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-gray-200/70 dark:bg-white/10 text-gray-600 dark:text-gray-300">
                  {supportDiff.affected_classes_count}
                </span>
              )}
            </button>
          </div>

          {displayCreatedAt && (
            <span className="text-[11px] font-mono text-gray-400">
              {new Date(displayCreatedAt).toLocaleString(
                i18n.language?.startsWith('en') ? 'en-US' : 'vi-VN'
              )}
            </span>
          )}
        </div>
      </div>

      {/* Tab 1: Evaluation Charts & Test Samples (shows skeleton boilerplate while loading, No data on failure) */}
      {tabParam === 'evaluation' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            <div className="xl:col-span-5 flex flex-col">
              <ClassDeltaDivergingChart
                classDeltas={breakdown?.class_deltas || []}
                loading={metaLoading || breakdownLoading}
                selectedClassIndex={
                  !predClassFilter ? trueClassFilter?.classIndex : undefined
                }
                onSelectClass={handleSelectChartClass}
              />
            </div>
            <div className="xl:col-span-7 flex flex-col">
              <ConfusionDiffHeatmap
                confusionDiffs={breakdown?.confusion_diffs || []}
                classDeltas={breakdown?.class_deltas || []}
                loading={metaLoading || breakdownLoading}
                selectedCell={
                  trueClassFilter
                    ? {
                        trueClassIndex: trueClassFilter.classIndex,
                        predClassIndex: predClassFilter?.classIndex,
                      }
                    : null
                }
                onSelectCell={handleSelectHeatmapCell}
              />
            </div>
          </div>

          <div ref={samplesSectionRef}>
            <EvaluationSamplesInspector
              data={samplesData}
              loading={metaLoading || samplesLoading}
              signNameByCode={signNameByCode}
              changeType={changeType}
              onChangeType={(next) => {
                userPickedFilterRef.current = true
                setChangeType(next)
                setSamplePage(1)
              }}
              trueClassFilter={trueClassFilter}
              predClassFilter={predClassFilter}
              onClearTrueClass={() => {
                userPickedFilterRef.current = true
                setTrueClassFilter(null)
                setSamplePage(1)
              }}
              onClearPredClass={() => {
                userPickedFilterRef.current = true
                setPredClassFilter(null)
                setSamplePage(1)
              }}
              onClearAllFilters={handleClearAllFilters}
              page={samplePage}
              pageSize={samplePageSize}
              onPageChange={setSamplePage}
              onPageSizeChange={setSamplePageSize}
            />
          </div>
        </div>
      )}

      {/* Tab 2: Support Set Diff */}
      {tabParam === 'support' && (
        <SupportSetDiffPanel
          data={supportDiff}
          loading={metaLoading || supportLoading}
        />
      )}

      {/* Deploy Confirmation Modal */}
      {showDeployConfirm && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setShowDeployConfirm(false)}
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 rounded-xl shadow-2xl p-5 space-y-4 text-left font-mono"
            >
              <div>
                <span
                  className={`text-xs font-bold uppercase tracking-wider block ${
                    isAccuracyDegraded
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-gray-400'
                  }`}
                >
                  {isAccuracyDegraded
                    ? t('ops:aiops_core.cv_modal_degraded_badge')
                    : t('ops:aiops_core.cv_modal_confirm_badge')}
                </span>
                <h3 className="text-base font-bold text-gray-900 dark:text-white mt-1">
                  {t('ops:aiops_core.cv_modal_title', { tag: displayTag })}
                </h3>
              </div>

              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                {isAccuracyDegraded && top1DeltaItem
                  ? t('ops:aiops_core.cv_modal_degraded_desc', {
                      delta: top1DeltaItem.delta.toFixed(2),
                    })
                  : t('ops:aiops_core.cv_modal_confirm_desc', { tag: displayTag })}
              </p>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setShowDeployConfirm(false)}
                  disabled={isDeploying}
                  className="px-3.5 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer"
                >
                  {t('ops:aiops_core.cancel')}
                </button>
                <button
                  type="button"
                  onClick={executeDeploy}
                  disabled={isDeploying}
                  className={`px-4 py-1.5 rounded-lg text-white text-xs font-bold transition-colors cursor-pointer ${
                    isAccuracyDegraded
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-[#007b8b] hover:bg-[#006876]'
                  }`}
                >
                  {isDeploying ? t('ops:aiops_core.cv_deploying') : t('ops:aiops_core.cv_confirm_deploy_btn')}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  )
}
