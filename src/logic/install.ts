/** Il pulsante di installazione si mostra solo se il browser ha offerto il prompt e l'app non è già installata. */
export function canOfferInstall(hasPrompt: boolean, standalone: boolean): boolean {
  return hasPrompt && !standalone;
}
