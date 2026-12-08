import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { X, ArrowSquareOut } from '@phosphor-icons/react'
import { ModalPortal } from '@/components/common/ModalPortal'

interface CropImagePreviewModalProps {
  imageUrl: string | null
  onClose: () => void
  isDark: boolean
}

export function CropImagePreviewModal({ imageUrl, onClose, isDark }: CropImagePreviewModalProps) {
  const { t, i18n } = useTranslation('product')
  const isEn = i18n.language?.startsWith('en')

  useEffect(() => {
    if (!imageUrl) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [imageUrl, onClose])

  if (!imageUrl) return null

  return (
    <ModalPortal>
      <div
        role="dialog"
        aria-modal="true"
        onClick={onClose}
        className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150"
      >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative max-w-md w-full rounded-2xl overflow-hidden shadow-2xl border ${
          isDark
            ? 'bg-[#0A171C] border-white/10 text-white'
            : 'bg-white border-[#E8E4E3] text-gray-900'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-5 py-3.5 border-b ${
            isDark ? 'border-white/10' : 'border-gray-100'
          }`}
        >
          <h3 className="text-sm font-bold">{t('map_page.crop_modal.title')}</h3>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isDark
                ? 'text-gray-400 hover:text-white hover:bg-white/10'
                : 'text-gray-400 hover:text-gray-700 hover:bg-gray-100'
            }`}
            aria-label={isEn ? 'Close' : 'Đóng'}
          >
            <X className="w-4 h-4" weight="bold" />
          </button>
        </div>

        {/* Image Content */}
        <div
          className={`p-6 flex items-center justify-center min-h-[220px] ${
            isDark ? 'bg-black/40' : 'bg-gray-50'
          }`}
        >
          <img
            src={imageUrl}
            alt={t('map_page.crop_modal.image_alt')}
            className="min-w-[140px] min-h-[140px] max-h-[55vh] max-w-full rounded-xl object-contain shadow-sm"
          />
        </div>

        {/* Footer */}
        <div
          className={`px-5 py-3 flex items-center justify-end border-t text-xs ${
            isDark ? 'border-white/10' : 'border-gray-100'
          }`}
        >
          <a
            href={imageUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold whitespace-nowrap bg-[#007b8b] hover:bg-[#00606d] text-white transition-colors"
          >
            <span>{t('map_page.crop_modal.open_original')}</span>
            <ArrowSquareOut className="w-3.5 h-3.5 shrink-0" weight="bold" />
          </a>
        </div>
      </div>
    </div>
    </ModalPortal>
  )
}
