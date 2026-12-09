import { useState, useRef, useEffect, useCallback } from 'react'
import { AnimatePresence } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { MagnifyingGlass, X, NavigationArrow } from '@phosphor-icons/react'
import type { ApiPlace } from '@shared/types'
import type { SavedRouteItem } from '@/api/services/saved-routes.service'
import { placesService } from '@/api/services/places.service'
import { PlaceSearchDropdown } from './PlaceSearchDropdown'

interface DestinationSearchBarProps {
  onSelectDestination: (place: ApiPlace) => void
  selectedDestination: ApiPlace | null
  onClearDestination: () => void
  savedRoutes?: SavedRouteItem[]
  onSelectSavedRoute?: (route: SavedRouteItem) => void
  onDeleteSavedRoute?: (id: string) => void
  onRefreshSavedRoutes?: () => void
  isDark: boolean
}

export function DestinationSearchBar({
  onSelectDestination,
  selectedDestination,
  onClearDestination,
  savedRoutes = [],
  onSelectSavedRoute,
  onDeleteSavedRoute,
  onRefreshSavedRoutes,
  isDark,
}: DestinationSearchBarProps) {
  const { t } = useTranslation('product')
  const [query, setQuery] = useState(selectedDestination?.title || '')
  const [isOpen, setIsOpen] = useState(false)
  const [savedPlaces, setSavedPlaces] = useState<ApiPlace[]>([])
  const [recentSearches, setRecentSearches] = useState<ApiPlace[]>([])
  const [searchResults, setSearchResults] = useState<ApiPlace[]>([])
  const [isSearching, setIsSearching] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const isInputFocusedRef = useRef(false)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Synchronize search input text when selectedDestination changes externally
  useEffect(() => {
    if (!selectedDestination) {
      setQuery('')
    } else if (!isInputFocusedRef.current && selectedDestination.title) {
      setQuery(selectedDestination.title)
    }
  }, [selectedDestination])

  // Load initial saved & recent places
  const loadUserPlaces = useCallback(async () => {
    try {
      const [saved, recent] = await Promise.all([
        placesService.getSavedPlaces(),
        placesService.getRecentSearches(10),
      ])

      setSavedPlaces(
        saved.map((p) => ({
          id: p.id,
          title: p.label,
          address: p.address,
          latitude: p.latitude,
          longitude: p.longitude,
          type: 'saved',
        }))
      )

      setRecentSearches(
        recent.map((r) => ({
          id: r.id,
          title: r.query,
          address: r.address,
          latitude: r.latitude,
          longitude: r.longitude,
          type: 'recent',
        }))
      )
    } catch (err) {
      console.warn('[Places] Could not load user places:', err)
    }
  }, [])

  useEffect(() => {
    loadUserPlaces()
  }, [loadUserPlaces])

  // Handle outside click to close dropdown
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  const executeSearch = useCallback(async (val: string) => {
    const trimmed = val.trim()
    if (trimmed.length < 2) {
      setSearchResults([])
      setIsSearching(false)
      return
    }

    setIsSearching(true)
    try {
      const results = await placesService.searchAddresses(trimmed, 10)
      setSearchResults(results)
    } catch {
      setSearchResults([])
    } finally {
      setIsSearching(false)
    }
  }, [])

  // Debounced search when query changes
  const handleQueryChange = (val: string) => {
    setQuery(val)

    // When the user modifies or clears the search text while a destination is active,
    // immediately dismiss the previous route/place panel so it doesn't overlap the recommendations
    if (selectedDestination && val !== selectedDestination.title) {
      onClearDestination()
    }

    setIsOpen(true)

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)

    // When search text is emptied, clear search results (will show Saved & Recent places)
    if (val.trim() === '') {
      setSearchResults([])
      setIsSearching(false)
      return
    }

    if (val.trim().length < 2) {
      setSearchResults([])
      setIsSearching(false)
      return
    }

    setIsSearching(true)
    debounceTimerRef.current = setTimeout(() => {
      executeSearch(val)
    }, 300)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (searchResults.length > 0) {
        handleSelectPlace(searchResults[0])
      } else {
        if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
        executeSearch(query)
      }
    }
  }

  const handleSelectPlace = (place: ApiPlace) => {
    setQuery(place.title)
    setIsOpen(false)
    onSelectDestination(place)
    // Persist to recent searches
    placesService.saveRecentSearch(place)
  }

  const handleSelectSavedRoute = (route: SavedRouteItem) => {
    setQuery(route.destinationName || route.title)
    setIsOpen(false)
    onSelectSavedRoute?.(route)
  }

  const handleDeleteRecent = async (id: string) => {
    setRecentSearches((prev) => prev.filter((p) => p.id !== id))
    try {
      await placesService.deleteRecentSearch(id)
    } catch (err) {
      console.error('Failed to delete recent search:', err)
    }
  }

  const handleClearAllRecent = async () => {
    setRecentSearches([])
    try {
      await placesService.clearAllRecentSearches()
    } catch (err) {
      console.error('Failed to clear all recent searches:', err)
    }
  }

  const handleClear = () => {
    setQuery('')
    setSearchResults([])
    setIsOpen(false)
    onClearDestination()
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full max-w-md pointer-events-auto"
    >
      <div
        className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl shadow-xl border backdrop-blur-md transition-all ${
          isDark
            ? 'bg-[#071317]/90 border-white/15 text-white shadow-black/40 focus-within:border-[#00c4de]'
            : 'bg-white/95 border-[#E8E4E3] text-gray-900 shadow-slate-300/50 focus-within:border-[#007b8b]'
        }`}
      >
        <div className="w-8 h-8 rounded-xl bg-[#007b8b]/10 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de] flex items-center justify-center shrink-0">
          {selectedDestination ? (
            <NavigationArrow weight="fill" className="w-4 h-4 text-[#007b8b] dark:text-[#00c4de]" />
          ) : (
            <MagnifyingGlass weight="bold" className="w-4 h-4 text-[#007b8b] dark:text-[#00c4de]" />
          )}
        </div>

        <input
          type="text"
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={(e) => {
            isInputFocusedRef.current = true
            loadUserPlaces()
            onRefreshSavedRoutes?.()
            // If already viewing an active destination/route, do not show the recommend dropdown
            // until the user actually modifies or deletes the text!
            if (selectedDestination) {
              setIsOpen(false)
              e.target.select()
            } else {
              setIsOpen(true)
              if (query.trim().length >= 2 && searchResults.length === 0 && !isSearching) {
                executeSearch(query)
              }
            }
          }}
          onBlur={() => {
            isInputFocusedRef.current = false
          }}
          placeholder={t('map_page.destination_search_placeholder')}
          className="flex-1 bg-transparent text-xs sm:text-sm font-medium outline-hidden placeholder:text-gray-400 placeholder:text-xs"
        />

        {query || selectedDestination ? (
          <button
            type="button"
            onClick={handleClear}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors cursor-pointer"
            title={t('map_page.clear_search')}
          >
            <X className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      <AnimatePresence>
        {isOpen && (
          <PlaceSearchDropdown
            query={query}
            savedRoutes={savedRoutes}
            savedPlaces={savedPlaces}
            recentSearches={recentSearches}
            searchResults={searchResults}
            isSearching={isSearching}
            onSelectPlace={handleSelectPlace}
            onSelectSavedRoute={handleSelectSavedRoute}
            onDeleteSavedRoute={onDeleteSavedRoute}
            onDeleteRecent={handleDeleteRecent}
            onClearAllRecent={handleClearAllRecent}
            isDark={isDark}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
