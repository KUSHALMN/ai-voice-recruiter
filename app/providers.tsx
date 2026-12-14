'use client'

import { SessionProvider } from 'next-auth/react'
import { Toaster } from 'react-hot-toast'
import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter, usePathname } from 'next/navigation'
import { playButtonTik } from '@/lib/audio/uiSounds'

function AuthListener({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session && pathname === '/login') {
        const isAdmin = session.user.email?.includes('admin')
        const targetRoute = isAdmin ? '/admin' : '/dashboard'
        router.replace(targetRoute)
      }
      
      if (event === 'SIGNED_OUT' && pathname !== '/login') {
        router.replace('/login')
      }
    })

    return () => subscription.unsubscribe()
  }, [router, pathname])

  return <>{children}</>
}

function GlobalTouchSound() {
  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null
      if (!target) return
      const interactive = target.closest(
        'button, [role="button"], a[href], input[type="submit"], input[type="button"]'
      ) as HTMLButtonElement | HTMLElement | null
      if (!interactive) return
      if ('disabled' in interactive && (interactive as HTMLButtonElement).disabled) return
      if (interactive.getAttribute('aria-disabled') === 'true') return
      playButtonTik()
    }

    document.addEventListener('pointerdown', handlePointerDown, { capture: true, passive: true })
    return () => document.removeEventListener('pointerdown', handlePointerDown, { capture: true })
  }, [])

  return null
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider refetchInterval={0} refetchOnWindowFocus={false}>
      <GlobalTouchSound />
      <AuthListener>
        {children}
      </AuthListener>
      <Toaster position="top-right" />
    </SessionProvider>
  )
}