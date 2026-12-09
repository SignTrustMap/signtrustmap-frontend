import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ModalPortal } from './ModalPortal'

interface FullScreenDropzoneProps {
  enabled?: boolean
  onDropFiles: (files: FileList) => void
  label?: string
}

function hasFileTransfer(e: DragEvent): boolean {
  const types = e.dataTransfer?.types
  if (!types) return false
  return Array.from(types).includes('Files')
}

export function FullScreenDropzone({
  enabled = true,
  onDropFiles,
  label,
}: FullScreenDropzoneProps) {
  const { t } = useTranslation()
  const displayLabel = label ?? t('ops:core.dropzone_label')
  const [isActive, setIsActive] = useState(false)
  const dragDepthRef = useRef(0)
  const onDropRef = useRef(onDropFiles)
  onDropRef.current = onDropFiles

  useEffect(() => {
    if (!enabled) {
      dragDepthRef.current = 0
      setIsActive(false)
      return
    }

    const handleDragEnter = (e: DragEvent) => {
      if (!hasFileTransfer(e)) return
      e.preventDefault()
      dragDepthRef.current += 1
      setIsActive(true)
    }

    const handleDragOver = (e: DragEvent) => {
      if (!hasFileTransfer(e)) return
      e.preventDefault()
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy'
      }
    }

    const handleDragLeave = (e: DragEvent) => {
      if (!hasFileTransfer(e)) return
      e.preventDefault()
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
      if (dragDepthRef.current === 0) {
        setIsActive(false)
      }
    }

    const handleDrop = (e: DragEvent) => {
      if (!hasFileTransfer(e)) return
      e.preventDefault()
      dragDepthRef.current = 0
      setIsActive(false)
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        onDropRef.current(e.dataTransfer.files)
      }
    }

    const handleReset = () => {
      dragDepthRef.current = 0
      setIsActive(false)
    }

    window.addEventListener('dragenter', handleDragEnter)
    window.addEventListener('dragover', handleDragOver)
    window.addEventListener('dragleave', handleDragLeave)
    window.addEventListener('drop', handleDrop)
    window.addEventListener('blur', handleReset)

    return () => {
      window.removeEventListener('dragenter', handleDragEnter)
      window.removeEventListener('dragover', handleDragOver)
      window.removeEventListener('dragleave', handleDragLeave)
      window.removeEventListener('drop', handleDrop)
      window.removeEventListener('blur', handleReset)
    }
  }, [enabled])

  if (!enabled || !isActive) return null

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[200] bg-black/45 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none animate-in fade-in duration-150">
        <div className="rounded-2xl border-2 border-dashed border-[#007b8b] dark:border-[#00c4de] bg-white/95 dark:bg-[#0A171C]/95 px-10 py-8 text-center shadow-2xl">
          <p className="text-sm sm:text-base font-bold text-[#007b8b] dark:text-[#00c4de]">
            {displayLabel}
          </p>
        </div>
      </div>
    </ModalPortal>
  )
}
