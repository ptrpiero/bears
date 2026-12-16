/** The install button is shown only if the browser offered the prompt and the app is not already installed. */
export function canOfferInstall(hasPrompt: boolean, standalone: boolean): boolean {
  return hasPrompt && !standalone;
}
