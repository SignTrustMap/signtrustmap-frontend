import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { DocumentPageLayout, type DocumentSection } from '@/components/common/DocumentPageLayout'

export default function PrivacyPage() {
  const { t } = useTranslation('legal')

  const sections = useMemo(
    () => (t('privacy.sections', { returnObjects: true }) as DocumentSection[]) || [],
    [t]
  )

  return (
    <DocumentPageLayout
      title={t('privacy.title')}
      tocTitle={t('privacy.toc_title')}
      sections={sections}
    />
  )
}
