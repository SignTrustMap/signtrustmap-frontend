import { useEffect, useMemo, useState } from 'react'
import { TrafficSignGraphic } from '@/features/catalog/components/TrafficSignGraphic'
import { resolveImageUrl, resolveRepresentativeSignUrl } from '@/features/product/utils/signUrlHelpers'

interface ReviewSignThumbnailProps {
  cropUrl?: string | null
  frameUrl?: string | null
  signCode?: string | null
  alt: string
  isDark: boolean
}

export function ReviewSignThumbnail({
  cropUrl,
  frameUrl,
  signCode,
  alt,
  isDark,
}: ReviewSignThumbnailProps) {
  const candidates = useMemo(() => {
    const list: string[] = []
    const primary = resolveImageUrl(cropUrl, signCode || undefined)
    const secondary = resolveImageUrl(frameUrl, signCode || undefined)
    const rep = resolveRepresentativeSignUrl(undefined, signCode || undefined)
    for (const url of [primary, secondary, rep]) {
      if (url && !list.includes(url)) list.push(url)
    }
    return list
  }, [cropUrl, frameUrl, signCode])

  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    setAttempt(0)
  }, [cropUrl, frameUrl, signCode])

  const currentSrc = candidates[attempt]

  return (
    <div
      className={`w-16 h-16 rounded-xl overflow-hidden shrink-0 border flex items-center justify-center ${
        isDark ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
      }`}
    >
      {currentSrc ? (
        <img
          src={currentSrc}
          alt={alt}
          onError={() => setAttempt((prev) => prev + 1)}
          className="w-full h-full object-cover"
        />
      ) : (
        <TrafficSignGraphic sign={{ code: signCode || 'QCVN' }} size={44} />
      )}
    </div>
  )
}
