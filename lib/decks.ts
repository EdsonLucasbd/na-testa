export type Difficulty = 'facil' | 'medio' | 'dificil'
export type DeckCard = { id: string; text: string; difficulty: Difficulty }
export type Category = { id: string; name: string; emoji: string; color: string; cards: DeckCard[] }

const difficulties: Difficulty[] = ['facil', 'medio', 'dificil']

function shuffled<T>(items: T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

function drawByDifficulty(cards: DeckCard[], amount: number): DeckCard[] {
  const easyCount = Math.round(amount * 0.6)
  const mediumCount = Math.round(amount * 0.2)
  const counts: Record<Difficulty, number> = {
    facil: easyCount,
    medio: mediumCount,
    dificil: amount - easyCount - mediumCount,
  }
  const selected = difficulties.flatMap((difficulty) => {
    const pool = shuffled(cards.filter((card) => card.difficulty === difficulty))
    const count = counts[difficulty]
    return pool.slice(0, count)
  })
  const selectedIds = new Set(selected.map((card) => card.id))
  const fill = shuffled(cards.filter((card) => !selectedIds.has(card.id))).slice(0, amount - selected.length)
  return shuffled([...selected, ...fill])
}

export function drawRound(cards: DeckCard[], amount: number, playedIds: string[]): { cards: DeckCard[]; resetAt: number | null } {
  const played = new Set(playedIds)
  const unseen = cards.filter((card) => !played.has(card.id))
  const firstBatch = drawByDifficulty(unseen, Math.min(amount, unseen.length))

  if (firstBatch.length === amount) {
    return { cards: firstBatch, resetAt: null }
  }

  // The category is exhausted. Start a fresh cycle for the remaining cards,
  // excluding this round's first batch so a word cannot appear twice at once.
  const firstBatchIds = new Set(firstBatch.map((card) => card.id))
  const nextCycle = drawByDifficulty(cards.filter((card) => !firstBatchIds.has(card.id)), amount - firstBatch.length)
  const roundCards = [...firstBatch, ...nextCycle]
  return { cards: roundCards, resetAt: firstBatch.length }
}
