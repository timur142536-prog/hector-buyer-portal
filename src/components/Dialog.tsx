import { useLayoutEffect, useRef, type ReactNode, type TouchEvent } from 'react'
import { IconX } from '@tabler/icons-react'

export function Dialog({
  title,
  children,
  onClose,
  footer,
  onStep,
  pageId,
}: {
  title: string
  children: ReactNode
  onClose: () => void
  footer?: ReactNode
  onStep?: (delta: number) => void
  pageId?: number
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const start = useRef<{ x: number; y: number; handle: boolean } | null>(null)
  const backdrop = useRef(false)

  useLayoutEffect(() => {
    const node = ref.current!
    const trigger = document.activeElement
    node.showModal()
    document.body.classList.add('modal-open')
    return () => {
      node.close()
      document.body.classList.remove('modal-open')
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [])

  useLayoutEffect(() => {
    if (body.current) body.current.scrollTop = 0
  }, [pageId, title])

  function touchStart(event: TouchEvent) {
    const point = event.touches[0]
    start.current =
      point && event.touches.length === 1
        ? {
            x: point.clientX,
            y: point.clientY,
            handle: (event.target as Element).closest('.dialog-head') !== null,
          }
        : null
  }

  function touchEnd(event: TouchEvent) {
    const point = event.changedTouches[0]
    const from = start.current
    start.current = null
    if (!point || !from || event.touches.length) return
    const dx = point.clientX - from.x
    const dy = point.clientY - from.y
    if (from.handle && dy > 68 && dy > Math.abs(dx) * 1.5) onClose()
    else if (onStep && Math.abs(dx) > 54 && Math.abs(dx) > 2 * Math.abs(dy)) onStep(dx < 0 ? 1 : -1)
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      className={onStep ? 'detail-dialog' : ''}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onPointerDown={(event) => {
        backdrop.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (backdrop.current && event.target === event.currentTarget) onClose()
      }}
      onTouchStart={touchStart}
      onTouchEnd={touchEnd}
      onTouchCancel={() => {
        start.current = null
      }}
      onKeyDown={(event) => {
        if (!onStep || event.altKey || event.ctrlKey || event.metaKey) return
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault()
          onStep(event.key === 'ArrowRight' ? 1 : -1)
        }
      }}
    >
      <div className="dialog-panel">
        <header className="dialog-head">
          <h2 id="dialog-title">{title}</h2>
          <button aria-label="Закрыть" className="icon-btn close" onClick={onClose}>
            <IconX aria-hidden size={24} />
          </button>
        </header>
        <div ref={body} className="dialog-body">
          {children}
        </div>
        {footer && <footer className="dialog-footer">{footer}</footer>}
      </div>
    </dialog>
  )
}
