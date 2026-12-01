// Com es mostra el sou d'una persona a la llista de /govern/carrecs/. Va a part de carrecs.ts perquè el
// fa servir també el navegador, i carrecs.ts porta tots els JSON de les dades.

/**
 * La xifra i el que vol dir. La font dona la retribució anual dels alts càrrecs i la retribució fixa
 * anual dels directius, que és 0 quan la persona no en cobra cap per aquell lloc.
 */
export function textSou(sou: number, directiu: boolean) {
  if (directiu && sou === 0) return { xifra: 'Sense sou fix', unitat: null };
  return {
    xifra: new Intl.NumberFormat('ca', { style: 'currency', currency: 'EUR' }).format(sou),
    unitat: directiu ? 'fix l’any' : 'l’any',
  };
}
