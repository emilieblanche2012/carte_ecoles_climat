/**
 * Bandeau du haut : se déplie au survol de la souris (ou au clic sur les
 * trois lignes ou sur le titre) et reste déplié jusqu'au clic sur la petite croix
 * ou sur le titre.
 */
export function setupBanner(banner: HTMLElement): void {
  const toggle = banner.querySelector<HTMLButtonElement>('.banner__toggle')!
  const label = toggle.querySelector('.visually-hidden')!

  const setOpen = (open: boolean) => {
    banner.classList.toggle('is-open', open)
    toggle.setAttribute('aria-expanded', String(open))
    label.textContent = open ? "Masquer l'introduction" : "Afficher l'introduction"
  }

  banner.addEventListener('mouseenter', () => setOpen(true))
  const flip = () => setOpen(!banner.classList.contains('is-open'))
  toggle.addEventListener('click', flip)
  // Le titre ouvre ou referme aussi le bandeau (raccourci à la souris ; le bouton reste
  // l'accès au clavier)
  banner.querySelector('.banner__title')!.addEventListener('click', flip)
}
