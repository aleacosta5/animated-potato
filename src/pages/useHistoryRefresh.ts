import { useEffect, useEffectEvent, useRef } from 'react'

export function useHistoryRefresh(refresh: () => void) {
  const heading = useRef<HTMLHeadingElement>(null)
  const previousFocus = useRef<Element | null>(null)
  const refreshHistory = useEffectEvent(refresh)

  useEffect(() => {
    if (previousFocus.current && !previousFocus.current.isConnected && document.activeElement === document.body) {
      heading.current?.focus()
    }
    previousFocus.current = null
  })

  useEffect(() => {
    let timer: number | undefined
    const scheduleRefresh = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        previousFocus.current = document.activeElement
        refreshHistory()
      }, 50)
    }
    window.addEventListener('storage', scheduleRefresh)
    return () => {
      window.removeEventListener('storage', scheduleRefresh)
      window.clearTimeout(timer)
    }
  }, [])

  return heading
}
