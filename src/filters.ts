import type { FilterCategory } from './types'

/**
 * Filtres du bandeau : une rangée de boutons par catégorie.
 * On peut en activer autant qu'on veut ; aucun filtre actif = tous les points.
 */
export function renderFilters(
  container: HTMLElement,
  categories: FilterCategory[],
  onChange: (active: Set<string>) => void,
): void {
  const active = new Set<string>()
  const buttons: HTMLButtonElement[] = []

  const reset = document.createElement('button')
  reset.type = 'button'
  reset.className = 'filters__reset'
  reset.textContent = 'Tout afficher'
  reset.hidden = true

  const update = () => {
    reset.hidden = active.size === 0
    onChange(new Set(active))
  }

  for (const category of categories) {
    const group = document.createElement('div')
    group.className = 'filters__group'
    group.setAttribute('role', 'group')
    const titleId = `filtres-${category.id}`
    group.setAttribute('aria-labelledby', titleId)

    const title = document.createElement('p')
    title.className = 'filters__title'
    title.id = titleId
    title.textContent = category.titre

    const list = document.createElement('div')
    list.className = 'filters__list'
    for (const filter of category.filtres) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'chip'
      button.textContent = filter.nom
      button.dataset.id = filter.id
      button.setAttribute('aria-pressed', 'false')
      button.addEventListener('click', () => {
        const on = !active.has(filter.id)
        if (on) active.add(filter.id)
        else active.delete(filter.id)
        button.setAttribute('aria-pressed', String(on))
        update()
      })
      buttons.push(button)
      list.append(button)
    }
    group.append(title, list)
    container.append(group)
  }

  reset.addEventListener('click', () => {
    active.clear()
    for (const b of buttons) b.setAttribute('aria-pressed', 'false')
    update()
  })
  container.append(reset)
}

/** Un point est affiché s'il correspond à au moins un filtre actif (ou si aucun n'est actif) */
export function matches(pointFilters: string[], active: Set<string>): boolean {
  return active.size === 0 || pointFilters.some((id) => active.has(id))
}
