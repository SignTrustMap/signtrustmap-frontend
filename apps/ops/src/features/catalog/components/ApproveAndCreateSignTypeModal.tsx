import React, { useState, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ModalPortal } from '@/components/common/ModalPortal'
import CustomSelect, { type OptionItem } from '@/components/common/CustomSelect'
import {
  CheckCircle,
  X,
  Sparkle,
  ArrowsClockwise,
  ShieldCheck,
  CircleNotch,
} from '@phosphor-icons/react'
import type { MissingSignTypeReport } from '@/data/catalogData'
import type { SignCategoryItem, ApproveAndCreateSignTypeInput } from '@/api/services/catalog.service'

interface ApproveAndCreateSignTypeModalProps {
  isOpen: boolean
  report: MissingSignTypeReport | null
  categories: SignCategoryItem[]
  onClose: () => void
  onSubmit: (payload: ApproveAndCreateSignTypeInput, triggerReprocess: boolean) => Promise<void>
  isSubmitting?: boolean
}

export const ApproveAndCreateSignTypeModal: React.FC<ApproveAndCreateSignTypeModalProps> = ({
  isOpen,
  report,
  categories,
  onClose,
  onSubmit,
  isSubmitting = false,
}) => {
  const { t, i18n } = useTranslation('ops')

  const shapeOptions: OptionItem[] = useMemo(
    () => [
      { value: 'Circle', label: t('ops:catalog_comp.shape_circle') },
      { value: 'Triangle', label: t('ops:catalog_comp.shape_triangle_equilateral') },
      { value: 'Rectangle', label: t('ops:catalog_comp.shape_rectangle_square') },
      { value: 'Octagon', label: t('ops:catalog_comp.shape_octagon') },
      { value: 'Diamond', label: t('ops:catalog_comp.shape_diamond') },
    ],
    [t]
  )

  const colorOptions: OptionItem[] = useMemo(
    () => [
      { value: 'Red-White', label: t('ops:catalog_comp.color_red_white') },
      { value: 'Blue-White', label: t('ops:catalog_comp.color_blue_white') },
      { value: 'Yellow-Black', label: t('ops:catalog_comp.color_yellow_black') },
      { value: 'Green-White', label: t('ops:catalog_comp.color_green_white') },
      { value: 'Black-White', label: t('ops:catalog_comp.color_black_white') },
    ],
    [t]
  )
  const [signCode, setSignCode] = useState('')
  const [nameVi, setNameVi] = useState('')
  const [nameEn, setNameEn] = useState('')
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('1')
  const [shape, setShape] = useState<string>('Circle')
  const [colorScheme, setColorScheme] = useState<string>('Red-White')
  const [description, setDescription] = useState('')
  const [aiLabelPrompt, setAiLabelPrompt] = useState('')
  const [staffNotes, setStaffNotes] = useState('')
  const [triggerReprocess, setTriggerReprocess] = useState(true)

  // Populate initial values when report changes
  useEffect(() => {
    if (report) {
      setSignCode('')
      setNameVi('')
      setNameEn('')
      setDescription(
        report.reporterNote
          ? t('ops:catalog_comp.default_desc_with_note', { note: report.reporterNote })
          : t('ops:catalog_comp.default_desc_no_note')
      )

      const rawShape = report.suggestedShape || (report as any).shape || (report as any).suggested_shape
      if (rawShape) {
        const lowerS = rawShape.toLowerCase()
        if (lowerS.includes('triang')) setShape('Triangle')
        else if (lowerS.includes('rect')) setShape('Rectangle')
        else if (lowerS.includes('squar')) setShape('Square')
        else if (lowerS.includes('octag')) setShape('Octagon')
        else setShape('Circle')
      } else {
        setShape('Circle')
      }

      const rawColor = report.suggestedColorScheme || (report as any).colorScheme || (report as any).suggested_color_scheme || (report as any).color_scheme || (report as any).color
      if (rawColor) {
        const lowerC = rawColor.toLowerCase()
        if (lowerC.includes('blue') && lowerC.includes('white')) setColorScheme('Blue-White')
        else if (lowerC.includes('yellow')) setColorScheme('Yellow-Black')
        else if (lowerC.includes('green')) setColorScheme('Green-White')
        else if (lowerC.includes('black')) setColorScheme('Black-White')
        else setColorScheme('Red-White')
      } else {
        setColorScheme('Red-White')
      }

      if (report.proposedCategoryId) {
        setSelectedCategoryId(String(report.proposedCategoryId))
      } else if (categories.length > 0) {
        setSelectedCategoryId(String(categories[0].id))
      }

      setAiLabelPrompt(
        report.clipPrompt ||
          t('ops:catalog_comp.default_ai_prompt', {
            shape: report.suggestedShape || 'circle',
            color: report.suggestedColorScheme || 'red and white',
            label: report.tempLabel,
          })
      )
      setStaffNotes(t('ops:catalog_comp.default_staff_notes_approve', { id: report.id }))
    }
  }, [report, categories, t])

  if (!isOpen || !report) return null

  const categoryOptions: OptionItem[] = categories.map((cat) => ({
    value: String(cat.id),
    label: `${i18n.language?.startsWith('en') ? cat.nameEn || cat.nameVi : cat.nameVi} (${cat.code})`,
  }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!signCode.trim() || !nameVi.trim()) return

    const normalizedCode = signCode.trim().match(/^T\.xxx$/i) ? 'T.xxx' : signCode.trim().toUpperCase()
    const payload: ApproveAndCreateSignTypeInput = {
      signCode: normalizedCode,
      nameVi: nameVi.trim(),
      nameEn: nameEn.trim() || nameVi.trim(),
      proposedCategoryId: Number(selectedCategoryId) || undefined,
      categoryId: Number(selectedCategoryId) || undefined,
      suggestedShape: shape,
      shape,
      suggestedColorScheme: colorScheme,
      colorScheme,
      description: description.trim(),
      aiLabelPrompt: aiLabelPrompt.trim(),
      staffNotes: staffNotes.trim(),
      allowedVehicles: ['CAR', 'MOTORCYCLE', 'TRUCK', 'BUS', 'BICYCLE'],
    }

    await onSubmit(payload, triggerReprocess)
  }

  return (
    <ModalPortal>
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/15 rounded-2xl max-w-3xl w-full p-5 sm:p-6 space-y-5 shadow-2xl relative my-6 animate-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col text-left overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-200 dark:border-white/10 pb-4 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <ShieldCheck size={24} weight="bold" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-white/10">
                    {t('ops:catalog_comp.report_badge', { id: report.id })}
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {t('ops:catalog_comp.admin_role_badge')}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white mt-0.5">
                  {t('ops:catalog_comp.approve_create_modal_title')}
                </h3>
              </div>
            </div>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="text-gray-400 hover:text-gray-700 dark:hover:text-white p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer disabled:opacity-50"
            >
              <X size={20} weight="bold" />
            </button>
          </div>

          {/* Form Content - Scrollable */}
          <form id="approve-sign-form" onSubmit={handleSubmit} className="overflow-y-auto space-y-4 pr-1 text-xs">
            {/* Evidence Header Comparison */}
            <div className="p-3.5 rounded-xl border border-[#007b8b]/20 dark:border-[#00c4de]/20 bg-[#007b8b]/5 dark:bg-[#00c4de]/5 flex flex-col sm:flex-row gap-4 items-center">
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <div className="w-14 h-14 rounded-lg overflow-hidden border border-gray-200 dark:border-white/10 bg-black/20 shrink-0">
                  <img
                    src={report.sampleImageUrl}
                    alt={report.tempLabel}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-mono text-gray-500 uppercase block">
                    {t('ops:catalog_comp.field_evidence_label')}
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white truncate block text-xs">
                    {report.tempLabel}
                  </span>
                  <span className="text-[11px] text-gray-500 dark:text-gray-400">
                    {report.roadAddress || `${report.lat.toFixed(4)}°, ${report.lng.toFixed(4)}°`}
                  </span>
                </div>
              </div>
              <div className="text-[11px] text-gray-600 dark:text-gray-300 sm:border-l sm:border-gray-200 sm:dark:border-white/10 sm:pl-4">
                {t('ops:catalog_comp.approve_create_workflow_hint')}
              </div>
            </div>

            {/* Core Sign Identifiers */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-gray-700 dark:text-gray-300 font-semibold mb-1">
                  {t('ops:catalog_comp.sign_code_label')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={signCode}
                  onChange={(e) => setSignCode(e.target.value.toUpperCase())}
                  placeholder={t('ops:catalog_comp.sign_code_placeholder')}
                  className="w-full px-3 py-2 bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#007b8b] font-mono font-bold text-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-gray-700 dark:text-gray-300 font-semibold mb-1">
                  {t('ops:catalog_comp.name_vi_label')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={nameVi}
                  onChange={(e) => setNameVi(e.target.value)}
                  placeholder={t('ops:catalog_comp.name_vi_placeholder')}
                  className="w-full px-3 py-2 bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#007b8b] text-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-gray-700 dark:text-gray-300 font-semibold mb-1">
                  {t('ops:catalog_comp.name_en_label')}
                </label>
                <input
                  type="text"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  placeholder={t('ops:catalog_comp.name_en_placeholder')}
                  className="w-full px-3 py-2 bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#007b8b] text-gray-900 dark:text-white"
                />
              </div>
            </div>

            {/* Category & Visual Attributes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-gray-700 dark:text-gray-300 font-semibold mb-1">
                  {t('ops:catalog_comp.category_label')} <span className="text-red-500">*</span>
                </label>
                <CustomSelect
                  options={categoryOptions.length > 0 ? categoryOptions : [{ value: '1', label: t('ops:catalog_comp.cat_prohibitory') }]}
                  value={selectedCategoryId}
                  onChange={setSelectedCategoryId}
                  size="sm"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-gray-700 dark:text-gray-300 font-semibold mb-1">
                  {t('ops:catalog_comp.shape_label')}
                </label>
                <CustomSelect
                  options={shapeOptions}
                  value={shape}
                  onChange={setShape}
                  size="sm"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-gray-700 dark:text-gray-300 font-semibold mb-1">
                  {t('ops:catalog_comp.color_scheme_label')}
                </label>
                <CustomSelect
                  options={colorOptions}
                  value={colorScheme}
                  onChange={setColorScheme}
                  size="sm"
                  className="w-full"
                />
              </div>
            </div>

            {/* Technical Description */}
            <div>
              <label className="block text-gray-700 dark:text-gray-300 font-semibold mb-1">
                {t('ops:catalog_comp.tech_desc_label')}
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('ops:catalog_comp.tech_desc_placeholder')}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#007b8b] text-gray-900 dark:text-white"
              />
            </div>

            {/* AI Vision Label Prompt */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-gray-700 dark:text-gray-300 font-semibold flex items-center gap-1.5">
                  <Sparkle size={14} className="text-[#007b8b] dark:text-[#00c4de]" />
                  <span>{t('ops:catalog_comp.ai_prompt_title')}</span>
                </label>
                <span className="text-[10px] text-gray-400 font-mono">
                  {t('ops:catalog_comp.ai_prompt_hint')}
                </span>
              </div>
              <textarea
                rows={2}
                value={aiLabelPrompt}
                onChange={(e) => setAiLabelPrompt(e.target.value)}
                placeholder={t('ops:catalog_comp.ai_prompt_placeholder')}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#007b8b] font-mono text-[11px] text-gray-900 dark:text-white"
              />
            </div>

            {/* Staff / Admin Audit Notes */}
            <div>
              <label className="block text-gray-700 dark:text-gray-300 font-semibold mb-1">
                {t('ops:catalog_comp.staff_notes_label')}
              </label>
              <textarea
                rows={2}
                value={staffNotes}
                onChange={(e) => setStaffNotes(e.target.value)}
                placeholder={t('ops:catalog_comp.staff_notes_placeholder')}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#007b8b] text-gray-900 dark:text-white"
              />
            </div>

            {/* Candidate Reprocessing Checkbox */}
            <div className="p-3 rounded-xl border border-blue-200 dark:border-blue-500/20 bg-blue-50/50 dark:bg-blue-500/5 flex items-start gap-3">
              <input
                type="checkbox"
                id="trigger-reprocess-cb"
                checked={triggerReprocess}
                onChange={(e) => setTriggerReprocess(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-[#007b8b] focus:ring-[#007b8b] cursor-pointer"
              />
              <label htmlFor="trigger-reprocess-cb" className="text-xs text-gray-800 dark:text-gray-200 cursor-pointer">
                <span className="font-bold flex items-center gap-1 text-[#007b8b] dark:text-[#00c4de]">
                  <ArrowsClockwise size={14} weight="bold" />
                  {t('ops:catalog_comp.reprocess_checkbox_title')}
                </span>
                <span className="text-[11px] text-gray-500 dark:text-gray-400 block mt-0.5">
                  {t('ops:catalog_comp.reprocess_checkbox_desc')}
                </span>
              </label>
            </div>
          </form>

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-3 border-t border-gray-200 dark:border-white/10 shrink-0">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {t('ops:catalog_comp.btn_cancel')}
            </button>

            <button
              type="submit"
              form="approve-sign-form"
              disabled={isSubmitting || !signCode.trim() || !nameVi.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <CircleNotch size={16} className="animate-spin" />
                  <span>{t('ops:catalog_comp.btn_publishing_catalog')}</span>
                </>
              ) : (
                <>
                  <CheckCircle size={16} weight="bold" />
                  <span>
                    {t('ops:catalog_comp.btn_confirm_approve_publish', {
                      code: signCode || t('ops:catalog_comp.new_sign_fallback'),
                    })}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  )
}

export default ApproveAndCreateSignTypeModal
