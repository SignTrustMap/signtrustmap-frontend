import { useTranslation } from 'react-i18next'
import { AnimatePresence } from 'motion/react'
import { useTheme } from '@/context/ThemeContext'
import { useAuth } from '@/context/AuthContext'
import { ErrorBoundary } from '@shared/ui'
import {
  ProductMapFloatingControls,
  GuestCtaBanner,
  DestinationSearchBar,
  NavigationRoutePanel,
  PlaceDetailCard,
  CropImagePreviewModal,
} from './components'
import { useProductMap } from './hooks/useProductMap'

/**
 * Main Interactive Traffic Sign Map & Turn-by-turn Navigation Page
 *
 * Flow 1 (Mobile Navigation Alignment):
 * - Guest Users: Public viewport signs view with S3 representative icons & field crop thumbnails.
 *   Destination search bar is hidden; Guest CTA banner prompts sign in.
 * - Authenticated Users: Destination search bar unlocked (saved places, recent searches, address search).
 *   Route calculation (Car/Bike), polyline rendering, signs along route, turn-by-turn directions,
 *   and step-by-step active navigation mode with upcoming sign alerts.
 */
export default function ProductMap() {
  const { isDark } = useTheme()
  const { isAuthenticated } = useAuth()
  const { t } = useTranslation('product')

  const {
    mapContainerRef,
    userCoordinate,
    selectedDestination,
    isPlaceDetailOpen,
    isLoadingRoute,
    activeRoute,
    routeSigns,
    hiddenRouteCategories,
    setHiddenRouteCategories,
    originName,
    vehicleMode,
    previewCropUrl,
    setPreviewCropUrl,
    savedRoutes,
    activeSavedRouteId,
    isSavingRoute,
    fetchSavedRoutes,
    handleSelectDestination,
    handleSelectSavedRoute,
    handleSaveCurrentRoute,
    handleDeleteSavedRoute,
    handleRequestDirections,
    handleClosePlaceDetail,
    handleChangeVehicleMode,
    handleClearRoute,
    handleToggleRouteCategory,
    handleRecenter,
    handleCenterOnUser,
    handleZoomIn,
    handleZoomOut,
    handleFocusSign,
    handleFocusStep,
  } = useProductMap({ isDark, t, isAuthenticated })

  return (
    <div
      className={`w-full flex-1 min-h-0 relative isolate flex flex-col overflow-hidden transition-colors ${
        isDark ? 'bg-[#030708] text-gray-100' : 'bg-[#F8F7F7] text-gray-900'
      }`}
    >
      <ErrorBoundary
        variant="card"
        title={t('map_page.error_boundary_title')}
        description={t('map_page.error_boundary_desc')}
      >
        {/* Leaflet Canvas */}
        <div ref={mapContainerRef} className="w-full flex-1 h-full z-0" />

            {/* TOP-LEFT: Floating Destination Search Bar (FOR AUTHENTICATED USERS) */}
            {isAuthenticated && (
              <div className="absolute top-4 left-4 z-[1000] w-full max-w-md">
                <DestinationSearchBar
                  selectedDestination={selectedDestination}
                  onSelectDestination={handleSelectDestination}
                  onClearDestination={handleClearRoute}
                  savedRoutes={savedRoutes}
                  onSelectSavedRoute={handleSelectSavedRoute}
                  onDeleteSavedRoute={handleDeleteSavedRoute}
                  onRefreshSavedRoutes={fetchSavedRoutes}
                  isDark={isDark}
                />
              </div>
            )}

            {/* Google Maps Controls: Bottom-Right (GPS + Zoom Stack) */}
            <ProductMapFloatingControls
              onRecenter={handleRecenter}
              onCenterOnUser={handleCenterOnUser}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              hasUserLocation={Boolean(userCoordinate)}
              hasActiveRoute={Boolean(activeRoute)}
              isDark={isDark}
            />

            {/* BOTTOM-LEFT: Guest Invitation Banner (ONLY FOR GUEST USERS) */}
            {!isAuthenticated && <GuestCtaBanner isDark={isDark} />}

            {/* Left Panels with smooth enter & exit transitions */}
            <AnimatePresence mode="wait">
              {/* TOP-LEFT: Place Detail Card (WHEN DESTINATION IS SELECTED & NOT ROUTING) */}
              {isPlaceDetailOpen && selectedDestination && !activeRoute && (
                <PlaceDetailCard
                  key={`place-${selectedDestination.id || selectedDestination.title}`}
                  place={selectedDestination}
                  userCoordinate={userCoordinate}
                  onRequestDirections={handleRequestDirections}
                  onClose={handleClosePlaceDetail}
                  onCenterMap={handleRecenter}
                  isLoadingRoute={isLoadingRoute}
                  isDark={isDark}
                />
              )}

              {/* TOP-LEFT: Navigation Route Info Panel (WHEN ROUTE IS ACTIVE) */}
              {activeRoute && selectedDestination && (
                <NavigationRoutePanel
                  key={`route-${selectedDestination.id || selectedDestination.title}`}
                  route={activeRoute}
                  destination={selectedDestination}
                  originName={originName}
                  routeSigns={routeSigns}
                  vehicleMode={vehicleMode}
                  onChangeVehicleMode={handleChangeVehicleMode}
                  onClearRoute={handleClearRoute}
                  onFocusSign={handleFocusSign}
                  onFocusStep={handleFocusStep}
                  hiddenCategories={hiddenRouteCategories}
                  onToggleCategory={handleToggleRouteCategory}
                  onSetHiddenCategories={setHiddenRouteCategories}
                  canSaveRoute={isAuthenticated}
                  isRouteSaved={Boolean(activeSavedRouteId)}
                  isSavingRoute={isSavingRoute}
                  onSaveRoute={handleSaveCurrentRoute}
                  onUnsaveRoute={
                    activeSavedRouteId
                      ? () => handleDeleteSavedRoute(activeSavedRouteId)
                      : undefined
                  }
                  isDark={isDark}
                />
              )}
            </AnimatePresence>
      </ErrorBoundary>

      {/* Lightbox Modal for Real Camera Crop Images */}
      <CropImagePreviewModal
        imageUrl={previewCropUrl}
        onClose={() => setPreviewCropUrl(null)}
        isDark={isDark}
      />
    </div>
  )
}
