import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import type { NavigationRoute, RouteSign } from '@shared/types'
import {
  CaretDown,
  Signpost,
  ArrowBendUpRight,
  ArrowBendUpLeft,
  ArrowUp,
  ArrowUUpLeft,
  FlagCheckered,
  Check,
} from '@phosphor-icons/react'

interface RouteDetailsTabsProps {
  route: NavigationRoute
  routeSigns: RouteSign[]
  hiddenCategories: string[]
  onToggleCategory?: (category: string) => void
  onFocusSign?: (sign: RouteSign) => void
  onFocusStep?: (coord: [longitude: number, latitude: number]) => void
  isDark: boolean
  formatDistance: (meters: number) => string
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

export function RouteDetailsTabs({
  route,
  routeSigns,
  hiddenCategories,
  onToggleCategory,
  onFocusSign,
  onFocusStep,
  isDark,
  formatDistance,
}: RouteDetailsTabsProps) {
  const { t } = useTranslation('product')
  const [activeTab, setActiveTab] = useState<'SIGNS' | 'STEPS'>('SIGNS')
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('ALL')
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false)
  const categoryDropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(e.target as Node)) {
        setIsCategoryDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  const activeSigns = routeSigns.filter(
    (sign) => !sign.category || !hiddenCategories.includes(sign.category)
  )
  const filteredSigns = activeSigns.filter((sign) =>
    selectedCategoryFilter === 'ALL' ? true : sign.category === selectedCategoryFilter
  )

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
    <>
      {/* Tabs Header: Signs (Count) vs Turn-by-turn Steps (Count) */}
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
          <span>{t('map_page.route_panel.signs_tab', { count: activeSigns.length })}</span>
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
          <span>{t('map_page.route_panel.steps_tab', { count: route.steps.length })}</span>
        </button>
      </div>

      {/* Tab 1 Content: Traffic Signs */}
      {activeTab === 'SIGNS' && (
        <div className="p-3 flex flex-col">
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
                    className={`w-3.5 h-3.5 rounded-sm border flex items-center justify-center shrink-0 transition-colors ${
                      isProhibitoryHidden
                        ? 'border-gray-300 dark:border-white/20 bg-transparent'
                        : 'border-red-500 bg-red-500 text-white'
                    }`}
                  >
                    {!isProhibitoryHidden && <Check weight="bold" className="w-2.5 h-2.5" />}
                  </span>
                  <span>{t('map_page.route_panel.prohibitory_count', { count: prohibitoryCount })}</span>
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
                    className={`w-3.5 h-3.5 rounded-sm border flex items-center justify-center shrink-0 transition-colors ${
                      isWarningHidden
                        ? 'border-gray-300 dark:border-white/20 bg-transparent'
                        : 'border-amber-500 bg-amber-500 text-white'
                    }`}
                  >
                    {!isWarningHidden && <Check weight="bold" className="w-2.5 h-2.5" />}
                  </span>
                  <span>{t('map_page.route_panel.warning_count', { count: warningCount })}</span>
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
  )
}
