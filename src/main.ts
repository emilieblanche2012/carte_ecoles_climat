import '@fontsource-variable/jost'
import './style.css'
import pointsData from './data/points.json'
import filtersData from './data/filtres.json'
import type { FilterCategory, MapPoint } from './types'
import { renderMap } from './map'
import { Popups } from './popup'
import { setupBanner } from './banner'
import { renderFilters, matches } from './filters'

const points = pointsData as MapPoint[]
const categories = filtersData as FilterCategory[]
const filterNames = new Map(categories.flatMap((c) => c.filtres.map((f) => [f.id, f.nom] as const)))

setupBanner(document.getElementById('banner')!)

// Bouton « Fermer toutes les fenêtres », visible dès qu'une fenêtre est ouverte
const closeAll = document.getElementById('close-all') as HTMLButtonElement
const container = document.getElementById('map')!
const popups = new Popups(container, filterNames, (count) => {
  closeAll.hidden = count === 0
})
closeAll.addEventListener('click', () => popups.closeAll())

const { markers } = await renderMap(container, points, (point, marker) => popups.toggle(point, marker))

renderFilters(document.getElementById('filters')!, categories, (active) => {
  for (const point of points) {
    const marker = markers.get(point.id)
    if (!marker) continue
    const visible = matches(point.filtres, active)
    marker.classList.toggle('is-hidden', !visible)
    // Un point masqué n'est plus atteignable au clavier ni annoncé
    marker.setAttribute('tabindex', visible ? '0' : '-1')
    marker.setAttribute('aria-hidden', String(!visible))
  }
  // Les fenêtres des points masqués se ferment
  popups.closeWhere((point) => !matches(point.filtres, active))
})
