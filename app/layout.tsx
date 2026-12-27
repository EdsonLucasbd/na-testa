import type { Metadata } from 'next'

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { SerwistProvider } from '@serwist/turbopack/react'
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: 'Na Testa — Quem é você dessa vez?',
  description: 'Coloque o celular na testa, receba as dicas e adivinhe. Um jogo de festa para jogar com a turma.',
  applicationName: 'Na Testa',
  appleWebApp: { capable: true, title: 'Na Testa', statusBarStyle: 'default' },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={cn("antialiased", "font-sans")}
    >
      <body>
        <SerwistProvider swUrl="/serwist/sw.js" reloadOnOnline={false} options={{ scope: '/', updateViaCache: 'none' }}>
          <ThemeProvider>{children}</ThemeProvider>
        </SerwistProvider>
      </body>
    </html>
  )
}
