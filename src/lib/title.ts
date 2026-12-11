const EMOJI = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}‍️⃣]/gu
const ROMAN = /^(?=[IVX])X{0,3}(IX|IV|V?I{0,3})$/

/**
 * Nome di un esame in ordine: niente emoji né tutto maiuscolo, iniziale maiuscola.
 * Restano come sono le sigle di una parola ("SQL"), i livelli ("B1") e i numeri romani.
 */
export function cleanTitle(raw: string): string {
  let words = raw.replace(EMOJI, ' ').split(/\s+/).filter(Boolean)
  const text = words.join(' ')
  const shouting = text === text.toUpperCase() && text !== text.toLowerCase()
  if (shouting && (words.length > 1 || text.length > 4)) {
    words = words.map((w) => (/\d/.test(w) || ROMAN.test(w) ? w : w.toLowerCase()))
  }
  // "iOS" o "eCommerce" hanno già le loro maiuscole
  if (words[0] && words[0] === words[0].toLowerCase()) {
    words[0] = words[0].replace(/\p{L}/u, (c) => c.toUpperCase())
  }
  return words.join(' ')
}
