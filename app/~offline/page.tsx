import Link from 'next/link'

export default function OfflinePage() {
  return (
    <main className="app-shell result-shell">
      <header className="brand"><div className="brand-mark">nt<span>!</span></div><span>NA TESTA</span></header>
      <section className="result-card offline-screen">
        <div className="result-spark">📡</div>
        <p className="eyebrow">SEM CONEXÃO</p>
        <h1>Você está offline.</h1>
        <p className="result-sub">Volte à tela inicial para jogar com os baralhos que já foram carregados.</p>
        <Link className="primary-btn" href="/">Voltar ao início <span>→</span></Link>
      </section>
    </main>
  )
}
