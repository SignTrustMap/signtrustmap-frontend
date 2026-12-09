import { useTranslation } from 'react-i18next'
import { motion } from 'motion/react'
import { type ApiPlace } from '@shared/types'
import type { SavedRouteItem } from '@/api/services/saved-routes.service'
import {
  Clock,
  BookmarkSimple,
  MapPin,
  SpinnerGap,
  House,
  Briefcase,
  Path,
  X,
} from '@phosphor-icons/react'

interface PlaceSearchDropdownProps {
  query: string
  savedRoutes?: SavedRouteItem[]
  savedPlaces: ApiPlace[]
  recentSearches: ApiPlace[]
  searchResults: ApiPlace[]
  isSearching: boolean
  onSelectPlace: (place: ApiPlace) => void
  onSelectSavedRoute?: (route: SavedRouteItem) => void
  onDeleteSavedRoute?: (id: string) => void
  onDeleteRecent?: (id: string) => void
  onClearAllRecent?: () => void
  isDark: boolean
}

export function PlaceSearchDropdown({
  query,
  savedRoutes = [],
  savedPlaces,
  recentSearches,
  searchResults,
  isSearching,
  onSelectPlace,
  onSelectSavedRoute,
  onDeleteSavedRoute,
  onDeleteRecent,
  onClearAllRecent,
  isDark,
}: PlaceSearchDropdownProps) {
  const { t } = useTranslation('product')
  const isTyping = query.trim().length >= 2

  const getPlaceIcon = (place: ApiPlace) => {
    const titleLower = place.title.toLowerCase()
    if (titleLower.includes('nhà') || titleLower.includes('home')) {
      return <House weight="fill" className="w-4 h-4 text-emerald-500" />
    }
    if (titleLower.includes('cơ quan') || titleLower.includes('công ty') || titleLower.includes('work')) {
      return <Briefcase weight="fill" className="w-4 h-4 text-blue-500" />
    }
    if (place.type === 'saved') {
      return <BookmarkSimple weight="fill" className="w-4 h-4 text-amber-500" />
    }
    return <Clock weight="regular" className="w-4 h-4 text-gray-400" />
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -6, scale: 0.98 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className={`absolute left-0 right-0 top-full mt-2 rounded-2xl shadow-2xl border overflow-hidden p-1.5 z-[1500] backdrop-blur-md ${
        isDark
          ? 'bg-[#071317]/95 border-white/10 text-white shadow-black/60 divide-white/5'
          : 'bg-white/95 border-[#E8E4E3] text-gray-900 shadow-slate-300/60 divide-gray-100'
      }`}
    >
      <div className="max-h-[348px] overflow-y-auto pr-0.5">
      {/* Search results while typing */}
      {isTyping ? (
        <div className="p-2">
          {isSearching ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-gray-400">
              <SpinnerGap className="w-4 h-4 animate-spin text-[#007b8b] dark:text-[#00c4de]" />
              <span>{t('map_page.searching_places')}</span>
            </div>
          ) : searchResults.length > 0 ? (
            <div className="space-y-1">
              <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                {t('map_page.search_results_count', {
                  count: searchResults.length,
                })}
              </div>
              {searchResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectPlace(item)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-3 transition-colors cursor-pointer ${
                    isDark ? 'hover:bg-white/5' : 'hover:bg-gray-100/80'
                  }`}
                >
                  <div className="w-8 h-8 rounded-lg bg-[#007b8b]/10 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de] flex items-center justify-center shrink-0">
                    <MapPin weight="bold" className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold truncate">{item.title}</div>
                    <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                      {item.address}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-gray-400">
              {t('map_page.no_places_found', {
                query,
              })}
            </div>
          )}
        </div>
      ) : (
        /* Default suggestions: Saved Routes -> Saved Places -> Recent Searches */
        <div className="p-2 space-y-2">
          {/* Saved Routes (only rendered when account actually has saved routes) */}
          {savedRoutes.length > 0 && (
            <div className="pb-2">
              <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                {t('map_page.saved_routes')}
              </div>
              <div className="space-y-1">
                {savedRoutes.map((route) => {
                  const distanceKm =
                    route.distanceMeters != null
                      ? route.distanceMeters < 1000
                        ? `${Math.round(route.distanceMeters)} m`
                        : `${(route.distanceMeters / 1000).toFixed(1)} km`
                      : null
                  const durationMins =
                    route.durationSeconds != null
                      ? `${Math.max(1, Math.round(route.durationSeconds / 60))}p`
                      : null
                  const metrics = [distanceKm, durationMins].filter(Boolean).join(' • ')
                  const routePathLabel = [route.originName, route.destinationName]
                    .filter(Boolean)
                    .join(' → ')
                  const subtitle = [routePathLabel, metrics].filter(Boolean).join(' • ')

                  return (
                    <div
                      key={route.id}
                      className={`group/item w-full px-3 py-1 rounded-xl flex items-center gap-2 transition-colors ${
                        isDark ? 'hover:bg-white/5' : 'hover:bg-gray-100/80'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectSavedRoute?.(route)}
                        className="flex-1 min-w-0 text-left flex items-center gap-3 cursor-pointer py-1"
                      >
                        <div className="w-7 h-7 rounded-lg bg-[#007b8b]/10 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de] flex items-center justify-center shrink-0">
                          <Path weight="bold" className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold truncate">{route.title}</div>
                          {subtitle && (
                            <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                              {subtitle}
                            </div>
                          )}
                        </div>
                      </button>

                      {onDeleteSavedRoute && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onDeleteSavedRoute(route.id)
                          }}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 opacity-0 group-hover/item:opacity-100 transition-all cursor-pointer shrink-0"
                          title={t('map_page.delete_saved_route')}
                        >
                          <X size={13} weight="bold" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Saved Places */}
          {savedPlaces.length > 0 && (
            <div className={savedRoutes.length > 0 ? 'py-2' : 'pb-2'}>
              <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                {t('map_page.saved_places')}
              </div>
              <div className="space-y-1">
                {savedPlaces.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectPlace(item)}
                    className={`w-full text-left px-3 py-2 rounded-xl flex items-center gap-3 transition-colors cursor-pointer ${
                      isDark ? 'hover:bg-white/5' : 'hover:bg-gray-100/80'
                    }`}
                  >
                    <div className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-white/10 flex items-center justify-center shrink-0">
                      {getPlaceIcon(item)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold truncate">{item.title}</div>
                      <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                        {item.address}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Recent Searches */}
          {recentSearches.length > 0 ? (
            <div className={savedRoutes.length > 0 || savedPlaces.length > 0 ? 'pt-2' : ''}>
              <div className="flex items-center justify-between px-3 py-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  {t('map_page.recent_searches')}
                </span>
                {onClearAllRecent && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onClearAllRecent()
                    }}
                    className="text-[11px] font-semibold text-[#007b8b] dark:text-[#00c4de] hover:underline cursor-pointer transition-colors"
                  >
                    {t('map_page.clear_all_recent')}
                  </button>
                )}
              </div>
              <div className="space-y-1">
                {recentSearches.map((item) => (
                  <div
                    key={item.id}
                    className={`group/item w-full px-3 py-1 rounded-xl flex items-center gap-2 transition-colors ${
                      isDark ? 'hover:bg-white/5' : 'hover:bg-gray-100/80'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectPlace(item)}
                      className="flex-1 min-w-0 text-left flex items-center gap-3 cursor-pointer py-1"
                    >
                      <div className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-white/10 flex items-center justify-center shrink-0">
                        <Clock weight="regular" className="w-4 h-4 text-gray-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold truncate">{item.title}</div>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                          {item.address || t('map_page.previous_place')}
                        </div>
                      </div>
                    </button>

                    {onDeleteRecent && item.id && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onDeleteRecent(item.id)
                        }}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 opacity-0 group-hover/item:opacity-100 transition-all cursor-pointer shrink-0"
                        title={t('map_page.delete_recent_entry')}
                      >
                        <X size={13} weight="bold" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : savedPlaces.length === 0 && savedRoutes.length === 0 ? (
            <div className="py-6 text-center text-xs text-gray-400">
              {t('map_page.search_prompt')}
            </div>
          ) : null}
        </div>
      )}
      </div>
    </motion.div>
  )
}
