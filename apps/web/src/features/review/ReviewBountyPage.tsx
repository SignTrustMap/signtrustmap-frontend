import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { createTileLayer } from '@shared/map'
import {
  MagnifyingGlass,
  CircleNotch,
  ArrowLeft,
  CheckCircle,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import {
  reviewsService,
  type BountyQuestItem,
  type ReviewerQuestClaim,
  type QuestTargetType,
} from '@/api/services/reviews.service'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { usePersistedPageSize } from '@shared/ui'
import { BountyAvailableCard } from './components/BountyAvailableCard'
import { BountyClaimedCard } from './components/BountyClaimedCard'
import { BountyClaimModal } from './components/BountyClaimModal'

type BountyTab = 'AVAILABLE' | 'CLAIMED'
type TypeFilter = 'ALL' | QuestTargetType

function formatDistance(meters?: number | null): string | null {
  if (meters == null || !Number.isFinite(meters)) return null
  if (meters < 1000) return `${Math.round(meters)} m`
  return `${(meters / 1000).toFixed(1)} km`
}

function formatDate(value?: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString('vi-VN')
}

export default function ReviewBountyPage() {
  const { t } = useTranslation('common')
  const { isDark } = useTheme()
  const toast = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')?.toUpperCase()
  const initialTab: BountyTab = tabParam === 'CLAIMED' ? 'CLAIMED' : 'AVAILABLE'

  const [activeTab, setActiveTab] = useState<BountyTab>(initialTab)

  useEffect(() => {
    if (tabParam === 'CLAIMED') {
      setActiveTab('CLAIMED')
    } else if (tabParam === 'AVAILABLE') {
      setActiveTab('AVAILABLE')
    }
  }, [tabParam])
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)
  const [rawPageSize, setPageSize] = usePersistedPageSize('web:review-bounty', 9)
  const pageSize = [9, 18, 45].includes(rawPageSize) ? rawPageSize : 9

  const [availableQuests, setAvailableQuests] = useState<BountyQuestItem[]>([])
  const [claimedQuests, setClaimedQuests] = useState<ReviewerQuestClaim[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedQuestToClaim, setSelectedQuestToClaim] = useState<BountyQuestItem | null>(null)
  const [claimingId, setClaimingId] = useState<string | null>(null)
  const [abandoningId, setAbandoningId] = useState<string | null>(null)

  const modalMapRef = useRef<HTMLDivElement>(null)
  const modalMapInstanceRef = useRef<L.Map | null>(null)

  const loadBoard = useCallback(async () => {
    setIsLoading(true)
    try {
      const [avail, claims] = await Promise.all([
        reviewsService.getAvailableQuests(),
        reviewsService.getMyClaims({ status: 'CLAIMED' }),
      ])
      setAvailableQuests(Array.isArray(avail) ? avail : [])
      setClaimedQuests(Array.isArray(claims) ? claims : [])
    } catch (err) {
      console.warn('[ReviewBountyPage] Failed to load bounty board:', err)
      setAvailableQuests([])
      setClaimedQuests([])
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadBoard()
  }, [loadBoard])

  useEffect(() => {
    setPage(1)
  }, [activeTab, typeFilter, searchQuery])

  const filteredAvailable = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return availableQuests.filter((item) => {
      if (typeFilter !== 'ALL' && item.targetType !== typeFilter) return false
      if (!q) return true
      return (
        (item.signCode || '').toLowerCase().includes(q) ||
        (item.signName || '').toLowerCase().includes(q) ||
        (item.title || '').toLowerCase().includes(q) ||
        (item.displayAddress || '').toLowerCase().includes(q) ||
        (item.roadName || '').toLowerCase().includes(q)
      )
    })
  }, [availableQuests, typeFilter, searchQuery])

  const filteredClaimed = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return claimedQuests.filter((item) => {
      if (typeFilter !== 'ALL' && item.targetType !== typeFilter) return false
      if (!q) return true
      return (
        (item.signCode || '').toLowerCase().includes(q) ||
        (item.signName || '').toLowerCase().includes(q) ||
        (item.title || '').toLowerCase().includes(q) ||
        (item.displayAddress || '').toLowerCase().includes(q) ||
        (item.roadName || '').toLowerCase().includes(q)
      )
    })
  }, [claimedQuests, typeFilter, searchQuery])

  const currentList = activeTab === 'AVAILABLE' ? filteredAvailable : filteredClaimed
  const paginatedAvailable = useMemo(
    () => filteredAvailable.slice((page - 1) * pageSize, page * pageSize),
    [filteredAvailable, page, pageSize]
  )
  const paginatedClaimed = useMemo(
    () => filteredClaimed.slice((page - 1) * pageSize, page * pageSize),
    [filteredClaimed, page, pageSize]
  )

  const handleConfirmClaim = async () => {
    if (!selectedQuestToClaim) return
    setClaimingId(selectedQuestToClaim.targetId)
    try {
      await reviewsService.claimQuest({
        targetType: selectedQuestToClaim.targetType,
        targetId: selectedQuestToClaim.targetId,
      })
      setSelectedQuestToClaim(null)
      toast.success(t('reviewer.bounty.toast_claim_success'))
      await loadBoard()
      setActiveTab('CLAIMED')
    } catch (err: any) {
      toast.error(err?.message || t('reviewer.bounty.toast_claim_error'))
    } finally {
      setClaimingId(null)
    }
  }

  useEffect(() => {
    if (
      !selectedQuestToClaim ||
      selectedQuestToClaim.latitude == null ||
      selectedQuestToClaim.longitude == null ||
      !modalMapRef.current
    ) {
      return
    }

    if (modalMapInstanceRef.current) {
      modalMapInstanceRef.current.remove()
      modalMapInstanceRef.current = null
    }

    const lat = selectedQuestToClaim.latitude
    const lng = selectedQuestToClaim.longitude
    const map = L.map(modalMapRef.current, {
      center: [lat, lng],
      zoom: 16,
      zoomControl: false,
      attributionControl: false,
      dragging: false,
      scrollWheelZoom: false,
    })

    createTileLayer('osm', { isDark }).addTo(map)
    const pinIcon = L.divIcon({
      className: 'quest-claim-pin',
      html: `<div style="width:18px;height:18px;border-radius:50%;background:#007b8b;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    })
    L.marker([lat, lng], { icon: pinIcon }).addTo(map)
    modalMapInstanceRef.current = map

    const timer = setTimeout(() => {
      map.invalidateSize()
    }, 100)

    return () => {
      clearTimeout(timer)
      map.remove()
      modalMapInstanceRef.current = null
    }
  }, [selectedQuestToClaim, isDark])

  const handleAbandon = async (claim: ReviewerQuestClaim) => {
    setAbandoningId(claim.id)
    try {
      await reviewsService.abandonQuest(claim.id)
      toast.info(t('reviewer.bounty.toast_abandon_success'))
      await loadBoard()
    } catch (err: any) {
      toast.error(err?.message || t('reviewer.bounty.toast_abandon_error'))
    } finally {
      setAbandoningId(null)
    }
  }

  const handleStartClaimed = (claim: ReviewerQuestClaim) => {
    if (claim.targetType === 'REVALIDATION_TASK') {
      const q = new URLSearchParams({
        taskId: claim.targetId,
        questClaimId: claim.id,
      })
      navigate(`/review/revalidate?${q.toString()}`)
    } else {
      navigate('/review')
    }
  }

  const getTypeLabel = (targetType: QuestTargetType) =>
    targetType === 'REVALIDATION_TASK'
      ? t('reviewer.bounty.type_revalidation')
      : t('reviewer.bounty.type_candidate')

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 text-left transition-colors">
      <PageHeader
        title={
          <span className="inline-flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => navigate('/review/workspace')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border tracking-normal transition-colors cursor-pointer ${
                isDark
                  ? 'bg-white/5 border-white/10 text-gray-200 hover:bg-white/10'
                  : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50 shadow-xs'
              }`}
            >
              <ArrowLeft size={15} weight="bold" />
              <span>{t('reviewer.bounty.btn_back')}</span>
            </button>
            <span>{t('reviewer.bounty.page_title')}</span>
          </span>
        }
      />

      <div
        className={`rounded-3xl border p-5 sm:p-6 space-y-5 backdrop-blur-md shadow-sm ${
          isDark ? 'bg-[#071317]/90 border-white/10' : 'bg-white/90 border-[#E8E4E3]'
        }`}
      >
        {/* Tabs: Có thể nhận / Đang thực hiện */}
        <div className="flex items-center gap-6 border-b border-gray-200 dark:border-white/10">
          <button
            type="button"
            onClick={() => setActiveTab('AVAILABLE')}
            className={`pb-3 text-sm font-extrabold relative cursor-pointer transition-colors ${
              activeTab === 'AVAILABLE'
                ? 'text-[#007b8b] dark:text-[#00c4de]'
                : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
            }`}
          >
            <span>{t('reviewer.bounty.tab_available')}</span>
            {activeTab === 'AVAILABLE' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#007b8b] dark:bg-[#00c4de]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('CLAIMED')}
            className={`pb-3 text-sm font-extrabold relative flex items-center gap-2 cursor-pointer transition-colors ${
              activeTab === 'CLAIMED'
                ? 'text-[#007b8b] dark:text-[#00c4de]'
                : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
            }`}
          >
            <span>{t('reviewer.bounty.tab_claimed')}</span>
            {claimedQuests.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-[#007b8b]/15 text-[#007b8b] dark:bg-[#00c4de]/20 dark:text-[#00c4de]">
                {claimedQuests.length}
              </span>
            )}
            {activeTab === 'CLAIMED' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#007b8b] dark:bg-[#00c4de]" />
            )}
          </button>
        </div>

        {/* Filter pills + Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'ALL', label: t('reviewer.bounty.filter_all') },
                { id: 'CANDIDATE_VALIDATION', label: t('reviewer.bounty.type_candidate') },
                { id: 'REVALIDATION_TASK', label: t('reviewer.bounty.type_revalidation') },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setTypeFilter(pill.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  typeFilter === pill.id
                    ? 'bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black'
                    : isDark
                      ? 'bg-white/5 text-gray-300 hover:bg-white/10 border border-white/10'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="relative sm:w-80">
            <MagnifyingGlass
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('reviewer.bounty.search_placeholder')}
              className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs focus:outline-none ${
                isDark
                  ? 'bg-black/40 border-white/10 text-white placeholder:text-gray-500'
                  : 'bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400'
              }`}
            />
          </div>
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="py-14 flex flex-col items-center justify-center gap-3 text-gray-500">
            <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
            <span className="text-sm font-semibold">{t('reviewer.bounty.loading')}</span>
          </div>
        ) : currentList.length === 0 ? (
          <div className="py-14 text-center text-gray-500 dark:text-gray-400">
            <CheckCircle size={32} className="mx-auto mb-2 text-emerald-500" weight="bold" />
            <p className="text-sm font-bold text-gray-900 dark:text-white">
              {activeTab === 'AVAILABLE'
                ? t('reviewer.bounty.empty_available')
                : t('reviewer.bounty.empty_claimed')}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeTab === 'AVAILABLE'
                ? paginatedAvailable.map((quest) => (
                    <BountyAvailableCard
                      key={`${quest.targetType}-${quest.targetId}`}
                      quest={quest}
                      isDark={isDark}
                      isBusy={claimingId === quest.targetId}
                      typeLabel={getTypeLabel(quest.targetType)}
                      distanceText={formatDistance(quest.distanceMeters)}
                      dateText={formatDate(quest.capturedAt || quest.createdAt)}
                      onClaimClick={setSelectedQuestToClaim}
                    />
                  ))
                : paginatedClaimed.map((claim) => (
                    <BountyClaimedCard
                      key={claim.id}
                      claim={claim}
                      isDark={isDark}
                      isBusy={abandoningId === claim.id}
                      typeLabel={getTypeLabel(claim.targetType)}
                      onAbandon={(c) => void handleAbandon(c)}
                      onStart={handleStartClaimed}
                    />
                  ))}
            </div>

            {currentList.length > 0 && (
              <Pagination
                currentPage={page}
                totalItems={currentList.length}
                pageSize={pageSize}
                pageSizeOptions={[9, 18, 45]}
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size)
                  setPage(1)
                }}
              />
            )}
          </>
        )}
      </div>

      {/* Claim Confirmation Modal (mirrors mobile QuestClaimConfirmModal) */}
      <BountyClaimModal
        quest={selectedQuestToClaim}
        isDark={isDark}
        claimingId={claimingId}
        modalMapRef={modalMapRef}
        formatDistance={formatDistance}
        onClose={() => {
          if (!claimingId) setSelectedQuestToClaim(null)
        }}
        onConfirm={() => void handleConfirmClaim()}
      />
    </div>
  )
}
