import { geoNaturalEarth1, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
// Contours Natural Earth simplifiés (voir scripts/simplify-land.mjs).
// Le fichier est copié tel quel dans dist/ et chargé à part, pour garder un JS léger.
import landUrl from './assets/land.json?url'
import type { MapPoint } from './types'

const SVG_NS = 'http://www.w3.org/2000/svg'

/** Largeur de référence du dessin ; le SVG s'adapte ensuite à l'écran. */
const WIDTH = 1000
/** Latitudes conservées : on coupe l'Antarctique et le Grand Nord. */
const LAT_TOP = 84
const LAT_BOTTOM = -57

export interface RenderedMap {
  svg: SVGSVGElement
  /** Élément cliquable de chaque point, par identifiant */
  markers: Map<string, SVGGElement>
}

export async function renderMap(
  container: HTMLElement,
  points: MapPoint[],
  onSelect: (point: MapPoint, marker: SVGGElement) => void,
): Promise<RenderedMap> {
  const response = await fetch(landUrl)
  if (!response.ok) throw new Error(`Carte introuvable (${response.status})`)
  const topology = (await response.json()) as Topology<{ land: GeometryCollection }>
  const land = feature(topology, topology.objects.land)

  // Projection « Natural Earth » : douce et lisible pour une carte du monde.
  const projection = geoNaturalEarth1().fitWidth(WIDTH, { type: 'Sphere' })
  const top = projection([0, LAT_TOP])![1]
  const bottom = projection([0, LAT_BOTTOM])![1]
  const [tx, ty] = projection.translate()
  projection.translate([tx, ty - top])
  const height = Math.round(bottom - top)

  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', `0 0 ${WIDTH} ${height}`)
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')
  svg.setAttribute('role', 'group')
  svg.setAttribute('aria-label', 'Carte du monde')
  svg.classList.add('map__svg')

  const path = geoPath(projection)

  // Découpe nette aux latitudes choisies (sinon l'Antarctique déborde du cadre)
  const clip = document.createElementNS(SVG_NS, 'clipPath')
  clip.id = 'map-clip'
  const clipRect = document.createElementNS(SVG_NS, 'rect')
  clipRect.setAttribute('width', String(WIDTH))
  clipRect.setAttribute('height', String(height))
  clip.append(clipRect)
  const defs = document.createElementNS(SVG_NS, 'defs')
  defs.append(clip)

  const landPath = document.createElementNS(SVG_NS, 'path')
  landPath.setAttribute('d', path(land) ?? '')
  landPath.setAttribute('clip-path', 'url(#map-clip)')
  landPath.classList.add('map__land')
  svg.append(defs, landPath)

  const markersLayer = document.createElementNS(SVG_NS, 'g')
  markersLayer.classList.add('map__markers')
  svg.append(markersLayer)

  const markers = new Map<string, SVGGElement>()
  for (const point of points) {
    const xy = projection([point.longitude, point.latitude])
    if (!xy) continue
    const marker = createMarker(point, xy)
    marker.addEventListener('click', () => onSelect(point, marker))
    marker.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        onSelect(point, marker)
      }
    })
    markersLayer.append(marker)
    markers.set(point.id, marker)
  }

  container.append(svg)
  return { svg, markers }
}

function createMarker(point: MapPoint, [x, y]: [number, number]): SVGGElement {
  const g = document.createElementNS(SVG_NS, 'g')
  g.classList.add('marker')
  g.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`)
  g.setAttribute('tabindex', '0')
  g.setAttribute('role', 'button')
  g.setAttribute('aria-label', point.lieu)
  g.setAttribute('aria-haspopup', 'dialog')
  g.dataset.id = point.id

  // Zone de clic plus large que le point visible
  const hit = circle(16, 'marker__hit')
  const dot = circle(6, 'marker__dot')
  g.append(hit, dot)
  return g
}

function circle(r: number, className: string): SVGCircleElement {
  const c = document.createElementNS(SVG_NS, 'circle')
  c.setAttribute('r', String(r))
  c.classList.add(className)
  return c
}
