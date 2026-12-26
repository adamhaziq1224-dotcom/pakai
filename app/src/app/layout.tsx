import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import './approved.css'
import './app.css'
import './ai.css'
import './dashboard.css'
import './feel.css'

export const metadata: Metadata = {
  title: 'PAKAI · Your closet, your style',
  description: 'Style what you own. Your closet, your style.',
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#582944' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><head><link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossOrigin="" /></head><body>{children}</body></html>
}
