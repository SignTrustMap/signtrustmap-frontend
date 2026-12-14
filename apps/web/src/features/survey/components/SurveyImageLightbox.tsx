import { X } from '@phosphor-icons/react'
import { Modal } from '@/components/common/Modal'

interface SurveyImageLightboxProps {
  imageUrl: string | null
  alt: string
  onClose: () => void
}

/**
 * Lightbox modal for zooming submission photos or detected sign crops.
 */
export function SurveyImageLightbox({ imageUrl, alt, onClose }: SurveyImageLightboxProps) {
  return (
    <Modal isOpen={Boolean(imageUrl)} onClose={onClose} maxWidth="max-w-3xl">
      <div className="relative rounded-2xl overflow-hidden bg-black border border-white/15 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 z-10 p-2 rounded-full bg-black/70 text-white hover:bg-black transition-colors cursor-pointer"
        >
          <X size={18} />
        </button>
        {imageUrl && (
          <img
            src={imageUrl}
            alt={alt}
            className="w-full max-h-[82vh] object-contain mx-auto"
          />
        )}
      </div>
    </Modal>
  )
}
