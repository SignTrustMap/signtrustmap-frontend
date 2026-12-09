import { useState, useRef, useEffect } from 'react'
import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import type { NavigationRoute, RouteSign, VehicleModeId, ApiPlace } from '@shared/types'
import type { SignFilterCategory } from '@/api/services/saved-routes.service'
import {
  Car,
  Motorcycle,
  Bicycle,
  PersonSimpleWalk,
  CaretDown,
  X,
  Signpost,
  ArrowBendUpRight,
  ArrowBendUpLeft,
  ArrowUp,
  ArrowUUpLeft,
  FlagCheckered,
  Clock,
  Copy,
  Check,
  MapPin,
  BookmarkSimple,
  Prohibit,
  Warning,
  ArrowCircleRight,
  Info,
  TrafficCone,
} from '@phosphor-icons/react'
import { detectCategory } from '../utils/productMapHelpers'

interface NavigationRoutePanelProps {
  route: NavigationRoute
  destination: ApiPlace
  originName?: string
  routeSigns: RouteSign[]
  vehicleMode: VehicleModeId
  onChangeVehicleMode: (mode: VehicleModeId) => void
  onClearRoute: () => void
  onFocusSign?: (sign: RouteSign) => void
  onFocusStep?: (coord: [longitude: number, latitude: number]) => void
  hiddenCategories?: string[]
  onToggleCategory?: (category: string) => void
  onSetHiddenCategories?: (categories: string[]) => void
  canSaveRoute?: boolean
  isRouteSaved?: boolean
  isSavingRoute?: boolean
  onSaveRoute?: (payload: {
    title: string
    categories: SignFilterCategory[]
  }) => Promise<boolean>
  onUnsaveRoute?: () => void
  isDark: boolean
}

function getManeuverIcon(type?: string) {
  const t = (type || '').toLowerCase()
  if (t.includes('left'))
    return <ArrowBendUpLeft weight="bold" className="w-3.5 h-3.5 text-[#007b8b] dark:text-[#00c4de]" />
  if (t.includes('right'))
    return <ArrowBendUpRight weight="bold" className="w-3.5 h-3.5 text-[#007b8b] dark:text-[#00c4de]" />
  if (t.includes('u-turn') || t.includes('uturn'))
    return <ArrowUUpLeft weight="bold" className="w-3.5 h-3.5 text-[#007b8b] dark:text-[#00c4de]" />
  if (t.includes('arrive') || t.includes('destination'))
    return <FlagCheckered weight="bold" className="w-3.5 h-3.5 text-emerald-500" />
  return <ArrowUp weight="bold" className="w-3.5 h-3.5 text-[#007b8b] dark:text-[#00c4de]" />
}

export function NavigationRoutePanel({
  route,
  destination,
  originName,
  routeSigns,
  vehicleMode,
  onChangeVehicleMode,
  onClearRoute,
  onFocusSign,
  onFocusStep,
  hiddenCategories = [],
  onToggleCategory,
  onSetHiddenCategories,
  canSaveRoute = false,
  isRouteSaved = false,
  isSavingRoute = false,
  onSaveRoute,
  onUnsaveRoute,
  isDark,
}: NavigationRoutePanelProps) {
  const { t } = useTranslation('product')
  const [activeTab, setActiveTab] = useState<'SIGNS' | 'STEPS'>('SIGNS')
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('ALL')
  const [copied, setCopied] = useState(false)
  const [isSaveViewOpen, setIsSaveViewOpen] = useState(false)
  const defaultRouteTitle = originName
    ? `${originName} → ${destination.title}`
    : destination.title || ''
  const [routeTitle, setRouteTitle] = useState(defaultRouteTitle)
  const [saveCategories, setSaveCategories] = useState<SignFilterCategory[]>([
    'PROHIBITORY',
    'WARNING',
    'MANDATORY',
  ])
  const [isVehicleDropdownOpen, setIsVehicleDropdownOpen] = useState(false)
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false)
  const vehicleDropdownRef = useRef<HTMLDivElement>(null)
  const categoryDropdownRef = useRef<HTMLDivElement>(null)
  const prevHiddenCategoriesRef = useRef<string[]>([])

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        vehicleDropdownRef.current &&
        !vehicleDropdownRef.current.contains(e.target as Node)
      ) {
        setIsVehicleDropdownOpen(false)
      }
      if (
        categoryDropdownRef.current &&
        !categoryDropdownRef.current.contains(e.target as Node)
      ) {
        setIsCategoryDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  const normalizedVehicleMode: VehicleModeId =
    vehicleMode === 'BIKE' ? 'MOTORCYCLE' : vehicleMode

  const vehicleOptions: {
    id: VehicleModeId
    label: string
    routeLabel: string
    icon: React.ReactNode
  }[] = [
    {
      id: 'DRIVING',
      label: t('map_page.route_panel.car'),
      routeLabel: t('map_page.route_panel.car_route'),
      icon: <Car weight="bold" className="w-3.5 h-3.5" />,
    },
    {
      id: 'MOTORCYCLE',
      label: t('map_page.route_panel.motorcycle'),
      routeLabel: t('map_page.route_panel.motorcycle_route'),
      icon: <Motorcycle weight="bold" className="w-3.5 h-3.5" />,
    },
    {
      id: 'CYCLING',
      label: t('map_page.route_panel.cycling'),
      routeLabel: t('map_page.route_panel.cycling_route'),
      icon: <Bicycle weight="bold" className="w-3.5 h-3.5" />,
    },
    {
      id: 'WALKING',
      label: t('map_page.route_panel.walking'),
      routeLabel: t('map_page.route_panel.walking_route'),
      icon: <PersonSimpleWalk weight="bold" className="w-3.5 h-3.5" />,
    },
  ]

  const activeVehicleOption =
    vehicleOptions.find((opt) => opt.id === normalizedVehicleMode) ?? vehicleOptions[0]

  const allSaveCategories: SignFilterCategory[] = [
    'PROHIBITORY',
    'WARNING',
    'MANDATORY',
    'INFORMATION',
    'TEMPORARY',
  ]

  const handleToggleSaveForm = () => {
    if (isRouteSaved) {
      onUnsaveRoute?.()
      return
    }
    prevHiddenCategoriesRef.current = [...hiddenCategories]
    setRouteTitle(defaultRouteTitle)
    const activeFromMap = allSaveCategories.filter(
      (cat) => !hiddenCategories.includes(cat)
    )
    setSaveCategories(
      activeFromMap.length > 0 ? activeFromMap : ['PROHIBITORY', 'WARNING', 'MANDATORY']
    )
    setIsSaveViewOpen(true)
  }

  const handleCancelSaveView = () => {
    onSetHiddenCategories?.(prevHiddenCategoriesRef.current)
    setIsSaveViewOpen(false)
  }

  const handleToggleSaveCategory = (cat: SignFilterCategory) => {
    const next = saveCategories.includes(cat)
      ? saveCategories.filter((c) => c !== cat)
      : [...saveCategories, cat]
    setSaveCategories(next)
    onSetHiddenCategories?.(allSaveCategories.filter((c) => !next.includes(c)))
  }

  const handleSubmitSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!onSaveRoute || isSavingRoute || saveCategories.length === 0) return
    const ok = await onSaveRoute({
      title: routeTitle,
      categories: saveCategories,
    })
    if (ok) {
      setIsSaveViewOpen(false)
    }
  }

  const saveCategoryCards: {
    id: SignFilterCategory
    title: string
    desc: string
    icon: React.ReactNode
    iconBoxClass: string
    activeBorderClass: string
    checkboxBgClass: string
  }[] = [
    {
      id: 'PROHIBITORY',
      title: t('map_page.route_panel.filter_categories.prohibitory_title'),
      desc: t('map_page.route_panel.filter_categories.prohibitory_desc'),
      icon: <Prohibit weight="bold" className="w-4 h-4 text-red-500" />,
      iconBoxClass: 'bg-red-500/10',
      activeBorderClass: 'border-red-400/70 dark:border-red-500/50',
      checkboxBgClass: 'bg-red-500 border-red-500',
    },
    {
      id: 'WARNING',
      title: t('map_page.route_panel.filter_categories.warning_title'),
      desc: t('map_page.route_panel.filter_categories.warning_desc'),
      icon: <Warning weight="fill" className="w-4 h-4 text-amber-500" />,
      iconBoxClass: 'bg-amber-500/10',
      activeBorderClass: 'border-amber-400/70 dark:border-amber-500/50',
      checkboxBgClass: 'bg-amber-500 border-amber-500',
    },
    {
      id: 'MANDATORY',
      title: t('map_page.route_panel.filter_categories.mandatory_title'),
      desc: t('map_page.route_panel.filter_categories.mandatory_desc'),
      icon: <ArrowCircleRight weight="fill" className="w-4 h-4 text-blue-500" />,
      iconBoxClass: 'bg-blue-500/10',
      activeBorderClass: 'border-blue-400/70 dark:border-blue-500/50',
      checkboxBgClass: 'bg-blue-500 border-blue-500',
    },
    {
      id: 'INFORMATION',
      title: t('map_page.route_panel.filter_categories.information_title'),
      desc: t('map_page.route_panel.filter_categories.information_desc'),
      icon: <Info weight="bold" className="w-4 h-4 text-emerald-500" />,
      iconBoxClass: 'bg-emerald-500/10',
      activeBorderClass: 'border-emerald-400/70 dark:border-emerald-500/50',
      checkboxBgClass: 'bg-emerald-500 border-emerald-500',
    },
    {
      id: 'TEMPORARY',
      title: t('map_page.route_panel.filter_categories.temporary_title'),
      desc: t('map_page.route_panel.filter_categories.temporary_desc'),
      icon: <TrafficCone weight="fill" className="w-4 h-4 text-orange-500" />,
      iconBoxClass: 'bg-orange-500/10',
      activeBorderClass: 'border-orange-400/70 dark:border-orange-500/50',
      checkboxBgClass: 'bg-orange-500 border-orange-500',
    },
  ]

  // Real ETA from backend directions for the selected vehicle mode
  const displayMinutes = Math.max(1, Math.round(route.duration / 60))

  const formatDuration = (mins: number) => {
    if (mins < 60) {
      return t('map_page.route_panel.duration_mins', { mins })
    }
    const hours = Math.floor(mins / 60)
    const rem = mins % 60
    if (rem > 0) {
      return t('map_page.route_panel.duration_hours_mins', {
        hours,
        rem,
      })
    }
    return t('map_page.route_panel.duration_hours', { hours })
  }

  const formatDistance = (meters: number) => {
    if (meters < 1000) return `${Math.round(meters)} m`
    return `${(meters / 1000).toFixed(1)} km`
  }

  const handleCopyAddress = async () => {
    try {
      const fullText = [destination.title, destination.address].filter(Boolean).join(' - ')
      await navigator.clipboard.writeText(fullText)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // fallback
    }
  }

  const category = detectCategory(destination.title, destination.address, t)

  // Visible signs along route after category toggles
  const activeSigns = routeSigns.filter(
    (sign) => !sign.category || !hiddenCategories.includes(sign.category)
  )

  // Filter signs along route
  const filteredSigns = activeSigns.filter((sign) => {
    if (selectedCategoryFilter === 'ALL') return true
    return sign.category === selectedCategoryFilter
  })

  // Sign stats & category options
  const prohibitoryCount = routeSigns.filter((s) => s.category === 'PROHIBITORY').length
  const warningCount = routeSigns.filter((s) => s.category === 'WARNING').length
  const isProhibitoryHidden = hiddenCategories.includes('PROHIBITORY')
  const isWarningHidden = hiddenCategories.includes('WARNING')
  const categoryOptions = [
    { id: 'ALL', label: t('map_page.groups.ALL'), count: activeSigns.length },
    {
      id: 'WARNING',
      label: t('map_page.groups.W'),
      count: activeSigns.filter((s) => s.category === 'WARNING').length,
    },
    {
      id: 'PROHIBITORY',
      label: t('map_page.groups.P'),
      count: activeSigns.filter((s) => s.category === 'PROHIBITORY').length,
    },
    {
      id: 'MANDATORY',
      label: t('map_page.groups.R'),
      count: activeSigns.filter((s) => s.category === 'MANDATORY').length,
    },
    {
      id: 'INFORMATION',
      label: t('map_page.groups.I'),
      count: activeSigns.filter((s) => s.category === 'INFORMATION').length,
    },
  ]
  const activeCategoryOption =
    categoryOptions.find((cat) => cat.id === selectedCategoryFilter) ?? categoryOptions[0]

  return (
    <motion.aside
      initial={{ opacity: 0, y: -12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.97 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      aria-label={t('map_page.route_panel.aria_label')}
      className={`absolute top-20 left-4 z-[1000] w-[calc(100%-32px)] sm:w-96 max-h-[calc(100%-6rem)] rounded-2xl shadow-2xl border backdrop-blur-md overflow-visible flex flex-col ${
        isDark
          ? 'bg-[#071317]/95 border-white/10 text-white shadow-black/60'
          : 'bg-white/95 border-[#E8E4E3] text-gray-900 shadow-slate-300/60'
      }`}
    >
      {/* Top Banner Accent (clipped cleanly to panel's 15px inner radius) */}
      <div
        className="absolute top-0 inset-x-0 h-4 rounded-t-[15px] overflow-hidden pointer-events-none z-10"
        aria-hidden="true"
      >
        <div className="h-1.5 w-full bg-[#007b8b] dark:bg-[#00c4de]" />
      </div>

      {canSaveRoute && isSaveViewOpen && !isRouteSaved ? (
        <form onSubmit={handleSubmitSave} className="pt-1.5 flex flex-col max-h-[calc(100vh-12rem)]">
          {/* Save View Header */}
          <div className="px-4 py-3 border-b border-[#E8E4E3] dark:border-white/10 flex items-center justify-between gap-3">
            <h2 className="text-sm sm:text-base font-extrabold tracking-tight">
              {t('map_page.route_panel.save_modal_title')}
            </h2>
            <button
              type="button"
              onClick={handleCancelSaveView}
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              title={t('map_page.route_panel.save_route_cancel')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Save View Body */}
          <div className="p-4 space-y-3 overflow-y-auto">
            <div>
              <label className="block text-xs font-bold mb-1.5">
                {t('map_page.route_panel.save_route_name_label')}
              </label>
              <input
                type="text"
                value={routeTitle}
                onChange={(e) => setRouteTitle(e.target.value)}
                placeholder={t('map_page.route_panel.save_route_title_placeholder')}
                autoFocus
                className={`w-full px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border outline-hidden transition-colors ${
                  isDark
                    ? 'bg-white/[0.04] border-white/15 text-[#00c4de] focus:border-[#00c4de]'
                    : 'bg-gray-50/70 border-gray-200 text-[#007b8b] focus:border-[#007b8b]'
                }`}
              />
            </div>

            <div
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold ${
                isDark
                  ? 'bg-white/[0.03] border-white/10 text-gray-200'
                  : 'bg-gray-50/70 border-gray-200 text-gray-800'
              }`}
            >
              <span className="text-[#007b8b] dark:text-[#00c4de] shrink-0">
                {activeVehicleOption.icon}
              </span>
              <span>
                {t('map_page.route_panel.save_route_vehicle_prefix')}{' '}
                {activeVehicleOption.label}
              </span>
              <span className="text-[#007b8b] dark:text-[#00c4de] font-bold">
                • {formatDistance(route.distance)}
              </span>
            </div>

            <div>
              <div className="text-xs font-bold">
                {t('map_page.route_panel.filter_rules_title')}
              </div>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">
                {t('map_page.route_panel.filter_rules_desc')}
              </p>

              <div className="mt-2.5 space-y-2">
                {saveCategoryCards.map((cat) => {
                  const isChecked = saveCategories.includes(cat.id)
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleToggleSaveCategory(cat.id)}
                      className={`w-full text-left px-3 py-2 rounded-xl border flex items-center gap-2.5 transition-all cursor-pointer ${
                        isChecked
                          ? `${cat.activeBorderClass} ${
                              isDark ? 'bg-white/[0.04]' : 'bg-white shadow-2xs'
                            }`
                          : isDark
                          ? 'border-white/10 bg-white/[0.02] hover:bg-white/[0.04]'
                          : 'border-gray-200 bg-gray-50/50 hover:bg-gray-100/70'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${cat.iconBoxClass}`}
                      >
                        {cat.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold leading-tight">{cat.title}</div>
                      </div>
                      <span
                        className={`w-4 h-4 rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                          isChecked
                            ? `${cat.checkboxBgClass} text-white`
                            : 'border-gray-300 dark:border-white/25 bg-transparent'
                        }`}
                      >
                        {isChecked && <Check weight="bold" className="w-2.5 h-2.5" />}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Save View Footer */}
          <div className="p-3 px-4 border-t border-[#E8E4E3] dark:border-white/10">
            <button
              type="submit"
              disabled={isSavingRoute || saveCategories.length === 0}
              className="w-full py-2.5 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] dark:bg-[#00c4de] dark:hover:bg-[#38dbf1] text-white dark:text-black transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSavingRoute
                ? t('map_page.route_panel.saving_route')
                : t('map_page.route_panel.save_route_submit')}
            </button>
          </div>
        </form>
      ) : (
        <>
          {/* Top Bar: Vehicle Selector & Close */}
          <div className="pt-4 p-3 px-4 border-b border-inherit flex items-center justify-between gap-3 bg-gray-50/50 dark:bg-white/[0.02]">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
            {t('map_page.route_panel.vehicle')}
          </span>
          <div ref={vehicleDropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setIsVehicleDropdownOpen((prev) => !prev)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                isDark
                  ? 'bg-white/10 border-white/15 text-white hover:bg-white/15'
                  : 'bg-white border-gray-200 text-[#007b8b] hover:bg-gray-50 shadow-2xs'
              }`}
            >
              {activeVehicleOption.icon}
              <span>{activeVehicleOption.label}</span>
              <CaretDown
                weight="bold"
                className={`w-3 h-3 text-gray-400 transition-transform ${
                  isVehicleDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isVehicleDropdownOpen && (
              <div
                className={`absolute left-0 top-full mt-1.5 w-44 rounded-xl border shadow-xl z-30 py-1 backdrop-blur-md ${
                  isDark
                    ? 'bg-[#071317]/95 border-white/15 text-gray-100 shadow-black/60'
                    : 'bg-white/95 border-[#E8E4E3] text-gray-900 shadow-slate-300/60'
                }`}
              >
                {vehicleOptions.map((opt) => {
                  const isSelected = opt.id === normalizedVehicleMode
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setIsVehicleDropdownOpen(false)
                        if (opt.id !== normalizedVehicleMode) {
                          onChangeVehicleMode(opt.id)
                        }
                      }}
                      className={`w-full px-3 py-2 text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#007b8b]/10 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de]'
                          : isDark
                          ? 'hover:bg-white/5 text-gray-200'
                          : 'hover:bg-gray-100/80 text-gray-700'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {opt.icon}
                        <span>{opt.label}</span>
                      </span>
                      {isSelected && <Check weight="bold" className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1">
          {canSaveRoute && (
            <button
              type="button"
              onClick={handleToggleSaveForm}
              disabled={isSavingRoute}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${
                isRouteSaved
                  ? 'text-[#007b8b] dark:text-[#00c4de] bg-[#007b8b]/10 dark:bg-[#00c4de]/15'
                  : 'text-gray-400 hover:text-[#007b8b] dark:hover:text-[#00c4de] hover:bg-black/5 dark:hover:bg-white/5'
              }`}
              title={
                isRouteSaved
                  ? t('map_page.route_panel.saved_route')
                  : t('map_page.route_panel.save_route')
              }
            >
              <BookmarkSimple
                weight={isRouteSaved ? 'fill' : 'bold'}
                className="w-4 h-4"
              />
            </button>
          )}
          <button
            type="button"
            onClick={onClearRoute}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
            title={t('map_page.route_panel.clear_route')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Destination Place Info Header (Google Maps Style) */}
      <div className="p-4 pb-3 border-b border-inherit">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border tracking-wide uppercase ${category.colorClass}`}
            >
              <MapPin weight="bold" className="w-3 h-3" />
              <span>{category.label}</span>
            </div>
            <h2 className="text-base font-extrabold tracking-tight mt-1 truncate">
              {destination.title}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2 leading-relaxed">
              {destination.address || t('map_page.place_detail.default_address')}
            </p>
          </div>

          <button
            type="button"
            onClick={handleCopyAddress}
            className="p-1.5 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/5 text-gray-600 dark:text-gray-300 transition-colors shrink-0 cursor-pointer"
            title={
              copied
                ? t('map_page.place_detail.copied_address')
                : t('map_page.place_detail.copy_address')
            }
          >
            {copied ? (
              <Check weight="bold" className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy weight="bold" className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Primary Metrics Strip (Large ETA & Distance) */}
      <div className="p-4 py-3 border-b border-inherit bg-gray-50/30 dark:bg-white/[0.01]">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black tracking-tight text-[#007b8b] dark:text-[#00c4de]">
              {formatDuration(displayMinutes)}
            </span>
            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
              ({formatDistance(route.distance)})
            </span>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
            <Clock className="w-3 h-3" />
            <span>{t('map_page.route_panel.optimal_route')}</span>
          </div>
        </div>
      </div>

      {/* Tabs Header: Biển báo (Count) vs Chi tiết bước rẽ (Count) */}
      <div className="flex border-b border-inherit bg-gray-50/50 dark:bg-white/[0.02]">
        <button
          type="button"
          onClick={() => setActiveTab('SIGNS')}
          className={`flex-1 py-2 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'SIGNS'
              ? 'border-[#007b8b] dark:border-[#00c4de] text-[#007b8b] dark:text-[#00c4de] bg-white/40 dark:bg-white/5'
              : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
          }`}
        >
          <Signpost weight="bold" className="w-3.5 h-3.5" />
          <span>
            {t('map_page.route_panel.signs_tab', {
              count: activeSigns.length,
            })}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('STEPS')}
          className={`flex-1 py-2 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'STEPS'
              ? 'border-[#007b8b] dark:border-[#00c4de] text-[#007b8b] dark:text-[#00c4de] bg-white/40 dark:bg-white/5'
              : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
          }`}
        >
          <ArrowBendUpRight weight="bold" className="w-3.5 h-3.5" />
          <span>
            {t('map_page.route_panel.steps_tab', {
              count: route.steps.length,
            })}
          </span>
        </button>
      </div>

      {/* Tab 1 Content: Traffic Signs */}
      {activeTab === 'SIGNS' && (
        <div className="p-3 flex flex-col">
          {/* Quick Sign Summary Toggle Pills */}
          {(prohibitoryCount > 0 || warningCount > 0) && (
            <div className="flex items-center gap-2 mb-2 text-[11px] font-semibold">
              {prohibitoryCount > 0 && (
                <button
                  type="button"
                  onClick={() => onToggleCategory?.('PROHIBITORY')}
                  aria-pressed={!isProhibitoryHidden}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-all cursor-pointer ${
                    isProhibitoryHidden
                      ? 'bg-gray-100 dark:bg-white/5 text-gray-400 dark:text-gray-500 border-gray-200 dark:border-white/10 hover:bg-gray-200/70 dark:hover:bg-white/10'
                      : 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20 hover:bg-red-500/15'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors ${
                      isProhibitoryHidden
                        ? 'border-gray-300 dark:border-white/20 bg-transparent'
                        : 'border-red-500 bg-red-500 text-white'
                    }`}
                  >
                    {!isProhibitoryHidden && <Check weight="bold" className="w-2.5 h-2.5" />}
                  </span>
                  <span>
                    {t('map_page.route_panel.prohibitory_count', {
                      count: prohibitoryCount,
                    })}
                  </span>
                </button>
              )}
              {warningCount > 0 && (
                <button
                  type="button"
                  onClick={() => onToggleCategory?.('WARNING')}
                  aria-pressed={!isWarningHidden}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-all cursor-pointer ${
                    isWarningHidden
                      ? 'bg-gray-100 dark:bg-white/5 text-gray-400 dark:text-gray-500 border-gray-200 dark:border-white/10 hover:bg-gray-200/70 dark:hover:bg-white/10'
                      : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 hover:bg-amber-500/15'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors ${
                      isWarningHidden
                        ? 'border-gray-300 dark:border-white/20 bg-transparent'
                        : 'border-amber-500 bg-amber-500 text-white'
                    }`}
                  >
                    {!isWarningHidden && <Check weight="bold" className="w-2.5 h-2.5" />}
                  </span>
                  <span>
                    {t('map_page.route_panel.warning_count', {
                      count: warningCount,
                    })}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Category Filter Dropdown */}
          <div ref={categoryDropdownRef} className="relative mb-2">
            <button
              type="button"
              onClick={() => setIsCategoryDropdownOpen((prev) => !prev)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                isDark
                  ? 'bg-white/5 border-white/15 text-white hover:bg-white/10'
                  : 'bg-white border-gray-200 text-gray-800 hover:bg-gray-50 shadow-2xs'
              }`}
            >
              <span className="truncate">
                {activeCategoryOption.label} ({activeCategoryOption.count})
              </span>
              <CaretDown
                weight="bold"
                className={`w-3.5 h-3.5 text-gray-400 shrink-0 transition-transform ${
                  isCategoryDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isCategoryDropdownOpen && (
              <div
                className={`absolute left-0 right-0 top-full mt-1.5 rounded-xl border shadow-xl z-50 py-1 max-h-52 overflow-y-auto backdrop-blur-md ${
                  isDark
                    ? 'bg-[#071317]/95 border-white/15 text-gray-100 shadow-black/60'
                    : 'bg-white/95 border-[#E8E4E3] text-gray-900 shadow-slate-300/60'
                }`}
              >
                {categoryOptions.map((cat) => {
                  const isSelected = cat.id === selectedCategoryFilter
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategoryFilter(cat.id)
                        setIsCategoryDropdownOpen(false)
                      }}
                      className={`w-full px-3 py-2 text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#007b8b]/10 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de]'
                          : isDark
                          ? 'hover:bg-white/5 text-gray-200'
                          : 'hover:bg-gray-100/80 text-gray-700'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span className="truncate">{cat.label}</span>
                        <span className="text-[11px] font-mono text-gray-400 dark:text-gray-500">
                          ({cat.count})
                        </span>
                      </span>
                      {isSelected && <Check weight="bold" className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Signs list */}
          <div className="max-h-36 sm:max-h-40 overflow-y-auto space-y-1.5 pr-1 mt-1">
            {filteredSigns.length > 0 ? (
              filteredSigns.map((sign) => (
                <button
                  key={sign.id}
                  type="button"
                  onClick={() => onFocusSign?.(sign)}
                  className={`w-full flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                    isDark
                      ? 'bg-white/[0.03] border-white/5 hover:border-[#00c4de] hover:bg-white/[0.06]'
                      : 'bg-white border-gray-100 hover:border-[#007b8b] hover:bg-gray-50'
                  }`}
                >
                  <img
                    src={sign.imageUrl}
                    alt={sign.name}
                    className="w-7 h-7 object-contain shrink-0"
                    onError={(e) => {
                      ;(e.target as HTMLElement).style.display = 'none'
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11.5px] font-bold truncate leading-tight">{sign.name}</div>
                    <div className="text-[10px] font-mono text-gray-500 dark:text-gray-400 mt-0.5">
                      {sign.signCode}
                    </div>
                  </div>
                </button>
              ))
            ) : (
              <div className="text-xs text-gray-400 py-3 text-center italic">
                {t('map_page.route_panel.no_signs_in_category')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2 Content: Turn-by-Turn Steps */}
      {activeTab === 'STEPS' && (
        <div className="p-3">
          <div className="max-h-40 sm:max-h-44 overflow-y-auto space-y-1 pr-1">
            {route.steps.map((st, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  if (st.maneuver?.location) {
                    onFocusStep?.(st.maneuver.location)
                  }
                }}
                className={`w-full text-left flex items-start gap-2.5 p-2 rounded-xl border border-transparent transition-all cursor-pointer ${
                  isDark
                    ? 'hover:bg-white/5 hover:border-white/10 active:bg-white/10'
                    : 'hover:bg-gray-50 hover:border-gray-200 active:bg-gray-100'
                }`}
              >
                <div className="w-6 h-6 rounded-lg bg-[#007b8b]/10 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de] flex items-center justify-center shrink-0 mt-0.5">
                  {getManeuverIcon(st.maneuver?.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[11.5px] font-medium text-gray-800 dark:text-gray-200 leading-snug">
                    {st.instruction}
                  </div>
                  <div className="text-[10px] text-gray-400 font-mono mt-0.5">
                    {formatDistance(st.distance)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
        </>
      )}
    </motion.aside>
  )
}
