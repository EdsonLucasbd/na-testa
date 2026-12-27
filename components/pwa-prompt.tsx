'use client'

import { useEffect, useState } from 'react'
import { useSerwist } from '@serwist/turbopack/react'

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export function PwaPrompt({ visible }: { visible: boolean }) {
  const { serwist } = useSerwist()
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [ready, setReady] = useState(false)
  const [update, setUpdate] = useState(false)
  const [ios] = useState(() => {
    if (typeof navigator === 'undefined' || typeof window === 'undefined') return false
    const isAppleMobile = /iphone|ipad|ipod/i.test(navigator.userAgent)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
    return isAppleMobile && !isStandalone
  })
  const [iosHelp, setIosHelp] = useState(false)

  useEffect(() => {
    const readyTimer = window.setTimeout(() => {
      try { setReady(window.localStorage.getItem('na-testa:played-once') === 'yes') } catch { setReady(false) }
    }, 0)
    const onInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', onInstallPrompt)

    return () => {
      window.clearTimeout(readyTimer)
      window.removeEventListener('beforeinstallprompt', onInstallPrompt)
    }
  }, [])

  useEffect(() => {
    if (!serwist || !('serviceWorker' in navigator)) return
    const onWaiting = () => { if (navigator.serviceWorker.controller) setUpdate(true) }
    serwist.addEventListener('waiting', onWaiting)
    void serwist.update()
    void navigator.serviceWorker.getRegistration('/').then((registration) => {
      if (registration?.waiting && navigator.serviceWorker.controller) setUpdate(true)
    })
    return () => serwist.removeEventListener('waiting', onWaiting)
  }, [serwist])

  async function install() {
    if (!installPrompt) return
    await installPrompt.prompt()
    const choice = await installPrompt.userChoice
    if (choice.outcome === 'accepted') setInstallPrompt(null)
  }

  function updateApp() {
    if (!update || !serwist) return
    const reloadOnControllerChange = () => window.location.reload()
    navigator.serviceWorker.addEventListener('controllerchange', reloadOnControllerChange, { once: true })
    serwist.messageSkipWaiting()
  }

  if (!visible || !ready) return null
  if (update) return <aside className="pwa-prompt"><span className="pwa-icon">↻</span><div><strong>Nova versão disponível</strong><small>Atualize antes da próxima rodada.</small></div><button onClick={updateApp}>Atualizar</button></aside>
  if (installPrompt) return <aside className="pwa-prompt"><span className="pwa-icon">＋</span><div><strong>Leve o jogo com você</strong><small>Adicione o Na Testa à tela inicial.</small></div><button onClick={install}>Instalar</button></aside>
  if (ios) return <aside className="pwa-prompt ios-prompt"><span className="pwa-icon">＋</span><div><strong>Instale na tela inicial</strong><small>Toque em Compartilhar e depois em “Adicionar à Tela de Início”.</small>{iosHelp && <small className="ios-extra">No Safari: o ícone de compartilhar fica na barra inferior.</small>}</div><button onClick={() => setIosHelp((value) => !value)}>{iosHelp ? 'Entendi' : 'Como?'}</button></aside>
  return null
}
