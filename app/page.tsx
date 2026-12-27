'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, Clock3, Sparkles } from 'lucide-react'
import deckData from '@/data/baralhos.json'
import { drawRound, type Category } from '@/lib/decks'
import { PwaPrompt } from '@/components/pwa-prompt'
import { ShareGame } from '@/components/share-game'
import { DeckCreator } from '@/components/deck-creator'
import { decodeDeckFromLink } from '@/lib/deck-link'
import { sharedDeckSchema } from '@/lib/deck-schema'

const colors = ['peach', 'lilac', 'lime', 'blue', 'pink', 'sand', 'mint', 'sky', 'rose', 'gold']
const categories: Category[] = (deckData as Omit<Category, 'color'>[]).map((item, index) => ({ ...item, color: colors[index % colors.length] }))
const randomCategory: Category = { id: 'aleatorio', name: 'Aleatório', emoji: '🎲', color: 'rainbow', cards: [] }
type Phase = 'home' | 'config' | 'create' | 'countdown' | 'playing' | 'paused' | 'result' | 'final'
type Result = { word: string; correct: boolean }

export default function Page() {
  const [phase, setPhase] = useState<Phase>('home')
  const [customDecks, setCustomDecks] = useState<Category[]>([])
  const [gameMode, setGameMode] = useState<'solo' | 'times'>('solo')
  const [teamNames, setTeamNames] = useState(['Time 1', 'Time 2'])
  const [teamScores, setTeamScores] = useState([0, 0])
  const [activeTeam, setActiveTeam] = useState(0)
  const [category, setCategory] = useState<Category>(randomCategory)
  const [roundCategory, setRoundCategory] = useState<Category>(categories[0])
  const [duration, setDuration] = useState(60)
  const [wordsPerRound, setWordsPerRound] = useState(5)
  const [deck, setDeck] = useState<Category['cards']>([])
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<Result[]>([])
  const [seconds, setSeconds] = useState(60)
  const [count, setCount] = useState(3)
  const [tilt, setTilt] = useState(false)
  const [flash, setFlash] = useState<'correct' | 'skip' | null>(null)
  const armed = useRef(true)
  const currentDeck = useRef<Category['cards']>([])
  const currentIndex = useRef(0)
  const currentResults = useRef<Result[]>([])
  const endsAt = useRef(0)
  const audioContext = useRef<AudioContext | null>(null)
  const historyKeyRef = useRef('')
  const historyBeforeRound = useRef<string[]>([])
  const cycleResetAt = useRef<number | null>(null)
  const selectableCategories = [randomCategory, ...categories, ...customDecks]
  const allDecks = [...categories, ...customDecks]

  useEffect(() => {
    const loadTimer = window.setTimeout(() => {
    let savedDecks: Category[] = []
    try {
      const parsed: unknown = JSON.parse(window.localStorage.getItem('na-testa:custom-decks') ?? '[]')
      if (Array.isArray(parsed)) savedDecks = parsed.flatMap((item, index) => {
        const result = sharedDeckSchema.safeParse(item)
        return result.success ? [{ ...result.data, color: colors[index % colors.length] }] : []
      })
    } catch { savedDecks = [] }

    const sharedValue = window.location.hash.match(/^#deck=(.+)$/)?.[1]
    const imported = sharedValue ? decodeDeckFromLink(sharedValue) : null
    if (imported) {
      const importedDeck: Category = { ...imported, color: 'mint' }
      savedDecks = [...savedDecks.filter((item) => item.id !== importedDeck.id), importedDeck]
      setCategory(importedDeck)
      try {
        window.localStorage.setItem('na-testa:custom-decks', JSON.stringify(savedDecks))
        const cleanUrl = `${window.location.pathname}${window.location.search}`
        window.history.replaceState(null, '', cleanUrl)
      } catch { /* A received deck still works for this visit if storage is unavailable. */ }
    }
    setCustomDecks(savedDecks)
    }, 0)
    return () => window.clearTimeout(loadTimer)
  }, [])

  function saveCustomDeck(shared: { id: string; name: string; emoji: string; cards: Category['cards'] }) {
    const created: Category = { ...shared, color: colors[(customDecks.length + 3) % colors.length] }
    const next = [...customDecks.filter((item) => item.id !== created.id), created]
    setCustomDecks(next)
    setCategory(created)
    try { window.localStorage.setItem('na-testa:custom-decks', JSON.stringify(next)) } catch { /* The deck remains available until this page closes. */ }
    setPhase('config')
  }

  function markCardsShown(count: number) {
    const resetAt = cycleResetAt.current
    const playedIds = resetAt !== null && count > resetAt
      ? currentDeck.current.slice(resetAt, count).map((card) => card.id)
      : [...historyBeforeRound.current, ...currentDeck.current.slice(0, count).map((card) => card.id)]
    if (!historyKeyRef.current) return
    try { window.localStorage.setItem(historyKeyRef.current, JSON.stringify(playedIds)) } catch { /* Storage may be disabled; the round still works. */ }
  }

  const finishRound = useCallback((nextResults = currentResults.current) => {
    currentResults.current = nextResults
    setResults(nextResults)
    try { window.localStorage.setItem('na-testa:played-once', 'yes') } catch { /* The result screen remains available without storage. */ }
    setPhase('result')
  }, [])
  const resolve = useCallback((correct: boolean) => {
    if (phase !== 'playing') return
    const next = [...currentResults.current, { word: currentDeck.current[currentIndex.current].text, correct }]
    setFlash(correct ? 'correct' : 'skip')
    window.setTimeout(() => setFlash(null), 260)
    try {
      const context = audioContext.current
      if (context) {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.frequency.value = correct ? 760 : 280
        gain.gain.setValueAtTime(0.07, context.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.12)
        oscillator.connect(gain); gain.connect(context.destination)
        oscillator.start(); oscillator.stop(context.currentTime + 0.12)
      }
    } catch { /* Feedback flash still works when audio is unavailable. */ }
    currentResults.current = next
    setResults(next)
    if (next.length >= wordsPerRound) { finishRound(next); return }
    currentIndex.current += 1
    setIndex(currentIndex.current)
    markCardsShown(currentIndex.current + 1)
    armed.current = false
  }, [finishRound, phase, wordsPerRound])
  async function start() {
    try {
      audioContext.current ??= new AudioContext()
      if (audioContext.current.state === 'suspended') await audioContext.current.resume()
    } catch { audioContext.current = null }
    const orientationApi = DeviceOrientationEvent as typeof DeviceOrientationEvent & { requestPermission?: () => Promise<PermissionState> }
    if (orientationApi.requestPermission) {
      try { setTilt((await orientationApi.requestPermission()) === 'granted') } catch { setTilt(false) }
    }
    try {
      await document.documentElement.requestFullscreen?.()
      const orientation = screen.orientation as ScreenOrientation & { lock?: (value: 'landscape') => Promise<void> }
      await orientation.lock?.('landscape')
    } catch { /* CSS keeps the game horizontal where browser locks are unavailable. */ }
    const selected = category.id === randomCategory.id
      ? allDecks[Math.floor(Math.random() * allDecks.length)]
      : category
    const historyKey = `na-testa:played:${selected.id}`
    let playedIds: string[] = []
    try {
      const saved = JSON.parse(window.localStorage.getItem(historyKey) ?? '[]')
      if (Array.isArray(saved)) playedIds = saved.filter((id): id is string => typeof id === 'string')
    } catch { playedIds = [] }
    const round = drawRound(selected.cards, wordsPerRound, playedIds)
    historyKeyRef.current = historyKey
    historyBeforeRound.current = playedIds
    cycleResetAt.current = round.resetAt
    currentDeck.current = round.cards; currentIndex.current = 0; currentResults.current = []
    setRoundCategory(selected); setDeck(round.cards); setResults([]); setIndex(0); setSeconds(duration); setCount(3); setPhase('countdown')
  }

  useEffect(() => {
    if (phase !== 'countdown') return
    const id = window.setTimeout(() => {
      if (count === 1) { endsAt.current = Date.now() + duration * 1000; markCardsShown(1); setPhase('playing') }
      else setCount((n) => n - 1)
    }, 850)
    return () => window.clearTimeout(id)
  }, [phase, count, duration])
  useEffect(() => {
    if (phase !== 'playing') return
    let wakeLock: WakeLockSentinel | null = null
    let cancelled = false
    const requestWakeLock = async () => {
      if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return
      try {
        const sentinel = await navigator.wakeLock.request('screen')
        if (cancelled) await sentinel.release()
        else wakeLock = sentinel
      } catch { /* The game remains playable if wake lock is unavailable. */ }
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setSeconds(Math.max(0, Math.ceil((endsAt.current - Date.now()) / 1000)))
        setPhase('paused')
      } else void requestWakeLock()
    }
    void requestWakeLock()
    document.addEventListener('visibilitychange', handleVisibility)
    const id = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt.current - Date.now()) / 1000))
      setSeconds(left)
      if (left <= 0) finishRound()
    }, 200)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', handleVisibility)
      cancelled = true
      if (wakeLock) void wakeLock.release()
    }
  }, [finishRound, phase])
  useEffect(() => {
    if (phase !== 'playing') return
    const handle = (event: DeviceOrientationEvent) => {
      if (event.beta == null || event.gamma == null) return
      const rad = Math.PI / 180
      const z = Math.cos(event.beta * rad) * Math.cos(event.gamma * rad)
      if (Math.abs(z) < .3) { armed.current = true; setTilt(true); return }
      if (armed.current && Math.abs(z) > .55) { armed.current = false; resolve(z < 0) }
    }
    window.addEventListener('deviceorientation', handle)
    return () => window.removeEventListener('deviceorientation', handle)
  }, [phase, wordsPerRound, resolve])
  useEffect(() => {
    if (phase === 'result' && document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  }, [phase])

  const correctCount = results.filter((r) => r.correct).length
  const score = correctCount * 100 + (correctCount === wordsPerRound && results.length === wordsPerRound ? seconds * 5 : 0)
  const goHome = () => { setPhase('home'); setTilt(false); if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}) }
  const resumeRound = () => { endsAt.current = Date.now() + seconds * 1000; setPhase('playing') }
  const toggleResult = (word: string) => {
    const corrected = currentResults.current.map((result) => result.word === word ? { ...result, correct: !result.correct } : result)
    currentResults.current = corrected
    setResults(corrected)
  }
  const finishTeamTurn = (endMatch = false) => {
    setTeamScores((previous) => previous.map((value, index) => index === activeTeam ? value + score : value))
    if (endMatch) setPhase('final')
    else { setActiveTeam((activeTeam + 1) % teamNames.length); setPhase('config') }
  }
  const addTeam = () => {
    if (teamNames.length >= 8) return
    let number = teamNames.length + 1
    while (teamNames.includes(`Time ${number}`)) number += 1
    setTeamNames((previous) => [...previous, `Time ${number}`])
    setTeamScores((previous) => [...previous, 0])
  }
  const removeTeam = (removeIndex: number) => {
    if (teamNames.length <= 2) return
    const nextCount = teamNames.length - 1
    setTeamNames((previous) => previous.filter((_, index) => index !== removeIndex))
    setTeamScores((previous) => previous.filter((_, index) => index !== removeIndex))
    setActiveTeam((current) => current === removeIndex ? Math.min(removeIndex, nextCount - 1) : current > removeIndex ? current - 1 : current)
  }

  if (phase === 'playing' || phase === 'countdown' || phase === 'paused') return <main className={`play-stage ${flash ? `flash-${flash}` : ''}`} aria-label="Partida">
    <div className="play-top"><span className="play-category">{roundCategory.emoji} {roundCategory.name}</span><span className="timer"><Clock3 size={18}/>{phase === 'countdown' ? `${Math.floor(duration / 60)}:${String(duration % 60).padStart(2,'0')}` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2,'0')}`}</span><span className="progress">{phase === 'playing' ? index + 1 : 0}<i> / {wordsPerRound}</i></span></div>
    <div className="play-card">{phase === 'countdown' ? <div className="count-number">{count || 'VAI!'}</div> : <><span className="card-kicker">O que eu sou?</span><h1>{deck[index]?.text}</h1></>}</div>
    <div className="play-bottom"><button className="gesture skip" disabled={phase !== 'playing'} onClick={() => resolve(false)}><ArrowUp size={22}/><span>PULAR</span></button><span className="tilt-tip">{phase === 'countdown' ? 'Prepare-se…' : tilt ? 'Incline para responder' : 'Incline o celular ou toque'}</span><button className="gesture correct" disabled={phase !== 'playing'} onClick={() => resolve(true)}><ArrowDown size={22}/><span>ACERTOU</span></button></div>
    <button className="quit" onClick={() => { finishRound(); if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}) }} aria-label="Encerrar rodada">×</button>
    {phase === 'paused' && <div className="pause-overlay"><div><span>⏸️</span><p className="eyebrow">PAUSA</p><h2>Pronto pra continuar?</h2><p>Seu tempo está guardado.</p><button className="primary-btn" onClick={resumeRound}>Continuar rodada <span>→</span></button></div></div>}
  </main>

  if (phase === 'result') return <main className="app-shell result-shell"><header className="brand"><div className="brand-mark">nt<span>!</span></div><span>NA TESTA</span></header><section className="result-card"><div className="result-spark">✨</div><p className="eyebrow">FIM DE RODADA</p><h1>{gameMode === 'times' ? `Boa, ${teamNames[activeTeam] || `Time ${activeTeam + 1}`}!` : 'Mandou bem!'}</h1><p className="result-sub">{roundCategory.emoji} {roundCategory.name}</p><div className="score-box"><div><strong>{correctCount}</strong><span>acertos</span></div><div className="score-divider"/><div><strong>{score}</strong><span>pontos nesta rodada</span></div></div>{gameMode === 'times' && <div className="team-scoreboard"><p>PLACAR · COM ESTA RODADA</p>{teamNames.map((name, index)=><div key={index}><span>{name || `Time ${index + 1}`}</span><strong>{teamScores[index] + (index === activeTeam ? score : 0)}</strong></div>)}</div>}<div className="review"><p>RESUMO DA RODADA · TOQUE PARA CORRIGIR</p>{results.map((r,i)=><button className="review-row" key={`${r.word}-${i}`} onClick={()=>toggleResult(r.word)}><span>{r.correct?'✓':'↗'}</span>{r.word}<b className={r.correct?'yes':'no'}>{r.correct?'ACERTO':'PULOU'}</b></button>)}</div>{gameMode === 'times' ? <div className="team-result-actions"><button className="primary-btn" onClick={()=>finishTeamTurn()}>Próximo time: {teamNames[(activeTeam + 1) % teamNames.length] || `Time ${(activeTeam + 1) % teamNames.length + 1}`} <span>→</span></button><button className="finish-match-btn" onClick={()=>finishTeamTurn(true)}>Encerrar partida</button></div> : <button className="primary-btn" onClick={goHome}>Jogar de novo <span>→</span></button>}</section></main>

  if (phase === 'final') return <main className="app-shell result-shell"><header className="brand"><div className="brand-mark">nt<span>!</span></div><span>NA TESTA</span></header><section className="result-card final-score"><div className="result-spark">🏆</div><p className="eyebrow">FIM DE PARTIDA</p><h1>Placar final</h1><div className="team-scoreboard final-board">{teamNames.map((name, index)=><div key={index}><span>{name || `Time ${index + 1}`}</span><strong>{teamScores[index]}</strong></div>)}</div><button className="primary-btn" onClick={()=>{setTeamScores([0,0]);setActiveTeam(0);setGameMode('solo');goHome()}}>Nova partida <span>→</span></button></section></main>

  const selectedCustomDeck = customDecks.find((item) => item.id === category.id)
  if (phase === 'create') return <main className="app-shell"><header className="brand"><div className="brand-mark">nt<span>!</span></div><span>NA TESTA</span><div className="brand-line"/><ShareGame deck={selectedCustomDeck} /></header><DeckCreator onCancel={goHome} onSave={saveCustomDeck}/></main>

  return <main className="app-shell"><header className="brand"><div className="brand-mark">nt<span>!</span></div><span>NA TESTA</span><div className="brand-line"/><ShareGame deck={selectedCustomDeck} /></header>
    {phase === 'home' ? <><section className="hero"><div className="hero-copy"><p className="eyebrow"><Sparkles size={14}/> A FESTA COMEÇA AGORA</p><h1>Quem é você<br/>dessa vez<span>?</span></h1><p className="hero-sub">Coloque o celular na testa.<br/>A turma dá as dicas. Você adivinha!</p></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="phone-card"><div className="phone-notch"/><span>🤔</span><small>QUEM SOU EU?</small></div><span className="float-emoji e1">🐸</span><span className="float-emoji e2">🎸</span><span className="float-emoji e3">🍕</span><span className="float-emoji e4">🦸</span></div></section><section className="choose"><div className="section-title"><div><p className="eyebrow">ESCOLHA SEU BARALHO</p><h2>Qual vai ser?</h2></div><span className="deck-count">{selectableCategories.length} baralhos</span></div><div className="category-grid">{selectableCategories.map((item, i)=><button key={item.id} className={`category-card ${item.color} ${category.id===item.id?'selected':''}`} onClick={()=>setCategory(item)}><span className="category-emoji">{item.emoji}</span><span className="category-name">{item.name}</span><span className="category-meta">{item.id === 'aleatorio' ? 'surpresa' : `${item.cards.length} cartas`} <span>↗</span></span><span className="card-index">{String(i + 1).padStart(2, '0')}</span></button>)}</div><button className="deck-create-btn" onClick={()=>setPhase('create')}>＋ Criar seu baralho</button><button className="primary-btn home-start" onClick={()=>setPhase('config')}>Bora jogar <span>→</span></button><p className="offline-note"><span/> Pronto pra jogar, até sem internet</p></section></> : <section className="config-panel"><button className="back-link" onClick={goHome}><ArrowLeft size={17}/> VOLTAR</button><p className="eyebrow">PREPARA A TURMA</p><h1>Quase lá<span>.</span></h1><div className="config-category"><span>{category.emoji}</span><div><small>BARALHO</small><strong>{category.name}</strong></div><button onClick={goHome}>Trocar</button></div><div className="config-group"><label>Modo de jogo</label><div className="option-row"><button className={gameMode==='solo'?'active':''} onClick={()=>setGameMode('solo')}>Solo</button><button className={gameMode==='times'?'active':''} onClick={()=>{if(gameMode!=='times'){setTeamScores(Array(teamNames.length).fill(0));setActiveTeam(0)}setGameMode('times')}}>Times</button></div></div>{gameMode==='times'&&<div className="team-setup"><div className="team-setup-header"><p className="team-turn">Vez de <b>{teamNames[activeTeam] || `Time ${activeTeam + 1}`}</b> · {teamNames.length} times</p><button className="add-team-btn" onClick={addTeam} disabled={teamNames.length >= 8}>＋ Adicionar time</button></div>{teamNames.map((name,index)=><div className="team-name-field" key={index}><span>TIME {index+1}</span><input aria-label={`Nome do time ${index + 1}`} maxLength={20} value={name} onChange={(event)=>setTeamNames((previous)=>previous.map((item,i)=>i===index?event.target.value:item))}/><button aria-label={`Remover time ${index + 1}`} className="remove-team-btn" disabled={teamNames.length <= 2} onClick={()=>removeTeam(index)}>×</button></div>)}</div>}<div className="config-group"><label>Tempo da rodada</label><div className="option-row">{[30,60,90].map(n=><button key={n} className={duration===n?'active':''} onClick={()=>setDuration(n)}>{n===60?'1 min':`${n} s`}</button>)}</div></div><div className="config-group"><label>Cartas por rodada</label><div className="option-row">{[5,8,10].map(n=><button key={n} className={wordsPerRound===n?'active':''} onClick={()=>setWordsPerRound(n)}>{n} cartas</button>)}</div></div><div className="how-to"><span>💡</span><p><b>Como funciona?</b><br/>Celular na testa. Incline para baixo quando acertar e para cima para pular. Sem sensor? Toque nos botões.</p></div><button className="primary-btn config-start" onClick={start}>Começar rodada <span>→</span></button></section>}
    <PwaPrompt visible={phase === 'home'} />
  </main>
}
