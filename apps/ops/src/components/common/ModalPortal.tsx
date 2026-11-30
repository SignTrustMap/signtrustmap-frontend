import { type ReactNode, useEffect } from 'react'
import { createPortal } from 'react-dom'

interface ModalPortalProps {
  children: ReactNode
  lockScroll?: boolean
}

/**
 * ModalPortal: Renders modal dialogs and their backdrops directly into document.body
 * synchronously to guarantee immediate full-viewport coverage without a first-frame flash.
 */
export function ModalPortal({ children, lockScroll = true }: ModalPortalProps) {
  useEffect(() => {
    if (!lockScroll || typeof document === 'undefined') return
    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = originalOverflow
    }
  }, [lockScroll])

  if (typeof document === 'undefined') return null

  return createPortal(children, document.body)
}
