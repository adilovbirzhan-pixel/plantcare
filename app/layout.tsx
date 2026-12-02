import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'PlantCare — уход за комнатными растениями',
  description: 'Каталог комнатных растений и ИИ-помощник по уходу за ними.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ru"><body>{children}</body></html>
}
