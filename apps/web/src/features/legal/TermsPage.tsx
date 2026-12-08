import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { DocumentPageLayout, type DocumentSection } from '@/components/common/DocumentPageLayout'

export default function TermsPage() {
  const { t } = useTranslation('legal')

  const sections = useMemo(
    () => (t('terms.sections', { returnObjects: true }) as DocumentSection[]) || [],
    [t]
  )

  return (
    <DocumentPageLayout
      title={t('terms.title')}
      subtitle={t('terms.subtitle')}
      tocTitle={t('terms.toc_title')}
      sections={sections}
    />
  )
}
