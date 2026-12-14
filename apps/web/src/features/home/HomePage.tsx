import { useTheme } from '@/context/ThemeContext'
import { HeroSection } from './components/HeroSection'
import { TopographicTransitionSection } from './components/TopographicTransitionSection'
import { MapPreviewSection } from './components/MapPreviewSection'
import { MobileDownloadSection } from './components/MobileDownloadSection'

/**
 * Community Portal landing page orchestrating hero, pillars, map preview, and mobile CTA sections.
 */
export default function Home() {
  const { isDark } = useTheme()

  return (
    <div className={`flex flex-col min-h-screen transition-colors ${isDark ? 'bg-[#030708] text-white' : 'bg-[#F8F7F7] text-gray-900'}`}>
      <HeroSection />
      <TopographicTransitionSection />
      <MapPreviewSection />
      <MobileDownloadSection />
    </div>
  )
}
