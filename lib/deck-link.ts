import { sharedDeckSchema, type SharedDeck } from '@/lib/deck-schema'

export function encodeDeckForLink(deck: SharedDeck): string {
  const bytes = new TextEncoder().encode(JSON.stringify(deck))
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

export function decodeDeckFromLink(encoded: string): SharedDeck | null {
  try {
    const normalized = encoded.replaceAll('-', '+').replaceAll('_', '/')
    const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4)
    const binary = atob(padded)
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes))
    const result = sharedDeckSchema.safeParse(parsed)
    return result.success ? result.data : null
  } catch { return null }
}
