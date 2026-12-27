import { z } from 'zod'

export const difficultySchema = z.enum(['facil', 'medio', 'dificil'])

export const sharedDeckSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().trim().min(2).max(32),
  emoji: z.string().trim().min(1).max(12),
  cards: z.array(z.object({
    id: z.string().min(1).max(100),
    text: z.string().trim().min(1).max(40),
    difficulty: difficultySchema,
  })).min(10).max(500),
})

function words(value: string) {
  return value.split(/\r?\n/).map((word) => word.trim()).filter(Boolean)
}

export const deckFormSchema = z.object({
  name: z.string().trim().min(2, 'Use pelo menos 2 caracteres.').max(32, 'Use no máximo 32 caracteres.'),
  emoji: z.string().trim().min(1, 'Escolha um emoji.').max(12),
  easy: z.string(),
  medium: z.string(),
  hard: z.string(),
}).superRefine((form, context) => {
  const allWords = [words(form.easy), words(form.medium), words(form.hard)]
  const flat = allWords.flat()
  if (flat.length < 10) context.addIssue({ code: 'custom', path: ['easy'], message: 'Adicione pelo menos 10 palavras no total.' })
  if (flat.length > 500) context.addIssue({ code: 'custom', path: ['easy'], message: 'O baralho pode ter no máximo 500 palavras.' })
  allWords.forEach((list, index) => {
    if (list.length === 0) context.addIssue({ code: 'custom', path: [['easy', 'medium', 'hard'][index]], message: 'Inclua ao menos uma palavra nesta dificuldade.' })
    list.forEach((word) => {
      if (word.length > 40) context.addIssue({ code: 'custom', path: [['easy', 'medium', 'hard'][index]], message: `“${word.slice(0, 20)}…” passa de 40 caracteres.` })
    })
  })
  const uniqueWords = new Set(flat.map((word) => word.toLocaleLowerCase('pt-BR')))
  if (uniqueWords.size !== flat.length) context.addIssue({ code: 'custom', path: ['easy'], message: 'Remova palavras duplicadas, mesmo que estejam em dificuldades diferentes.' })
})

export type DeckFormValues = z.infer<typeof deckFormSchema>
export type SharedDeck = z.infer<typeof sharedDeckSchema>
export { words as splitDeckWords }
