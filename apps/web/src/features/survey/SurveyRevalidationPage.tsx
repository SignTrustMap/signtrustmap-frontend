import { useState, useRef, useEffect, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { createTileLayer, updateVectorTileStyle } from '@shared/map'
import { CircleNotch } from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import {
  revalidationService,
  type RevalidationTaskItem,
  type RevalidationEvidenceType,
} from '@/api/services/revalidation.service'
import { submissionsService } from '@/api/services/submissions.service'
import { extractImageFileMetadata } from './utils/imageExif'
import { resolveRepresentativeSignUrl } from '@/features/product/utils/signUrlHelpers'
import { RevalMapTopBar } from './components/RevalMapTopBar'
import { RevalMapControls } from './components/RevalMapControls'
import { RevalSignDetailsCard } from './components/RevalSignDetailsCard'
import { RevalSubmitModal } from './components/RevalSubmitModal'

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

        <RevalMapTopBar
          isDark={isDark}
          availableCount={availableCount}
          priorityFilter={priorityFilter}
          priorityCounts={priorityCounts}
          onBack={() => navigate('/survey/workspace')}
          onSelectPriority={setPriorityFilter}
        />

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

        <RevalMapControls
          isDark={isDark}
          hasUserCoordinate={Boolean(userCoordinate)}
          onCenterOnUser={handleCenterOnUser}
          onRecenterAll={handleRecenterAll}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
        />

        {selectedTask && (
          <RevalSignDetailsCard
            isDark={isDark}
            task={selectedTask}
            taskEvidences={taskEvidences}
            isLoadingEvidences={isLoadingEvidences}
            isDetailExpanded={isDetailExpanded}
            isSubmitted={submittedIds.has(selectedTask.id)}
            statusChip={getStatusChip(selectedTask)}
            formatShortDate={formatShortDate}
            onToggleExpand={() => setIsDetailExpanded((prev) => !prev)}
            onClose={() => setSelectedTask(null)}
            onOpenSubmit={handleOpenSubmit}
          />
        )}
      </div>

      <RevalSubmitModal
        isOpen={isSubmitModalOpen}
        isDark={isDark}
        task={selectedTask}
        taskEvidences={taskEvidences}
        statusChip={selectedTask ? getStatusChip(selectedTask) : null}
        evidenceType={evidenceType}
        needsMediaUpload={needsMediaUpload}
        evidencePreview={evidencePreview}
        evidenceFile={evidenceFile}
        gpsStatus={gpsStatus}
        distanceFromTarget={distanceFromTarget}
        isTooFar={isTooFar}
        notes={notes}
        isSubmitting={isSubmitting}
        canSubmit={Boolean(canSubmitReval)}
        onClose={() => setIsSubmitModalOpen(false)}
        onEvidenceTypeChange={setEvidenceType}
        onFileChange={handleFileChange}
        onNotesChange={setNotes}
        onSubmit={handleSubmitEvidence}
      />
    </div>
  )
}
