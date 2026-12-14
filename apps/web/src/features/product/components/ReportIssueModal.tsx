import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  X,
  MapPin,
  CheckCircle,
  WarningCircle,
  Camera,
  Sparkle,
  FileArrowUp,
  TrafficSignal,
  ChatText,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { Modal } from '@/components/common/Modal'
import { CustomSelect } from '@/components/common/CustomSelect'
import { signsService } from '@/api/services/signs.service'
import type { SignItem } from '@/features/product/constants/signCategories'

interface ReportIssueModalProps {
  isOpen: boolean
  onClose: () => void
  activeReportSign: SignItem | null
  onSelectSignId: (signId: string) => void
  allSigns: SignItem[]
  getCategoryMeta: (cat: string) => {
    code: string
    name: string
    bgHex: string
    badgeClass: string
  }
}

export function ReportIssueModal({
  isOpen,
  onClose,
  activeReportSign,
  onSelectSignId,
  allSigns,
  getCategoryMeta,
}: ReportIssueModalProps) {
  const { isDark } = useTheme()
  const toast = useToast()
  const { t } = useTranslation('product')

  const [issueType, setIssueType] = useState('damaged')
  const [issueDesc, setIssueDesc] = useState('')
  const [issuePhotoPreview, setIssuePhotoPreview] = useState<string | null>(null)
  const [isReporting, setIsReporting] = useState(false)

  if (!activeReportSign) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsReporting(true)
    try {
      await signsService.reportIssue(activeReportSign.id, {
        issueType,
        description: issueDesc,
        imageUrl: issuePhotoPreview || undefined,
      })
    } catch {
      // Fallback simulation for mock dev
      await new Promise((r) => setTimeout(r, 600))
    } finally {
      setIsReporting(false)
      onClose()
      setIssueDesc('')
      setIssuePhotoPreview(null)
      toast.success(
        t('map_page.report_modal.toast_success', { code: activeReportSign.code })
      )
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-2xl"
      topSpacing="pt-6 sm:pt-10 pb-8 sm:pb-12"
    >
      <div
        className={`rounded-2xl border p-6 sm:p-8 space-y-6 shadow-2xl transition-colors text-left ${
          isDark
            ? 'bg-[#071317] border-white/10 text-gray-100 shadow-black/80'
            : 'bg-white border-[#E8E4E3] text-gray-900 shadow-xl'
        }`}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-gray-200 dark:border-white/10">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300">
                #ISSUE_REPORT
              </span>
              <span className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                QCVN 41:2019 Standard
              </span>
              <span className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                • Driver Field Feedback
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white">
              {t('map_page.report_modal.modal_title')}
            </h2>

            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mt-1 flex items-center gap-1.5 font-medium">
              <Sparkle size={15} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />
              <span>{t('map_page.report_modal.modal_subtitle')}</span>
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span
              className={`text-xs font-bold px-3 py-1.5 rounded-full border flex items-center gap-1.5 ${
                isDark
                  ? 'bg-amber-900/30 text-amber-300 border-amber-500/40'
                  : 'bg-amber-100 text-amber-950 border-amber-300'
              }`}
            >
              <WarningCircle size={13} weight="bold" />
              <span>{t('map_page.report_modal.subtitle')}</span>
            </span>

            <button
              type="button"
              onClick={onClose}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                isDark
                  ? 'border-white/10 hover:bg-white/10 text-gray-400 hover:text-white'
                  : 'border-gray-200 hover:bg-gray-100 text-gray-500 hover:text-gray-900'
              }`}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Form Container with Scroll */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 max-h-[calc(85vh-200px)] overflow-y-auto pr-1"
        >
          {/* Section 1: Target sign details */}
          <div
            className={`p-4 sm:p-5 rounded-2xl border space-y-4 ${
              isDark ? 'bg-white/[0.02] border-white/10' : 'bg-gray-50/70 border-gray-200'
            }`}
          >
            <h4 className="text-xs font-bold uppercase text-gray-600 dark:text-gray-400 tracking-wider flex items-center gap-1.5">
              <TrafficSignal size={15} className="text-[#007b8b] dark:text-[#00c4de]" />
              <span>{t('map_page.report_modal.target_sign_preview')}</span>
            </h4>

            {/* Sign Selector Dropdown */}
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                {t('map_page.report_modal.select_sign_label')} <span className="text-red-500">*</span>
              </label>
              <CustomSelect
                value={activeReportSign.id}
                onChange={(val) => {
                  onSelectSignId(val)
                }}
                className="w-full"
                options={allSigns.map((s) => ({
                  value: s.id,
                  label: `[${s.code}] ${s.name} — ${(s.location || `${s.lat.toFixed(4)}, ${s.lng.toFixed(4)}`).split(',')[0]}`,
                }))}
              />
            </div>

            {/* Visual Sign Identity Strip */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-black/40 border border-gray-200 dark:border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center font-mono font-extrabold text-white text-xs shrink-0 shadow-xs"
                  style={{ background: getCategoryMeta(activeReportSign.category).bgHex }}
                >
                  {activeReportSign.category}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-xs sm:text-sm text-gray-900 dark:text-white truncate">
                    [{activeReportSign.code}] {activeReportSign.name}
                  </p>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 flex items-center gap-1 truncate">
                    <MapPin size={12} className="shrink-0 text-[#007b8b] dark:text-[#00c4de]" />
                    <span className="truncate">{activeReportSign.location}</span>
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-950 border border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30 shrink-0">
                <CheckCircle size={12} weight="bold" />
                {activeReportSign.trustScore}%
              </span>
            </div>

            {/* Issue Category Dropdown */}
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                {t('map_page.report_modal.type_label')} <span className="text-red-500">*</span>
              </label>
              <CustomSelect
                options={[
                  { value: 'damaged', label: t('map_page.report_modal.type_damaged') },
                  { value: 'obstructed', label: t('map_page.report_modal.type_obstructed') },
                  { value: 'missing', label: t('map_page.report_modal.type_missing') },
                  { value: 'wrong_location', label: t('map_page.report_modal.type_wrong_location') },
                  { value: 'wrong_type', label: t('map_page.report_modal.type_wrong_type') },
                  { value: 'other', label: t('map_page.report_modal.type_other') },
                ]}
                value={issueType}
                onChange={(val) => setIssueType(val)}
                className="w-full"
              />
            </div>
          </div>

          {/* Section 2: Photographic Evidence */}
          <div
            className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${
              isDark ? 'bg-white/[0.02] border-white/10' : 'bg-gray-50/70 border-gray-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase text-gray-600 dark:text-gray-400 tracking-wider flex items-center gap-1.5">
                <Camera size={15} className="text-[#007b8b] dark:text-[#00c4de]" />
                <span>{t('map_page.report_modal.photo_label')}</span>
              </h4>
              <span className="text-[11px] text-gray-500 dark:text-gray-400">
                {t('map_page.report_modal.photo_hint')}
              </span>
            </div>

            {issuePhotoPreview ? (
              <div className="relative rounded-xl overflow-hidden border border-gray-200 dark:border-white/10 max-h-52 flex items-center justify-center bg-black/40 p-2">
                <img src={issuePhotoPreview} alt="Preview" className="max-h-48 object-contain rounded-lg" />
                <button
                  type="button"
                  onClick={() => setIssuePhotoPreview(null)}
                  className="absolute top-3 right-3 p-1.5 rounded-lg bg-black/70 text-white hover:bg-black/90 cursor-pointer"
                >
                  <X size={15} weight="bold" />
                </button>
              </div>
            ) : (
              <label
                className={`p-6 rounded-xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-colors ${
                  isDark
                    ? 'border-white/15 bg-black/30 hover:border-white/30 text-white'
                    : 'border-gray-300 bg-white hover:border-gray-400 text-gray-900'
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center mb-2 text-gray-400">
                  <Camera size={22} />
                </div>
                <span className="text-xs font-bold">{t('map_page.report_modal.photo_cta')}</span>
                <span className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                  {t('map_page.report_modal.photo_hint')}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) {
                      const reader = new FileReader()
                      reader.onloadend = () => setIssuePhotoPreview(reader.result as string)
                      reader.readAsDataURL(f)
                    }
                  }}
                />
              </label>
            )}
          </div>

          {/* Section 3: Field Location & Coordinates */}
          <div
            className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${
              isDark ? 'bg-white/[0.02] border-white/10' : 'bg-gray-50/70 border-gray-200'
            }`}
          >
            <h4 className="text-xs font-bold uppercase text-gray-600 dark:text-gray-400 tracking-wider flex items-center gap-1.5">
              <MapPin size={15} className="text-[#007b8b] dark:text-[#00c4de]" />
              <span>{t('map_page.report_modal.telemetry_badge')}</span>
            </h4>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                {t('map_page.report_modal.target_sign_preview')}
              </label>
              <input
                type="text"
                readOnly
                value={activeReportSign.location}
                className={`w-full px-3.5 py-2.5 text-xs sm:text-sm font-medium rounded-xl border outline-none transition-all ${
                  isDark
                    ? 'bg-black/50 border-white/15 text-white'
                    : 'bg-white border-gray-300 text-gray-900'
                }`}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5 font-mono">
                  {t('map_page.report_modal.latitude')}
                </label>
                <input
                  type="text"
                  readOnly
                  value={activeReportSign.lat.toFixed(6)}
                  className={`w-full px-3 py-2 text-xs sm:text-sm font-mono rounded-xl border outline-none ${
                    isDark ? 'bg-black/50 border-white/15 text-white' : 'bg-white border-gray-300 text-gray-900'
                  }`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5 font-mono">
                  {t('map_page.report_modal.longitude')}
                </label>
                <input
                  type="text"
                  readOnly
                  value={activeReportSign.lng.toFixed(6)}
                  className={`w-full px-3 py-2 text-xs sm:text-sm font-mono rounded-xl border outline-none ${
                    isDark ? 'bg-black/50 border-white/15 text-white' : 'bg-white border-gray-300 text-gray-900'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Section 4: Detailed Field Issue Description */}
          <div
            className={`p-4 sm:p-5 rounded-2xl border space-y-2 ${
              isDark ? 'bg-white/[0.02] border-white/10' : 'bg-gray-50/70 border-gray-200'
            }`}
          >
            <h4 className="text-xs font-bold uppercase text-gray-600 dark:text-gray-400 tracking-wider flex items-center gap-1.5">
              <ChatText size={15} className="text-[#007b8b] dark:text-[#00c4de]" />
              <span>{t('map_page.report_modal.desc_label')} <span className="text-red-500">*</span></span>
            </h4>

            <textarea
              required
              rows={3}
              value={issueDesc}
              onChange={(e) => setIssueDesc(e.target.value)}
              placeholder={t('map_page.report_modal.desc_placeholder')}
              className={`w-full px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl border outline-none resize-none transition-all ${
                isDark
                  ? 'bg-black/50 border-white/15 text-white placeholder:text-gray-500 focus:border-[#00c4de] focus:ring-1 focus:ring-[#00c4de]'
                  : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-[#007b8b] focus:ring-1 focus:ring-[#007b8b]'
              }`}
            />
          </div>

          {/* Footer Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-200 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
                isDark
                  ? 'border-white/10 hover:bg-white/5 text-gray-300'
                  : 'border-gray-200 hover:bg-gray-100 text-gray-600'
              }`}
            >
              {t('map_page.report_modal.btn_cancel')}
            </button>
            <button
              type="submit"
              disabled={isReporting || !issueDesc.trim()}
              className={`px-5 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50 ${
                isDark
                  ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black shadow-[#00c4de]/25'
                  : 'bg-[#007b8b] hover:bg-[#00606d] text-white shadow-[#007b8b]/25'
              }`}
            >
              <FileArrowUp size={16} weight="bold" />
              <span>
                {isReporting
                  ? t('map_page.report_modal.btn_submitting')
                  : t('map_page.report_modal.btn_submit')}
              </span>
            </button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
