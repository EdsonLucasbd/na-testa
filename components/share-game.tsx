'use client'

import { useEffect, useState } from 'react'
import { Check, Copy, Share2, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'

export function ShareGame() {
  const [open, setOpen] = useState(false)
  const [url, setUrl] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open])

  async function share() {
    if (!url) return
    const content = { title: 'Na Testa', text: 'Bora jogar Na Testa comigo?', url }
    if (navigator.share) {
      try { await navigator.share(content) } catch { /* The player may dismiss the native share sheet. */ }
      return
    }
    await copyLink()
  }

  function openShare() {
    setUrl(window.location.origin)
    setCopied(false)
    setOpen(true)
  }

  async function copyLink() {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch { setCopied(false) }
  }

  return <>
    <button className="sound-button share-trigger" aria-label="Compartilhar jogo" onClick={openShare}><Share2 size={17}/></button>
    {open && <div className="share-backdrop" onClick={() => setOpen(false)}>
      <section className="share-dialog" role="dialog" aria-modal="true" aria-labelledby="share-title" onClick={(event) => event.stopPropagation()}>
        <button className="share-close" aria-label="Fechar" onClick={() => setOpen(false)}><X size={18}/></button>
        <div className="share-mark">nt<span>!</span></div>
        <p className="eyebrow">CHAME A TURMA</p>
        <h2 id="share-title">O jogo fica melhor junto.</h2>
        <p className="share-subtitle">Aponte a câmera para entrar no Na Testa.</p>
        {url && <div className="qr-frame"><QRCodeSVG value={url} size={208} level="M" marginSize={2} title="QR code para abrir o Na Testa" /></div>}
        <div className="share-url">{url}</div>
        <div className="share-actions">
          <button className="primary-btn" onClick={share}><Share2 size={16}/> Compartilhar <span>→</span></button>
          <button className="copy-btn" onClick={copyLink}>{copied ? <Check size={16}/> : <Copy size={16}/>} {copied ? 'Link copiado' : 'Copiar link'}</button>
        </div>
      </section>
    </div>}
  </>
}
