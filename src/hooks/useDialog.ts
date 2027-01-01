import { useEffect, useRef } from 'react'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])'

/** Closes a dialog with Escape and keeps keyboard focus inside it. Put the returned ref on the dialog element. */
export const useDialog = (isOpen: boolean, onClose: () => void) => {
    const ref = useRef<HTMLDivElement>(null)
    const close = useRef(onClose)
    useEffect(() => { close.current = onClose })

    useEffect(() => {
        const dialog = ref.current
        if (!isOpen || !dialog) return
        const opener = document.activeElement as HTMLElement | null
        if (!dialog.contains(opener)) dialog.focus()

        const onKeyDown = (event: KeyboardEvent) => {
            // Only the dialog on top reacts
            if ([...document.querySelectorAll('[role="dialog"]')].at(-1) !== dialog) return
            if (event.key === 'Escape') return close.current()
            if (event.key !== 'Tab') return

            const focusable = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.offsetParent)
            const first = focusable[0]
            const last = focusable.at(-1)
            const current = document.activeElement
            const leaving = !dialog.contains(current) || current === (event.shiftKey ? first : last) || (event.shiftKey && current === dialog)
            if (!first || !leaving) return
            event.preventDefault()
            ;(event.shiftKey ? last : first)?.focus()
        }
        document.addEventListener('keydown', onKeyDown)
        return () => {
            document.removeEventListener('keydown', onKeyDown)
            opener?.focus?.()
        }
    }, [isOpen])

    return ref
}
