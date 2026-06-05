import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'solo — bin heute allein',
  description: 'finde spontan leute für heute',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  )
}
