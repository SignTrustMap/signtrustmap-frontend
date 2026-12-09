import { useState, useRef, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { createTileLayer } from '@shared/map'
import {
  MapTrifold,
  ListBullets,
  Camera,
  Coins,
  X,
  UploadSimple,
  MapPin,
  Check,
  MagnifyingGlass,
  Plus,
  CircleNotch,
  Copy,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import {
  revalidationService,
  type RevalidationTaskItem,
  type RevalidationEvidenceType,
} from '@/api/services/revalidation.service'
import { submissionsService } from '@/api/services/submissions.service'
import { catalogService, type BackendCatalogSignType } from '@/api/services/catalog.service'
import { DataFilterBar } from '@/components/common/DataFilterBar'
import { CustomSelect } from '@/components/common/CustomSelect'
import { PageHeader } from '@/components/common/PageHeader'
import { Modal } from '@/components/common/Modal'
import { extractImageFileMetadata } from './utils/imageExif'

const CATEGORY_FILTER_TO_CODE: Record<string, string> = {
  prohibitory: 'P',
  warning: 'W',
  mandatory: 'R',
  indication: 'I',
  supplementary: 'T',
}

function formatShortDate(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('vi-VN')
}

export default function SurveyRevalidationPage() {
  const { t } = useTranslation('common')
  const { isDark } = useTheme()
  const toast = useToast()

  const [tasks, setTasks] = useState<RevalidationTaskItem[]>([])
  const [submittedIds, setSubmittedIds] = useState<Set<string>>(new Set())
  const [isLoading, setIsLoading] = useState(true)
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map')
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [priorityFilter, setPriorityFilter] = useState('ALL')

  // Real stats from backend
  const [availableCount, setAvailableCount] = useState(0)
  const [totalCreditsEarned, setTotalCreditsEarned] = useState(0)

  // Selected Task, Evidences & Submission Modal State
  const [selectedTask, setSelectedTask] = useState<RevalidationTaskItem | null>(null)
  const [taskEvidences, setTaskEvidences] = useState<any[]>([])
  const [isLoadingEvidences, setIsLoadingEvidences] = useState(false)
  const [copiedCoords, setCopiedCoords] = useState(false)

  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false)
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null)
  const [evidencePreview, setEvidencePreview] = useState<string | null>(null)
  const [evidenceType, setEvidenceType] = useState<RevalidationEvidenceType>('STILL_ACTIVE')
  const [suggestedSignTypeId, setSuggestedSignTypeId] = useState<string>('')
  const [catalogSigns, setCatalogSigns] = useState<BackendCatalogSignType[]>([])
  const [evidenceLat, setEvidenceLat] = useState<number | undefined>(undefined)
  const [evidenceLng, setEvidenceLng] = useState<number | undefined>(undefined)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [oldImageView, setOldImageView] = useState<'crop' | 'context'>('crop')

  // Map references
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const markersGroupRef = useRef<L.LayerGroup | null>(null)
  const hasFitInitialBoundsRef = useRef(false)

  const loadTasks = async () => {
    setIsLoading(true)
    try {
      const [fetchedTasks, stats] = await Promise.all([
        revalidationService.getAllTasks({ pageSize: 100 }),
        submissionsService.getMyStats().catch(() => null),
      ])
      setTasks(fetchedTasks)
      setAvailableCount(stats?.revalidationAvailable ?? fetchedTasks.length)
      if (stats && typeof stats.creditScore === 'number') {
        setTotalCreditsEarned(stats.creditScore)
      }
      if (fetchedTasks.length > 0) {
        setSelectedTask((prev) => prev || fetchedTasks[0])
      }
    } catch (err) {
      console.warn('[SurveyRevalidationPage] Failed to load revalidation tasks:', err)
      setTasks([])
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadTasks()
    catalogService
      .getAllSignTypes({ isActive: true })
      .then((res) => setCatalogSigns(res?.items || []))
      .catch(() => setCatalogSigns([]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Fetch evidences whenever selectedTask changes (mirrors mobile RevalidationSignDetailsCard)
  useEffect(() => {
    if (!selectedTask?.id) {
      setTaskEvidences([])
      return
    }
    let active = true
    setIsLoadingEvidences(true)
    revalidationService
      .getTaskEvidences(selectedTask.id)
      .then((list) => {
        if (active) setTaskEvidences(list)
      })
      .finally(() => {
        if (active) setIsLoadingEvidences(false)
      })
    return () => {
      active = false
    }
  }, [selectedTask?.id])

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const q = searchQuery.trim().toLowerCase()
      const matchesSearch =
        !q ||
        task.code.toLowerCase().includes(q) ||
        task.name.toLowerCase().includes(q) ||
        (task.roadName || '').toLowerCase().includes(q)

      const catCode = CATEGORY_FILTER_TO_CODE[task.category] || task.code.charAt(0).toUpperCase()
      const matchesCategory = categoryFilter === 'ALL' || catCode === categoryFilter
      const matchesPriority =
        priorityFilter === 'ALL' || task.priority.toUpperCase() === priorityFilter.toUpperCase()

      return matchesSearch && matchesCategory && matchesPriority
    })
  }, [tasks, searchQuery, categoryFilter, priorityFilter])

  // Initialize Leaflet Map reliably after loading finishes and container is mounted
  useEffect(() => {
    if (viewMode !== 'map' || isLoading || filteredTasks.length === 0 || !mapContainerRef.current) {
      return
    }

    if (!mapInstanceRef.current) {
      const first = filteredTasks[0]
      const center: L.LatLngTuple =
        first && Number.isFinite(first.latitude) && Number.isFinite(first.longitude)
          ? [first.latitude, first.longitude]
          : [10.7769, 106.6955]

      const map = L.map(mapContainerRef.current, {
        center,
        zoom: 13,
        zoomControl: true,
        attributionControl: false,
      })

      createTileLayer('osm', { isDark }).addTo(map)
      markersGroupRef.current = L.layerGroup().addTo(map)
      mapInstanceRef.current = map

      setTimeout(() => {
        map.invalidateSize()
      }, 80)
    }
  }, [viewMode, isDark, isLoading, filteredTasks])

  // Clean up map only when switching away from map view or unmounting
  useEffect(() => {
    if (viewMode !== 'map' && mapInstanceRef.current) {
      mapInstanceRef.current.remove()
      mapInstanceRef.current = null
      markersGroupRef.current = null
      hasFitInitialBoundsRef.current = false
    }
  }, [viewMode])

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
        markersGroupRef.current = null
      }
    }
  }, [])

  // Update Map Markers
  useEffect(() => {
    if (viewMode !== 'map' || !mapInstanceRef.current || !markersGroupRef.current) return

    markersGroupRef.current.clearLayers()

    const bounds: [number, number][] = []
    filteredTasks.forEach((task) => {
      if (!Number.isFinite(task.latitude) || !Number.isFinite(task.longitude)) return
      const isUrgent = task.priority === 'URGENT'
      const isHigh = task.priority === 'HIGH'
      const isSelected = selectedTask?.id === task.id
      const catCode = CATEGORY_FILTER_TO_CODE[task.category] || task.code.charAt(0).toUpperCase() || '?'

      const markerHtml = `
        <div style="
          width: ${isSelected ? '40px' : '34px'};
          height: ${isSelected ? '40px' : '34px'};
          border-radius: 50%;
          background: ${isUrgent ? '#ef4444' : isHigh ? '#f59e0b' : '#007b8b'};
          color: #fff;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 800;
          font-size: 11px;
          box-shadow: 0 4px 10px rgba(0,0,0,0.35);
          border: ${isSelected ? '3px solid #00c4de' : '2px solid #ffffff'};
          cursor: pointer;
        ">
          ${catCode}
        </div>
      `

      const size = isSelected ? 40 : 34
      const customIcon = L.divIcon({
        className: 'reval-custom-marker',
        html: markerHtml,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      })

      const marker = L.marker([task.latitude, task.longitude], { icon: customIcon })
      marker.on('click', () => {
        setSelectedTask(task)
      })

      marker.addTo(markersGroupRef.current!)
      bounds.push([task.latitude, task.longitude])
    })

    if (bounds.length > 0 && !hasFitInitialBoundsRef.current) {
      mapInstanceRef.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 })
      hasFitInitialBoundsRef.current = true
    }
  }, [filteredTasks, viewMode, selectedTask?.id])

  const handleCopyCoords = async (task: RevalidationTaskItem) => {
    try {
      await navigator.clipboard.writeText(`${task.latitude.toFixed(6)}, ${task.longitude.toFixed(6)}`)
      setCopiedCoords(true)
      setTimeout(() => setCopiedCoords(false), 1800)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleOpenSubmit = (task: RevalidationTaskItem) => {
    setSelectedTask(task)
    setEvidenceFile(null)
    setEvidencePreview(null)
    setEvidenceType('STILL_ACTIVE')
    setSuggestedSignTypeId('')
    setEvidenceLat(task.latitude)
    setEvidenceLng(task.longitude)
    setOldImageView('crop')
    setIsSubmitModalOpen(true)
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setEvidenceFile(file)
    const reader = new FileReader()
    reader.onload = () => {
      setEvidencePreview(reader.result as string)
    }
    reader.readAsDataURL(file)

    try {
      const meta = await extractImageFileMetadata(file)
      if (meta.latitude && meta.longitude) {
        setEvidenceLat(meta.latitude)
        setEvidenceLng(meta.longitude)
      }
    } catch {
      // keep task coordinates as fallback
    }
  }

  const handleSubmitEvidence = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedTask || !evidenceFile) return

    setIsSubmitting(true)
    try {
      await revalidationService.submitEvidence(selectedTask.id, {
        latitude: evidenceLat ?? selectedTask.latitude,
        longitude: evidenceLng ?? selectedTask.longitude,
        evidenceType,
        capturedAt: new Date().toISOString(),
        suggestedSignTypeId:
          evidenceType === 'CHANGED' && suggestedSignTypeId
            ? Number(suggestedSignTypeId)
            : undefined,
        file: evidenceFile,
      })

      setSubmittedIds((prev) => new Set(prev).add(selectedTask.id))
      setIsSubmitModalOpen(false)
      toast.success(
        t('survey.reval.toast_success', {
          code: selectedTask.code,
          credits: selectedTask.rewardCredits,
        })
      )
      await loadTasks()
    } catch (err: any) {
      toast.error(err?.message || t('survey.reval.toast_error'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResetFilters = () => {
    setSearchQuery('')
    setCategoryFilter('ALL')
    setPriorityFilter('ALL')
  }

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 text-left transition-colors">
      <PageHeader
        title={t('survey.reval.page_title')}
        actions={
          <div className="flex items-center gap-3 flex-wrap shrink-0">
            <div
              className={`px-3.5 py-2 rounded-2xl border text-center min-w-28 ${
                isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-[#E8E4E3] shadow-xs'
              }`}
            >
              <span className="text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 tracking-wider block">
                {t('survey.reval.available_tasks')}
              </span>
              <span className="text-base font-extrabold font-mono text-[#007b8b] dark:text-[#00c4de]">
                {availableCount}
              </span>
            </div>

            <div
              className={`px-3.5 py-2 rounded-2xl border text-center min-w-28 ${
                isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-[#E8E4E3] shadow-xs'
              }`}
            >
              <span className="text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 tracking-wider block">
                {t('survey.reval.accumulated_credits')}
              </span>
              <span className="text-base font-extrabold font-mono text-amber-500">
                +{totalCreditsEarned}
              </span>
            </div>

            <Link
              to="/survey?mode=photo_gps"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] dark:bg-[#00c4de] dark:hover:bg-[#38dbf1] text-white dark:text-black shadow-sm transition-colors"
            >
              <Plus size={15} weight="bold" />
              <span>{t('survey.btn_add_photo')}</span>
            </Link>
          </div>
        }
      />

      {/* Filter & View Switcher Toolbar */}
      <div
        className={`p-4 rounded-2xl border transition-colors relative z-20 ${
          isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-[#E8E4E3] shadow-xs'
        }`}
      >
        <DataFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder={t('survey.reval.search_placeholder')}
        >
          <CustomSelect
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[
              { value: 'ALL', label: t('survey.reval.filter_category_all') },
              { value: 'P', label: t('survey.reval.filter_category_p') },
              { value: 'W', label: t('survey.reval.filter_category_w') },
              { value: 'R', label: t('survey.reval.filter_category_r') },
              { value: 'I', label: t('survey.reval.filter_category_i') },
            ]}
            size="sm"
            className="min-w-36"
          />

          <CustomSelect
            value={priorityFilter}
            onChange={setPriorityFilter}
            options={[
              { value: 'ALL', label: t('survey.reval.filter_priority_all') },
              { value: 'URGENT', label: t('survey.reval.filter_priority_urgent') },
              { value: 'HIGH', label: t('survey.reval.filter_priority_high') },
              { value: 'NORMAL', label: t('survey.reval.filter_priority_normal') },
            ]}
            size="sm"
            className="min-w-40"
          />

          <div
            className={`inline-flex p-1 rounded-xl border shrink-0 ${
              isDark ? 'bg-black/40 border-white/10' : 'bg-gray-100 border-gray-200'
            }`}
          >
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'map'
                  ? isDark
                    ? 'bg-[#00c4de] text-black shadow-xs'
                    : 'bg-white text-[#007b8b] shadow-xs'
                  : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <MapTrifold size={15} weight="bold" />
              <span>{t('survey.reval.view_map')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'list'
                  ? isDark
                    ? 'bg-[#00c4de] text-black shadow-xs'
                    : 'bg-white text-[#007b8b] shadow-xs'
                  : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <ListBullets size={15} weight="bold" />
              <span>{t('survey.reval.view_list', { count: filteredTasks.length })}</span>
            </button>
          </div>
        </DataFilterBar>
      </div>

      {isLoading ? (
        <div
          className={`p-12 rounded-2xl border flex flex-col items-center justify-center gap-3 ${
            isDark ? 'bg-[#071317] border-white/10 text-gray-300' : 'bg-white border-[#E8E4E3] text-gray-600'
          }`}
        >
          <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
          <span className="text-sm font-semibold">{t('survey.reval.loading')}</span>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div
          className={`p-12 rounded-2xl border text-center transition-colors ${
            isDark ? 'bg-[#071317] border-white/10 text-gray-400' : 'bg-white border-[#E8E4E3]'
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto mb-3">
            <MagnifyingGlass size={24} weight="bold" />
          </div>
          <h3 className="text-base font-bold text-gray-900 dark:text-white mb-2">
            {t('survey.reval.empty_filter_title')}
          </h3>
          <button
            type="button"
            onClick={handleResetFilters}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              isDark ? 'bg-white/10 hover:bg-white/15 text-white' : 'bg-gray-100 hover:bg-gray-200 text-gray-800'
            }`}
          >
            {t('survey.reval.btn_reset_filters')}
          </button>
        </div>
      ) : viewMode === 'map' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div
            className={`lg:col-span-8 rounded-2xl border overflow-hidden h-[620px] relative isolate z-0 transition-colors ${
              isDark ? 'bg-[#071317] border-white/10 shadow-lg' : 'bg-white border-[#E8E4E3] shadow-xs'
            }`}
          >
            <div ref={mapContainerRef} className="w-full h-full z-0" />
            <div className="absolute top-3 left-3 z-[400] px-3 py-1.5 rounded-xl text-xs font-bold bg-black/75 backdrop-blur-md text-white border border-white/15 shadow-sm pointer-events-none">
              {t('survey.reval.map_hint')}
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col gap-4">
            {selectedTask ? (
              <div
                className={`p-5 rounded-2xl border shadow-md transition-colors ${
                  isDark ? 'bg-[#071317] border-white/10 text-white' : 'bg-white border-[#E8E4E3]'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <span className="font-mono font-extrabold text-xs px-2.5 py-1 rounded-md bg-[#007b8b]/15 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de]">
                    {selectedTask.code}
                  </span>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                      selectedTask.priority === 'URGENT'
                        ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                        : selectedTask.priority === 'HIGH'
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {t('survey.reval.stale_days', { days: selectedTask.staleDays })}
                  </span>
                </div>

                <h3 className="text-base font-bold mb-1.5">{selectedTask.name}</h3>

                <div className="flex items-center justify-between gap-2 mb-3">
                  <p className="text-xs text-gray-500 dark:text-gray-400 flex items-start gap-1.5 min-w-0">
                    <MapPin size={14} className="shrink-0 mt-0.5 text-[#007b8b] dark:text-[#00c4de]" />
                    <span className="truncate">
                      {selectedTask.displayAddress ||
                        selectedTask.roadName ||
                        `${selectedTask.latitude.toFixed(5)}, ${selectedTask.longitude.toFixed(5)}`}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCopyCoords(selectedTask)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#007b8b] dark:text-[#00c4de] hover:underline shrink-0 cursor-pointer"
                  >
                    {copiedCoords ? <Check size={12} weight="bold" /> : <Copy size={12} />}
                    <span>{copiedCoords ? t('survey.reval.copied') : t('survey.reval.copy_coords')}</span>
                  </button>
                </div>

                {(selectedTask.historicalCropUrl || selectedTask.representativeUrl) && (
                  <div className="relative rounded-xl overflow-hidden border border-white/10 aspect-video mb-3 bg-black/20">
                    <img
                      src={selectedTask.historicalCropUrl || selectedTask.representativeUrl}
                      alt={selectedTask.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded text-[10px] font-bold bg-black/80 text-white">
                      {t('survey.reval.last_verified', { date: formatShortDate(selectedTask.lastVerifiedDate) })}
                    </div>
                  </div>
                )}

                {selectedTask.reason && (
                  <div
                    className={`p-3 rounded-xl border text-xs mb-3 ${
                      isDark ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
                    }`}
                  >
                    <span className="font-bold block text-gray-700 dark:text-gray-300 mb-0.5">
                      {t('survey.reval.reval_reason_title')}
                    </span>
                    <span className="text-gray-600 dark:text-gray-400">{selectedTask.reason}</span>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-4">
                  <span>{t('survey.reval.evidences_count_label')}</span>
                  <span className="font-mono font-bold text-gray-900 dark:text-white">
                    {isLoadingEvidences ? '...' : taskEvidences.length}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-gray-200 dark:border-white/10">
                  <div className="flex items-center gap-1 font-mono font-bold text-amber-500 text-sm">
                    <Coins size={16} weight="fill" />
                    <span>{t('survey.reval.credits_reward', { credits: selectedTask.rewardCredits })}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenSubmit(selectedTask)}
                    disabled={submittedIds.has(selectedTask.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5 ${
                      submittedIds.has(selectedTask.id)
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : isDark
                          ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black'
                          : 'bg-[#007b8b] hover:bg-[#00606d] text-white'
                    }`}
                  >
                    {submittedIds.has(selectedTask.id) ? (
                      <>
                        <Check size={14} weight="bold" />
                        <span>{t('survey.reval.btn_evidence_submitted')}</span>
                      </>
                    ) : (
                      <>
                        <Camera size={15} weight="bold" />
                        <span>{t('survey.reval.btn_submit_evidence')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div
                className={`p-8 rounded-2xl border text-center ${
                  isDark ? 'bg-[#071317] border-white/10 text-gray-400' : 'bg-white border-[#E8E4E3]'
                }`}
              >
                <p className="text-sm font-semibold">{t('survey.reval.no_task_selected_title')}</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTasks.map((task) => {
            const isSubmitted = submittedIds.has(task.id)
            const previewUrl = task.historicalCropUrl || task.representativeUrl
            return (
              <div
                key={task.id}
                className={`p-5 rounded-2xl border flex flex-col justify-between transition-all ${
                  isDark
                    ? 'bg-[#071317] border-white/10 hover:border-white/20'
                    : 'bg-white border-[#E8E4E3] hover:shadow-md'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="font-mono font-extrabold text-xs px-2.5 py-1 rounded-md bg-[#007b8b]/15 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de]">
                      {task.code}
                    </span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        task.priority === 'URGENT'
                          ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                          : task.priority === 'HIGH'
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {t('survey.reval.stale_days_short', { days: task.staleDays })}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-gray-900 dark:text-white mb-1.5">
                    {task.name}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 flex items-start gap-1 mb-3">
                    <MapPin size={14} className="shrink-0 mt-0.5 text-[#007b8b] dark:text-[#00c4de]" />
                    <span>
                      {task.displayAddress ||
                        task.roadName ||
                        `${task.latitude.toFixed(5)}, ${task.longitude.toFixed(5)}`}
                    </span>
                  </p>

                  {previewUrl && (
                    <div className="rounded-xl overflow-hidden aspect-video relative mb-3 bg-black/20 border border-white/10">
                      <img src={previewUrl} alt={task.name} className="w-full h-full object-cover" />
                    </div>
                  )}

                  {task.reason && (
                    <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2 mb-4">
                      {task.reason}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-gray-200 dark:border-white/10">
                  <div className="flex items-center gap-1 font-mono font-bold text-amber-500 text-xs">
                    <Coins size={14} weight="fill" />
                    <span>{t('survey.reval.credits_reward', { credits: task.rewardCredits })}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenSubmit(task)}
                    disabled={isSubmitted}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                      isSubmitted
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : isDark
                          ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black'
                          : 'bg-[#007b8b] hover:bg-[#00606d] text-white'
                    }`}
                  >
                    {isSubmitted ? (
                      <>
                        <Check size={14} weight="bold" />
                        <span>{t('survey.reval.btn_evidence_submitted')}</span>
                      </>
                    ) : (
                      <>
                        <Camera size={14} weight="bold" />
                        <span>{t('survey.reval.btn_claim_submit')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal
        isOpen={isSubmitModalOpen && Boolean(selectedTask)}
        onClose={() => setIsSubmitModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        {selectedTask && (
          <div
            className={`w-full rounded-2xl border p-6 shadow-2xl relative text-left transition-colors ${
              isDark ? 'bg-[#071317] border-white/15 text-white' : 'bg-white border-[#E8E4E3] text-gray-900'
            }`}
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-gray-200 dark:border-white/10">
              <div>
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <span className="font-mono font-extrabold text-xs px-2.5 py-0.5 rounded-md bg-[#007b8b]/15 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de]">
                    {selectedTask.code}
                  </span>
                  <span className="text-xs font-bold text-amber-500">
                    {t('survey.reval.modal_credits_reward', { credits: selectedTask.rewardCredits })}
                  </span>
                </div>
                <h2 className="text-lg font-bold">{t('survey.reval.modal_title')}</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {selectedTask.name} • {selectedTask.displayAddress || selectedTask.roadName || `${selectedTask.latitude.toFixed(5)}, ${selectedTask.longitude.toFixed(5)}`}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsSubmitModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <form onSubmit={handleSubmitEvidence} className="mt-4 space-y-4">
              {(selectedTask.historicalCropUrl || selectedTask.representativeUrl) && (
                <div
                  className={`p-3.5 rounded-xl border text-xs ${
                    isDark ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-gray-700 dark:text-gray-300">
                      {t('survey.reval.historical_photo_label', {
                        date: formatShortDate(selectedTask.lastVerifiedDate),
                      })}
                    </span>
                    {selectedTask.historicalCropUrl && selectedTask.representativeUrl && (
                      <div className="flex items-center gap-1 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setOldImageView('crop')}
                          className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition-colors ${
                            oldImageView === 'crop'
                              ? 'bg-[#007b8b] text-white'
                              : 'text-gray-500 hover:text-gray-800 dark:hover:text-white'
                          }`}
                        >
                          {t('survey.reval.tab_crop')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setOldImageView('context')}
                          className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition-colors ${
                            oldImageView === 'context'
                              ? 'bg-[#007b8b] text-white'
                              : 'text-gray-500 hover:text-gray-800 dark:hover:text-white'
                          }`}
                        >
                          {t('survey.reval.tab_context')}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="aspect-video w-full rounded-lg overflow-hidden bg-black/40 border border-white/10">
                    <img
                      src={
                        oldImageView === 'crop'
                          ? selectedTask.historicalCropUrl || selectedTask.representativeUrl
                          : selectedTask.representativeUrl || selectedTask.historicalCropUrl
                      }
                      alt={selectedTask.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1.5">
                  {t('survey.reval.upload_label')} <span className="text-red-500">*</span>
                </label>
                <div
                  className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-colors relative ${
                    isDark
                      ? 'border-white/20 hover:border-[#00c4de]/60 bg-white/5'
                      : 'border-gray-300 hover:border-[#007b8b]/60 bg-gray-50'
                  }`}
                >
                  <input
                    type="file"
                    accept="image/*"
                    required
                    onChange={handleFileChange}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  {evidencePreview ? (
                    <div className="flex flex-col items-center gap-2">
                      <img
                        src={evidencePreview}
                        alt="Evidence Preview"
                        className="max-h-48 rounded-lg object-contain border border-white/15"
                      />
                      <span className="text-xs text-emerald-500 font-bold">
                        {t('survey.reval.photo_selected', { name: evidenceFile?.name || '' })}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-4 text-gray-400">
                      <UploadSimple size={28} className="mb-2 text-[#007b8b] dark:text-[#00c4de]" />
                      <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
                        {t('survey.reval.upload_cta')}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1.5">
                  {t('survey.reval.condition_label')}
                </label>
                <CustomSelect
                  options={[
                    { value: 'STILL_ACTIVE', label: t('survey.reval.condition_still_active') },
                    { value: 'CHANGED', label: t('survey.reval.condition_changed') },
                    { value: 'REMOVED', label: t('survey.reval.condition_removed') },
                  ]}
                  value={evidenceType}
                  onChange={(val) => setEvidenceType(val as RevalidationEvidenceType)}
                  className="w-full"
                  align="left"
                />
              </div>

              {evidenceType === 'CHANGED' && catalogSigns.length > 0 && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1.5">
                    {t('survey.reval.suggested_sign_label')}
                  </label>
                  <CustomSelect
                    options={[
                      { value: '', label: t('survey.reval.suggested_sign_placeholder') },
                      ...catalogSigns.slice(0, 100).map((s) => ({
                        value: String(s.id),
                        label: `${s.signCode} • ${s.nameVi || s.nameEn}`,
                      })),
                    ]}
                    value={suggestedSignTypeId}
                    onChange={setSuggestedSignTypeId}
                    className="w-full"
                    align="left"
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-gray-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setIsSubmitModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 cursor-pointer"
                >
                  {t('survey.reval.btn_cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !evidenceFile}
                  className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer flex items-center gap-2 ${
                    isDark
                      ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black disabled:opacity-40 shadow-[#00c4de]/20'
                      : 'bg-[#007b8b] hover:bg-[#00606d] text-white disabled:opacity-40 shadow-[#007b8b]/20'
                  }`}
                >
                  <Camera size={15} weight="bold" />
                  <span>{isSubmitting ? t('survey.reval.btn_submitting') : t('survey.reval.btn_submit_action')}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  )
}
