// Génère src/assets/land.json : contours Natural Earth (world-atlas, 1:50m)
// légèrement simplifiés, sans les plus petites îles.
// Relancer avec : npm run map:simplify
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { quantize } from 'topojson-client'
import {
  presimplify, simplify, quantile, filter, filterWeight, sphericalTriangleArea, sphericalRingArea,
} from 'topojson-simplify'

const require = createRequire(import.meta.url)
const source = require.resolve('world-atlas/land-50m.json')
const topology = JSON.parse(readFileSync(source, 'utf8'))

/** Part approximative des points conservés (1 = aucune simplification) */
const KEEP = 0.45
/** Surface minimale d'une île, en stéradians (~ 800 km²) */
const MIN_ISLAND = 2e-5

let t = presimplify(topology, sphericalTriangleArea)
t = simplify(t, quantile(t, KEEP))
t = filter(t, filterWeight(t, MIN_ISLAND, sphericalRingArea))
// Retire les poids de simplification et recompresse les coordonnées
for (const arc of t.arcs) for (const p of arc) p.length = 2
t = quantize(t, 2e4)

const out = new URL('../src/assets/land.json', import.meta.url)
writeFileSync(out, JSON.stringify(t))
console.log(`land.json : ${(JSON.stringify(t).length / 1024).toFixed(0)} Ko`)
