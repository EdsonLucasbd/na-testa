'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { ArrowLeft, Save } from 'lucide-react'
import { deckFormSchema, splitDeckWords, type DeckFormValues, type SharedDeck } from '@/lib/deck-schema'

export function DeckCreator({ onCancel, onSave }: { onCancel: () => void; onSave: (deck: SharedDeck) => void }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<DeckFormValues>({
    resolver: zodResolver(deckFormSchema),
    defaultValues: { name: '', emoji: '✨', easy: '', medium: '', hard: '' },
  })

  const save = (values: DeckFormValues) => {
    const cards = [
      ...splitDeckWords(values.easy).map((text, index) => ({ id: `easy-${index + 1}`, text, difficulty: 'facil' as const })),
      ...splitDeckWords(values.medium).map((text, index) => ({ id: `medium-${index + 1}`, text, difficulty: 'medio' as const })),
      ...splitDeckWords(values.hard).map((text, index) => ({ id: `hard-${index + 1}`, text, difficulty: 'dificil' as const })),
    ]
    onSave({ id: `criado-${crypto.randomUUID()}`, name: values.name.trim(), emoji: values.emoji.trim(), cards })
  }

  return <section className="deck-creator">
    <button className="back-link" onClick={onCancel}><ArrowLeft size={17}/> VOLTAR AOS BARALHOS</button>
    <p className="eyebrow">DO SEU JEITO</p>
    <h1>Criar baralho<span>.</span></h1>
    <p className="creator-intro">Monte um baralho para a turma. Uma palavra por linha; cada palavra pode ter até 40 caracteres.</p>
    <form onSubmit={handleSubmit(save)}>
      <div className="deck-form-heading">
        <label className="field emoji-field"><span>EMOJI</span><input aria-label="Emoji do baralho" maxLength={12} {...register('emoji')}/></label>
        <label className="field name-field"><span>NOME DO BARALHO</span><input placeholder="Ex.: Memes da firma" maxLength={32} {...register('name')}/>{errors.name && <small className="field-error">{errors.name.message}</small>}</label>
      </div>
      <div className="word-fields">
        <label className="field word-field easy-field"><span>FÁCEIS</span><small>Palavras conhecidas</small><textarea rows={5} placeholder={'Cachorro\nPizza\nPraia'} {...register('easy')}/></label>
        <label className="field word-field medium-field"><span>MÉDIAS</span><small>Um pouco mais específicas</small><textarea rows={5} placeholder={'Capivara\nRatatouille'} {...register('medium')}/></label>
        <label className="field word-field hard-field"><span>DIFÍCEIS</span><small>Para desafiar a turma</small><textarea rows={5} placeholder={'Ornitorrinco\nCírio de Nazaré'} {...register('hard')}/></label>
      </div>
      {errors.easy && <p className="field-error deck-error">{errors.easy.message}</p>}
      {errors.medium && <p className="field-error deck-error">{errors.medium.message}</p>}
      {errors.hard && <p className="field-error deck-error">{errors.hard.message}</p>}
      <div className="creator-footer"><p>10 palavras no mínimo · fácil, média e difícil</p><button className="primary-btn" type="submit" disabled={isSubmitting}><Save size={16}/> Salvar baralho <span>→</span></button></div>
    </form>
  </section>
}
