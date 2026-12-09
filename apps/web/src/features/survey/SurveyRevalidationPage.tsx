import { useState, useRef, useEffect, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { createTileLayer, updateVectorTileStyle } from '@shared/map'
import {
  Camera,
  X,
  UploadSimple,
  Check,
  Plus,
  Minus,
  CircleNotch,
  ArrowLeft,
  Crosshair,
  NavigationArrow,
  CaretDown,
  CaretUp,
  ImageBroken,
  ChatCenteredText,
  UsersThree,
  WarningCircle,
  ArrowsLeftRight,
  GpsFix,
  ShieldCheck,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import {
  revalidationService,
  type RevalidationTaskItem,
  type RevalidationEvidenceType,
} from '@/api/services/revalidation.service'
import { submissionsService } from '@/api/services/submissions.service'
import { Modal } from '@/components/common/Modal'
import { TrafficSignGraphic } from '@/features/catalog/components/TrafficSignGraphic'
import { resolveImageUrl, resolveRepresentativeSignUrl } from '@/features/product/utils/signUrlHelpers'
import { extractImageFileMetadata } from './utils/imageExif'

type PriorityBucket = 'ALL' | 'HIGH' | 'MEDIUM' | 'LOW'

const MAX_PROXIMITY_METERS = 50

function calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

function getPriorityBucket(priority?: string): 'HIGH' | 'MEDIUM' | 'LOW' {
  const upper = (priority ?? '').toUpperCase()
  if (upper.includes('URGENT') || upper.includes('CRITICAL') || upper.includes('HIGH')) {
    return 'HIGH'
  }
  if (upper.includes('LOW')) {
    return 'LOW'
  }
  return 'MEDIUM'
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
  const navigate = useNavigate()

  const [tasks, setTasks] = useState<RevalidationTaskItem[]>([])
  const [submittedIds, setSubmittedIds] = useState<Set<string>>(new Set())
  const [isLoading, setIsLoading] = useState(true)
  const [priorityFilter, setPriorityFilter] = useState<PriorityBucket>('ALL')
  const [isDetailExpanded, setIsDetailExpanded] = useState(true)

  // Real stats from backend
  const [availableCount, setAvailableCount] = useState(0)

  // Selected Task, Evidences & Submission Modal State
  const [selectedTask, setSelectedTask] = useState<RevalidationTaskItem | null>(null)
  const [taskEvidences, setTaskEvidences] = useState<any[]>([])
  const [isLoadingEvidences, setIsLoadingEvidences] = useState(false)

  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false)
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null)
  const [evidencePreview, setEvidencePreview] = useState<string | null>(null)
  const [evidenceType, setEvidenceType] = useState<RevalidationEvidenceType>('STILL_ACTIVE')
  const [evidenceLat, setEvidenceLat] = useState<number | undefined>(undefined)
  const [evidenceLng, setEvidenceLng] = useState<number | undefined>(undefined)
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'ready' | 'denied'>('idle')
  const [notes, setNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // User GPS & Map references (matching /product/map)
  const [userCoordinate, setUserCoordinate] = useState<[number, number] | null>(null)
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const tileLayerRef = useRef<L.MaplibreGL | null>(null)
  const prevTileDarkRef = useRef<boolean | null>(null)
  const markersGroupRef = useRef<L.LayerGroup | null>(null)
  const userLocationLayerRef = useRef<L.LayerGroup | null>(null)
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
    } catch (err) {
      console.warn('[SurveyRevalidationPage] Failed to load revalidation tasks:', err)
      setTasks([])
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadTasks()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Request user GPS position once on mount (for My Location marker & GPS button)
  useEffect(() => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoordinate([pos.coords.latitude, pos.coords.longitude])
      },
      () => {
        // Ignore silent GPS failure on initial load
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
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

  const priorityCounts = useMemo(() => {
    let high = 0
    let medium = 0
    let low = 0
    for (const task of tasks) {
      const bucket = getPriorityBucket(task.priority)
      if (bucket === 'HIGH') high++
      else if (bucket === 'MEDIUM') medium++
      else low++
    }
    return { all: tasks.length, high, medium, low }
  }, [tasks])

  const filteredTasks = useMemo(() => {
    if (priorityFilter === 'ALL') return tasks
    return tasks.filter((task) => getPriorityBucket(task.priority) === priorityFilter)
  }, [tasks, priorityFilter])

  const boundsDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Initialize Leaflet Map matching /product/map (Esri Vector Tiles, no default zoom controls)
  useEffect(() => {
    if (!mapContainerRef.current) return

    if (!mapInstanceRef.current) {
      const first = filteredTasks[0]
      const center: L.LatLngTuple =
        first && Number.isFinite(first.latitude) && Number.isFinite(first.longitude)
          ? [first.latitude, first.longitude]
          : userCoordinate || [10.7769, 106.6955]

      const map = L.map(mapContainerRef.current, {
        center,
        zoom: 15,
        zoomControl: false,
        attributionControl: false,
      })

      const initialTile = createTileLayer('esri', { isDark }).addTo(map)
      tileLayerRef.current = initialTile
      prevTileDarkRef.current = isDark

      markersGroupRef.current = L.layerGroup().addTo(map)
      userLocationLayerRef.current = L.layerGroup().addTo(map)
      mapInstanceRef.current = map

      const handleMoveEnd = () => {
        if (boundsDebounceRef.current) clearTimeout(boundsDebounceRef.current)
        boundsDebounceRef.current = setTimeout(async () => {
          const b = map.getBounds()
          try {
            const inBounds = await revalidationService.getTasksInBounds({
              minLat: b.getSouth(),
              minLon: b.getWest(),
              maxLat: b.getNorth(),
              maxLon: b.getEast(),
              pageSize: 100,
            })
            if (inBounds.length > 0) {
              setTasks((prev) => {
                const mapById = new Map(prev.map((item) => [item.id, item]))
                for (const item of inBounds) mapById.set(item.id, item)
                return Array.from(mapById.values())
              })
            }
          } catch {
            // keep existing tasks if viewport fetch fails
          }
        }, 400)
      }

      map.on('moveend', handleMoveEnd)

      setTimeout(() => {
        map.invalidateSize()
      }, 80)
    }
  }, [isDark, filteredTasks, userCoordinate])

  // Sync vector tile dark/light style dynamically (matching /product/map)
  useEffect(() => {
    if (tileLayerRef.current && prevTileDarkRef.current !== isDark) {
      updateVectorTileStyle(tileLayerRef.current, 'esri', isDark)
      prevTileDarkRef.current = isDark
    }
  }, [isDark])

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
        tileLayerRef.current = null
        markersGroupRef.current = null
        userLocationLayerRef.current = null
      }
    }
  }, [])

  // Render pulsing user GPS dot
  useEffect(() => {
    if (!userLocationLayerRef.current) return
    userLocationLayerRef.current.clearLayers()
    if (!userCoordinate) return

    const userIcon = L.divIcon({
      className: 'reval-user-gps-marker',
      html: `
        <div style="position:relative;width:22px;height:22px;display:flex;align-items:center;justify-content:center;">
          <div style="position:absolute;inset:0;border-radius:9999px;background:rgba(0,196,222,0.28);"></div>
          <div style="width:12px;height:12px;border-radius:9999px;background:#007b8b;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>
        </div>
      `,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    })
    L.marker(userCoordinate, { icon: userIcon, interactive: false }).addTo(userLocationLayerRef.current)
  }, [userCoordinate])

  // Update Map Markers (mobile-parity sign icon + priority ring + exclamation badge)
  useEffect(() => {
    if (!mapInstanceRef.current || !markersGroupRef.current) return

    markersGroupRef.current.clearLayers()

    const bounds: [number, number][] = []
    filteredTasks.forEach((task) => {
      if (!Number.isFinite(task.latitude) || !Number.isFinite(task.longitude)) return
      const bucket = getPriorityBucket(task.priority)
      const isSelected = selectedTask?.id === task.id
      const ringColor =
        bucket === 'HIGH' ? '#E11D48' : bucket === 'MEDIUM' ? '#F59E0B' : '#10B981'
      const iconUrl = resolveRepresentativeSignUrl(task.representativeUrl, task.code)
      const markerSize = isSelected ? 46 : 38

      const markerHtml = `
        <div style="position:relative;width:${markerSize}px;height:${markerSize}px;cursor:pointer;">
          <div style="
            width:100%;
            height:100%;
            border-radius:9999px;
            background:#ffffff;
            display:flex;
            align-items:center;
            justify-content:center;
            padding:4px;
            overflow:hidden;
            box-shadow:${isSelected ? '0 0 0 4px rgba(0,196,222,0.35), 0 6px 14px rgba(0,0,0,0.35)' : '0 3px 10px rgba(0,0,0,0.28)'};
            border:${isSelected ? '3px solid #00c4de' : `2.5px solid ${ringColor}`};
          ">
            ${
              iconUrl
                ? `<img src="${iconUrl}" alt="${task.code}" style="width:100%;height:100%;object-fit:contain;" onerror="this.style.display='none';this.nextElementSibling.style.display='block';" /><span style="display:none;font-weight:800;font-size:10px;font-family:monospace;color:${ringColor};">${task.code}</span>`
                : `<span style="font-weight:800;font-size:10px;font-family:monospace;color:${ringColor};">${task.code}</span>`
            }
          </div>
          <div style="
            position:absolute;
            top:-2px;
            right:-2px;
            width:15px;
            height:15px;
            border-radius:9999px;
            background:${ringColor};
            border:1.5px solid #ffffff;
            color:#ffffff;
            font-size:10px;
            font-weight:900;
            display:flex;
            align-items:center;
            justify-content:center;
            box-shadow:0 1px 3px rgba(0,0,0,0.3);
          ">!</div>
        </div>
      `

      const customIcon = L.divIcon({
        className: 'reval-custom-marker',
        html: markerHtml,
        iconSize: [markerSize, markerSize],
        iconAnchor: [markerSize / 2, markerSize / 2],
      })

      const marker = L.marker([task.latitude, task.longitude], { icon: customIcon })
      marker.on('click', () => {
        setSelectedTask(task)
        setIsDetailExpanded(true)
        mapInstanceRef.current?.flyTo([task.latitude, task.longitude], Math.max(mapInstanceRef.current.getZoom(), 16), {
          duration: 0.45,
        })
      })

      marker.addTo(markersGroupRef.current!)
      bounds.push([task.latitude, task.longitude])
    })

    if (bounds.length > 0 && !hasFitInitialBoundsRef.current) {
      mapInstanceRef.current.fitBounds(bounds, { padding: [60, 60], maxZoom: 16 })
      hasFitInitialBoundsRef.current = true
    }
  }, [filteredTasks, selectedTask?.id])

  const handleZoomIn = useCallback(() => {
    mapInstanceRef.current?.zoomIn()
  }, [])

  const handleZoomOut = useCallback(() => {
    mapInstanceRef.current?.zoomOut()
  }, [])

  const handleRecenterAll = useCallback(() => {
    if (!mapInstanceRef.current) return
    const pts = filteredTasks
      .filter((item) => Number.isFinite(item.latitude) && Number.isFinite(item.longitude))
      .map((item): [number, number] => [item.latitude, item.longitude])
    if (pts.length > 0) {
      mapInstanceRef.current.fitBounds(pts, { padding: [60, 60], maxZoom: 16 })
    }
  }, [filteredTasks])

  const handleCenterOnUser = useCallback(() => {
    if (userCoordinate && mapInstanceRef.current) {
      mapInstanceRef.current.flyTo(userCoordinate, 17, { duration: 0.5 })
      return
    }
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition((pos) => {
      const next: [number, number] = [pos.coords.latitude, pos.coords.longitude]
      setUserCoordinate(next)
      mapInstanceRef.current?.flyTo(next, 17, { duration: 0.5 })
    })
  }, [userCoordinate])

  const refreshModalGps = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsStatus('denied')
      return
    }
    setGpsStatus('locating')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        setUserCoordinate([lat, lng])
        setEvidenceLat(lat)
        setEvidenceLng(lng)
        setGpsStatus('ready')
      },
      () => {
        setGpsStatus('denied')
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }, [])

  const handleOpenSubmit = (task: RevalidationTaskItem) => {
    setSelectedTask(task)
    setEvidenceFile(null)
    setEvidencePreview(null)
    setEvidenceType('STILL_ACTIVE')
    setNotes('')
    if (userCoordinate) {
      setEvidenceLat(userCoordinate[0])
      setEvidenceLng(userCoordinate[1])
      setGpsStatus('ready')
    } else {
      setEvidenceLat(undefined)
      setEvidenceLng(undefined)
      refreshModalGps()
    }
    setIsSubmitModalOpen(true)
  }

  const distanceFromTarget = useMemo(() => {
    if (!selectedTask || evidenceLat == null || evidenceLng == null) return null
    return calculateDistanceMeters(
      evidenceLat,
      evidenceLng,
      selectedTask.latitude,
      selectedTask.longitude
    )
  }, [selectedTask, evidenceLat, evidenceLng])

  const isTooFar = distanceFromTarget != null && distanceFromTarget > MAX_PROXIMITY_METERS
  const needsMediaUpload = evidenceType === 'CHANGED'
  const canSubmitReval =
    !isSubmitting &&
    evidenceLat != null &&
    evidenceLng != null &&
    !isTooFar &&
    (!needsMediaUpload || Boolean(evidenceFile))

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
    if (!selectedTask || !canSubmitReval) return

    setIsSubmitting(true)
    try {
      await revalidationService.submitEvidence(selectedTask.id, {
        latitude: evidenceLat!,
        longitude: evidenceLng!,
        evidenceType,
        capturedAt: new Date().toISOString(),
        note: notes.trim() || undefined,
        file: evidenceType === 'CHANGED' && evidenceFile ? evidenceFile : undefined,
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

  const getStatusChip = (task: RevalidationTaskItem) => {
    const bucket = getPriorityBucket(task.priority)
    if (bucket === 'HIGH') {
      return {
        label: t('survey.reval.status_needs_reval'),
        cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25',
      }
    }
    if (bucket === 'MEDIUM') {
      return {
        label: t('survey.reval.status_attention'),
        cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25',
      }
    }
    return {
      label: t('survey.reval.status_active'),
      cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25',
    }
  }

  return (
    <div
      className={`w-full flex-1 min-h-0 relative isolate flex flex-col overflow-hidden transition-colors text-left ${
        isDark ? 'bg-[#030708] text-gray-100' : 'bg-[#F8F7F7] text-gray-900'
      }`}
    >
      <div className="relative flex-1 w-full min-h-0">
        {/* Full-viewport Leaflet Map (matches /product/map, no search bar) */}
        <div ref={mapContainerRef} className="w-full h-full z-0" />

        {/* Floating Top Bar: Back + Title (Left) & Priority Filter Pills (Right) */}
        <div className="absolute top-4 left-4 right-4 z-[1000] flex flex-wrap items-center justify-between gap-2.5 pointer-events-none">
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={() => navigate('/survey/workspace')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl border text-xs font-bold shadow-lg transition-colors cursor-pointer ${
                isDark
                  ? 'bg-[#071317]/95 border-white/15 text-gray-100 hover:bg-[#0d1f26]'
                  : 'bg-white/95 border-[#E8E4E3] text-gray-800 hover:bg-gray-50'
              }`}
            >
              <ArrowLeft size={15} weight="bold" />
              <span>{t('survey.reval.btn_back')}</span>
            </button>

            <div
              className={`px-4 py-2 rounded-2xl border shadow-lg flex items-center gap-2.5 backdrop-blur-md ${
                isDark
                  ? 'bg-[#071317]/95 border-white/15 text-white'
                  : 'bg-white/95 border-[#E8E4E3] text-gray-900'
              }`}
            >
              <span className="text-xs sm:text-sm font-extrabold">{t('survey.reval.page_title')}</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#007b8b]/15 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de]">
                {availableCount}
              </span>
            </div>
          </div>

          {/* Priority Filter Pill Bar (Top-Right) */}
          <div
            className={`pointer-events-auto inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl border shadow-lg backdrop-blur-md ${
              isDark ? 'bg-[#071317]/95 border-white/15' : 'bg-white/95 border-[#E8E4E3]'
            }`}
          >
            {(
              [
                { id: 'ALL', label: t('survey.reval.priority_all'), dot: '#007b8b', count: priorityCounts.all },
                { id: 'HIGH', label: t('survey.reval.priority_high'), dot: '#E11D48', count: priorityCounts.high },
                { id: 'MEDIUM', label: t('survey.reval.priority_medium'), dot: '#F59E0B', count: priorityCounts.medium },
                { id: 'LOW', label: t('survey.reval.priority_low'), dot: '#10B981', count: priorityCounts.low },
              ] as const
            ).map((opt) => {
              const active = priorityFilter === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPriorityFilter(opt.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? isDark
                        ? 'bg-[#00c4de]/20 text-white border border-[#00c4de]/40'
                        : 'bg-teal-50 text-gray-900 border border-[#007b8b]/30'
                      : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100/80 dark:hover:bg-white/10 border border-transparent'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: opt.dot }}
                  />
                  <span>{opt.label}</span>
                  <span className="font-mono text-[11px] opacity-80">{opt.count}</span>
                </button>
              )
            })}
          </div>
        </div>

          {/* Loading Overlay */}
          {isLoading && (
            <div className="absolute inset-0 z-[900] flex items-center justify-center bg-black/20 backdrop-blur-[1px] pointer-events-none">
              <div
                className={`px-5 py-3.5 rounded-2xl border shadow-xl flex items-center gap-3 ${
                  isDark ? 'bg-[#071317] border-white/15 text-gray-200' : 'bg-white border-[#E8E4E3] text-gray-700'
                }`}
              >
                <CircleNotch size={20} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                <span className="text-xs font-bold">{t('survey.reval.loading')}</span>
              </div>
            </div>
          )}

          {/* Floating Bottom-Right Map Controls (Exact /product/map ProductMapFloatingControls parity) */}
          <div className="absolute bottom-6 right-6 z-[1000] flex flex-col items-center gap-3 pointer-events-auto">
            <button
              type="button"
              onClick={handleCenterOnUser}
              className={`w-11 h-11 rounded-2xl border flex items-center justify-center shadow-lg hover:shadow-xl transition-all cursor-pointer active:scale-95 ${
                userCoordinate
                  ? isDark
                    ? 'bg-[#071317] border-[#00c4de]/50 text-[#00c4de]'
                    : 'bg-white border-teal-400 text-[#007b8b]'
                  : isDark
                    ? 'bg-[#071317] hover:bg-[#0c1e24] text-gray-300 border-white/10'
                    : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200'
              }`}
              title={t('survey.reval.my_location')}
            >
              <Crosshair
                size={20}
                weight={userCoordinate ? 'fill' : 'bold'}
                className={userCoordinate ? 'text-[#007b8b] dark:text-[#00c4de] animate-pulse' : ''}
              />
            </button>

            <button
              type="button"
              onClick={handleRecenterAll}
              className={`w-11 h-11 rounded-2xl border flex items-center justify-center shadow-lg hover:shadow-xl transition-all cursor-pointer active:scale-95 text-[#007b8b] dark:text-[#00c4de] ${
                isDark
                  ? 'bg-[#071317] hover:bg-[#0c1e24] border-white/10'
                  : 'bg-white hover:bg-gray-50 border-gray-200'
              }`}
              title={t('survey.reval.recenter_map')}
            >
              <NavigationArrow size={18} weight="bold" />
            </button>

            <div
              className={`flex flex-col rounded-2xl border shadow-lg overflow-hidden ${
                isDark
                  ? 'bg-[#071317] border-white/10 text-gray-100'
                  : 'bg-white border-gray-200 text-gray-800'
              }`}
            >
              <button
                type="button"
                onClick={handleZoomIn}
                className={`w-11 h-10 flex items-center justify-center transition-colors cursor-pointer ${
                  isDark ? 'hover:bg-white/10' : 'hover:bg-gray-100'
                }`}
                title={t('survey.reval.zoom_in')}
              >
                <Plus size={18} weight="bold" />
              </button>
              <div className={`w-full h-px ${isDark ? 'bg-white/10' : 'bg-gray-200'}`} />
              <button
                type="button"
                onClick={handleZoomOut}
                className={`w-11 h-10 flex items-center justify-center transition-colors cursor-pointer ${
                  isDark ? 'hover:bg-white/10' : 'hover:bg-gray-100'
                }`}
                title={t('survey.reval.zoom_out')}
              >
                <Minus size={18} weight="bold" />
              </button>
            </div>
          </div>

          {/* Floating Selected Sign Details Card (Mobile RevalidationSignDetailsCard parity) */}
          {selectedTask && (() => {
            const statusChip = getStatusChip(selectedTask)
            const latestEvidence = taskEvidences.length > 0 ? taskEvidences[0] : null
            const submittedPhotoUrl = resolveImageUrl(
              latestEvidence?.mediaUrl || selectedTask.historicalCropUrl,
              selectedTask.code
            )
            const standardSignUrl = resolveRepresentativeSignUrl(
              selectedTask.representativeUrl,
              selectedTask.code
            )
            const rawFreshness = Number(selectedTask.currentTrustScore ?? 0)
            const freshnessPercent = Math.max(
              0,
              Math.min(100, Math.round(rawFreshness <= 1 && rawFreshness > 0 ? rawFreshness * 100 : rawFreshness))
            )
            const freshnessBarColor =
              freshnessPercent >= 80 ? '#10B981' : freshnessPercent >= 50 ? '#F59E0B' : '#E11D48'

            return (
              <div className="absolute bottom-5 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[460px] z-[1000] pointer-events-auto">
                <div
                  className={`p-5 rounded-3xl border shadow-2xl backdrop-blur-md transition-colors ${
                    isDark
                      ? 'bg-[#071317]/95 border-white/15 text-white'
                      : 'bg-white/95 border-[#E8E4E3] text-gray-900'
                  }`}
                >
                  {/* Header: Title + Status Chip + Collapse & Close */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-extrabold truncate">{selectedTask.name}</h3>
                        <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusChip.cls}`}>
                          <WarningCircle size={12} weight="fill" />
                          <span>{statusChip.label}</span>
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-1">
                        {selectedTask.code} ·{' '}
                        {selectedTask.displayAddress ||
                          selectedTask.roadName ||
                          `${selectedTask.latitude.toFixed(5)}, ${selectedTask.longitude.toFixed(5)}`}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsDetailExpanded((prev) => !prev)}
                        className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
                      >
                        {isDetailExpanded ? <CaretDown size={16} weight="bold" /> : <CaretUp size={16} weight="bold" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedTask(null)}
                        className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <X size={16} weight="bold" />
                      </button>
                    </div>
                  </div>

                  {isDetailExpanded && (
                    <div className="mt-4 space-y-4">
                      {/* SO SÁNH BẰNG CHỨNG (2-column grid matching mobile) */}
                      <div className="space-y-2">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                          {t('survey.reval.evidence_compare_title')}
                        </div>
                        <div
                          className={`grid grid-cols-2 rounded-2xl border overflow-hidden divide-x ${
                            isDark
                              ? 'border-white/15 divide-white/15 bg-white/[0.02]'
                              : 'border-gray-200 divide-gray-200 bg-gray-50/40'
                          }`}
                        >
                          {/* Box 1: Biển báo chuẩn */}
                          <div className="p-3 flex flex-col items-center gap-2">
                            <span className="text-[11px] font-extrabold uppercase tracking-wide text-gray-700 dark:text-gray-300 text-center">
                              {t('survey.reval.evidence_standard_label')}
                            </span>
                            <div className="w-20 h-20 flex items-center justify-center">
                              <TrafficSignGraphic
                                sign={{
                                  code: selectedTask.code,
                                  nameVi: selectedTask.name,
                                  imageUrl: standardSignUrl,
                                }}
                                className="w-16 h-16 object-contain"
                              />
                            </div>
                          </div>

                          {/* Box 2: Ảnh khảo sát gửi lên */}
                          <div className="p-3 flex flex-col items-center gap-2">
                            <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#007b8b] dark:text-[#00c4de] text-center">
                              {t('survey.reval.evidence_submitted_label')}
                            </span>
                            <div className="w-full h-20 rounded-xl overflow-hidden flex items-center justify-center bg-black/5 dark:bg-white/5">
                              {submittedPhotoUrl ? (
                                <img
                                  src={submittedPhotoUrl}
                                  alt={selectedTask.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : isLoadingEvidences ? (
                                <CircleNotch size={20} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                              ) : (
                                <div className="flex flex-col items-center justify-center gap-1 text-gray-400 px-2 text-center">
                                  <ImageBroken size={20} />
                                  <span className="text-[10px] font-medium">
                                    {t('survey.reval.evidence_no_photo')}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Community Reviews / Evidences Summary */}
                      <div className="flex items-start gap-2.5 text-xs">
                        <div
                          className={`p-2 rounded-xl border shrink-0 ${
                            taskEvidences.length > 0
                              ? 'bg-[#007b8b]/10 border-[#007b8b]/25 text-[#007b8b] dark:bg-[#00c4de]/10 dark:border-[#00c4de]/25 dark:text-[#00c4de]'
                              : isDark
                                ? 'bg-white/5 border-white/10 text-gray-400'
                                : 'bg-gray-50 border-gray-200 text-gray-500'
                          }`}
                        >
                          {taskEvidences.length > 0 ? (
                            <UsersThree size={16} weight="bold" />
                          ) : (
                            <ChatCenteredText size={16} weight="bold" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-gray-900 dark:text-white">
                            {isLoadingEvidences
                              ? t('survey.reval.reviews_checking')
                              : taskEvidences.length > 0
                                ? t('survey.reval.reviews_count_title', { count: taskEvidences.length })
                                : t('survey.reval.reviews_empty_title')}
                          </p>
                          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-1">
                            {isLoadingEvidences
                              ? t('survey.reval.reviews_checking_sub')
                              : taskEvidences.length > 0
                                ? latestEvidence?.capturedAt
                                  ? t('survey.reval.reviews_latest_date', {
                                      date: formatShortDate(latestEvidence.capturedAt),
                                    })
                                  : t('survey.reval.reviews_pending_consensus')
                                : t('survey.reval.reviews_empty_sub')}
                          </p>
                        </div>
                      </div>

                      {/* Freshness Bar + Last Checked Date */}
                      <div className="flex items-end justify-between gap-4">
                        <div className="flex-1 space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-gray-700 dark:text-gray-300">
                              {t('survey.reval.freshness_label')}
                            </span>
                            <span className="font-mono font-extrabold" style={{ color: freshnessBarColor }}>
                              {freshnessPercent}%
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-gray-200 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${freshnessPercent}%`,
                                backgroundColor: freshnessBarColor,
                              }}
                            />
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-[11px] text-gray-500 dark:text-gray-400">
                            {t('survey.reval.last_checked_label')}
                          </div>
                          <div className="text-xs font-mono font-bold text-gray-900 dark:text-white">
                            {formatShortDate(selectedTask.lastVerifiedDate)}
                          </div>
                        </div>
                      </div>

                      {/* Full-width Primary CTA Button */}
                      <button
                        type="button"
                        onClick={() => handleOpenSubmit(selectedTask)}
                        disabled={submittedIds.has(selectedTask.id)}
                        className={`w-full py-3 px-4 rounded-2xl text-xs sm:text-sm font-extrabold transition-all shadow-md cursor-pointer flex items-center justify-center gap-2 ${
                          submittedIds.has(selectedTask.id)
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : isDark
                              ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black shadow-[#00c4de]/20'
                              : 'bg-[#007b8b] hover:bg-[#00606d] text-white shadow-[#007b8b]/20'
                        }`}
                      >
                        {submittedIds.has(selectedTask.id) ? (
                          <>
                            <Check size={16} weight="bold" />
                            <span>{t('survey.reval.btn_evidence_submitted')}</span>
                          </>
                        ) : (
                          <>
                            <Camera size={16} weight="bold" />
                            <span>{t('survey.reval.btn_field_check')}</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })()}
        </div>

      <Modal
        isOpen={isSubmitModalOpen && Boolean(selectedTask)}
        onClose={() => setIsSubmitModalOpen(false)}
        maxWidth="max-w-xl"
      >
        {selectedTask && (() => {
          const statusChip = getStatusChip(selectedTask)
          const latestEvidence = taskEvidences.length > 0 ? taskEvidences[0] : null
          const standardSignUrl = resolveRepresentativeSignUrl(
            selectedTask.representativeUrl,
            selectedTask.code
          )
          const submittedPhotoUrl = resolveImageUrl(
            latestEvidence?.mediaUrl || selectedTask.historicalCropUrl,
            selectedTask.code
          )

          const conclusionOptions: Array<{
            id: RevalidationEvidenceType
            title: string
            desc: string
          }> = [
            {
              id: 'STILL_ACTIVE',
              title: t('survey.reval.opt_still_active_title'),
              desc: t('survey.reval.opt_still_active_desc'),
            },
            {
              id: 'REMOVED',
              title: t('survey.reval.opt_removed_title'),
              desc: t('survey.reval.opt_removed_desc'),
            },
            {
              id: 'CHANGED',
              title: t('survey.reval.opt_changed_title'),
              desc: t('survey.reval.opt_changed_desc'),
            },
          ]

          const submitLabel = isSubmitting
            ? t('survey.reval.btn_submitting')
            : needsMediaUpload
              ? t('survey.reval.btn_submit_evidence_changed')
              : t('survey.reval.btn_submit_result')

          return (
            <div
              className={`w-full rounded-2xl border shadow-2xl relative text-left transition-colors max-h-[88vh] overflow-hidden flex flex-col ${
                isDark ? 'bg-[#071317] border-white/15 text-white' : 'bg-white border-[#E8E4E3] text-gray-900'
              }`}
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-gray-200 dark:border-white/10 shrink-0">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-lg font-extrabold">{t('survey.reval.inspect_modal_title')}</h2>
                    <span className="font-mono font-extrabold text-xs px-2.5 py-0.5 rounded-md bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black">
                      {selectedTask.code}
                    </span>
                  </div>
                  <p className="text-xs text-[#007b8b] dark:text-[#00c4de] font-semibold mt-0.5">
                    {selectedTask.roadName || selectedTask.displayAddress || `${selectedTask.latitude.toFixed(5)}, ${selectedTask.longitude.toFixed(5)}`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsSubmitModalOpen(false)}
                  className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              <form onSubmit={handleSubmitEvidence} className="px-6 py-4 space-y-5 overflow-y-auto flex-1">
                {/* Summary + Standard vs Submitted Photo Card */}
                <div
                  className={`p-4 rounded-2xl border space-y-3 ${
                    isDark ? 'bg-white/[0.03] border-white/10' : 'bg-gray-50/70 border-gray-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-gray-900 dark:text-white truncate">
                        {selectedTask.name}
                      </h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 mt-0.5">
                        {selectedTask.displayAddress || selectedTask.roadName}
                      </p>
                    </div>
                    <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${statusChip.cls}`}>
                      <ShieldCheck size={12} weight="fill" />
                      <span>{statusChip.label}</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                    <div
                      className={`h-24 rounded-xl border flex items-center justify-center p-2 ${
                        isDark ? 'bg-black/30 border-white/10' : 'bg-white border-gray-200'
                      }`}
                    >
                      <TrafficSignGraphic
                        sign={{
                          code: selectedTask.code,
                          nameVi: selectedTask.name,
                          imageUrl: standardSignUrl,
                        }}
                        className="w-16 h-16 object-contain"
                      />
                    </div>

                    <ArrowsLeftRight size={18} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />

                    <div
                      className={`h-24 rounded-xl border overflow-hidden flex items-center justify-center ${
                        isDark ? 'bg-black/30 border-[#00c4de]/35' : 'bg-white border-[#007b8b]/30'
                      }`}
                    >
                      {submittedPhotoUrl ? (
                        <img src={submittedPhotoUrl} alt={selectedTask.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="flex flex-col items-center gap-1 text-gray-400 px-2 text-center">
                          <ImageBroken size={18} />
                          <span className="text-[10px]">{t('survey.reval.evidence_no_photo')}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Kết luận tái thẩm định (* Bắt buộc) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-gray-900 dark:text-white">
                      {t('survey.reval.conclusion_title')}
                    </span>
                    <span className="text-[11px] font-bold text-rose-500">
                      {t('survey.reval.required_badge')}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {conclusionOptions.map((opt) => {
                      const active = evidenceType === opt.id
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setEvidenceType(opt.id)}
                          className={`w-full p-3.5 rounded-2xl border flex items-start gap-3 text-left transition-all cursor-pointer ${
                            active
                              ? isDark
                                ? 'bg-[#00c4de]/10 border-[#00c4de] text-white'
                                : 'bg-teal-50/70 border-[#007b8b] text-gray-900'
                              : isDark
                                ? 'bg-white/[0.02] border-white/10 hover:bg-white/[0.05] text-gray-300'
                                : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-800'
                          }`}
                        >
                          <div
                            className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              active
                                ? isDark
                                  ? 'border-[#00c4de] bg-[#00c4de]'
                                  : 'border-[#007b8b] bg-[#007b8b]'
                                : 'border-gray-400 dark:border-gray-600'
                            }`}
                          >
                            {active && <div className={`w-1.5 h-1.5 rounded-full ${isDark ? 'bg-black' : 'bg-white'}`} />}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-bold">{opt.title}</div>
                            <div className="text-xs text-[#007b8b] dark:text-[#00c4de] mt-0.5">
                              {opt.desc}
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Upload Media: ONLY required when CHANGED */}
                {needsMediaUpload ? (
                  <div>
                    <label className="block text-xs font-extrabold text-gray-900 dark:text-white mb-1.5">
                      {t('survey.reval.upload_label')} <span className="text-rose-500">*</span>
                    </label>
                    <div
                      className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-colors relative ${
                        isDark
                          ? 'border-white/20 hover:border-[#00c4de]/60 bg-white/5'
                          : 'border-gray-300 hover:border-[#007b8b]/60 bg-gray-50'
                      }`}
                    >
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                      {evidencePreview ? (
                        <div className="flex flex-col items-center gap-2">
                          <img
                            src={evidencePreview}
                            alt="Evidence Preview"
                            className="max-h-44 rounded-xl object-contain border border-white/15"
                          />
                          <span className="text-xs text-emerald-500 font-bold">
                            {t('survey.reval.photo_selected', { name: evidenceFile?.name || '' })}
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center py-3 text-gray-400">
                          <UploadSimple size={24} className="mb-1.5 text-[#007b8b] dark:text-[#00c4de]" />
                          <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
                            {t('survey.reval.upload_cta')}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div
                    className={`p-3 rounded-xl border text-xs ${
                      isDark
                        ? 'bg-white/[0.02] border-white/10 text-gray-400'
                        : 'bg-gray-50 border-gray-200 text-gray-600'
                    }`}
                  >
                    {evidenceType === 'STILL_ACTIVE'
                      ? t('survey.reval.no_photo_needed_active')
                      : t('survey.reval.no_photo_needed_removed')}
                  </div>
                )}

                {/* Tọa độ & GPS check (<= 50m) */}
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-gray-900 dark:text-white">
                    {t('survey.reval.gps_section_title')}
                  </div>
                  <div
                    className={`p-4 rounded-2xl border space-y-3 ${
                      isDark ? 'bg-white/[0.03] border-white/10' : 'bg-white border-gray-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
                      <GpsFix
                        size={18}
                        weight="bold"
                        className={
                          isTooFar
                            ? 'text-rose-500'
                            : distanceFromTarget != null
                              ? 'text-emerald-500'
                              : 'text-[#007b8b] dark:text-[#00c4de]'
                        }
                      />
                      <span>
                        {gpsStatus === 'locating'
                          ? t('survey.reval.gps_checking')
                          : distanceFromTarget != null
                            ? t('survey.reval.gps_distance', { distance: distanceFromTarget.toFixed(1) })
                            : t('survey.reval.gps_denied')}
                      </span>
                    </div>

                    <p
                      className={`text-xs ${
                        isTooFar
                          ? 'text-rose-500 font-semibold'
                          : distanceFromTarget != null
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            : 'text-[#007b8b] dark:text-[#00c4de]'
                      }`}
                    >
                      {distanceFromTarget == null
                        ? t('survey.reval.gps_outside_radius')
                        : isTooFar
                          ? t('survey.reval.gps_outside_radius')
                          : t('survey.reval.gps_within_radius')}
                    </p>
                  </div>
                </div>

                {/* Ghi chú */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-gray-900 dark:text-white">
                    {t('survey.reval.notes_label')}
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    placeholder={t('survey.reval.notes_input_placeholder')}
                    className={`w-full p-3 text-xs rounded-xl border outline-none transition-all ${
                      isDark
                        ? 'bg-black/40 border-white/15 text-white placeholder-gray-500 focus:border-[#00c4de]'
                        : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400 focus:border-[#007b8b]'
                    }`}
                  />
                </div>

                {/* Submit CTA */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={!canSubmitReval}
                    className={`w-full py-3 px-5 rounded-xl text-xs sm:text-sm font-extrabold transition-all shadow-md flex items-center justify-center gap-2 ${
                      !canSubmitReval
                        ? 'bg-gray-300 dark:bg-white/10 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                        : isDark
                          ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black shadow-[#00c4de]/20 cursor-pointer'
                          : 'bg-[#007b8b] hover:bg-[#00606d] text-white shadow-[#007b8b]/20 cursor-pointer'
                    }`}
                  >
                    <Camera size={16} weight="bold" />
                    <span>{submitLabel}</span>
                  </button>
                </div>
              </form>
            </div>
          )
        })()}
      </Modal>
    </div>
  )
}
