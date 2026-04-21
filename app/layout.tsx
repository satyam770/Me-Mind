import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'mind. — your second brain',
  description: 'Save links, notes, and ideas. AI-powered organization.',
  icons: { icon: '/favicon.svg' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  )
}
