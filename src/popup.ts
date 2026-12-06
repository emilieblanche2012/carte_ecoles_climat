import { animate, stagger } from 'motion'
import type { MapPoint } from './types'

const SVG_NS = 'http://www.w3.org/2000/svg'
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

/** Marge entre une fenêtre et les bords de la carte (px) */
const EDGE = 16
/** Distance entre le point et la fenêtre à l'ouverture (px) */
const GAP = 28
/** Le point d'accroche du trait évite les coins arrondis de la fenêtre (px) */
const CORNER = 22

/**
 * Gère les fenêtres d'information : plusieurs peuvent être ouvertes à la fois,
 * une par point. Un clic sur un point ouvre sa fenêtre, ou la ferme si elle est ouverte.
 */
export class Popups {
  private readonly bounds: HTMLElement
  private readonly open = new Map<string, Card>()
  private readonly filterNames: Map<string, string>
  private readonly onCountChange: (count: number) => void
  private zTop = 10

  /**
   * @param filterNames nom affiché de chaque filtre, par identifiant
   * @param onCountChange appelé quand le nombre de fenêtres ouvertes change
   */
  constructor(
    bounds: HTMLElement,
    filterNames: Map<string, string>,
    onCountChange: (count: number) => void = () => {},
  ) {
    this.bounds = bounds
    this.filterNames = filterNames
    this.onCountChange = onCountChange

    // Échap ferme la fenêtre active (celle qui a le focus, sinon celle du dessus)
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || this.open.size === 0) return
      const cards = [...this.open.values()]
      const focused = cards.find((c) => c.el.contains(document.activeElement))
      const target = focused ?? cards.reduce((a, b) => (a.z > b.z ? a : b))
      this.close(target.point.id)
    })
    window.addEventListener('resize', () => {
      for (const card of this.open.values()) card.refit()
    })
  }

  toggle(point: MapPoint, marker: SVGGElement): void {
    if (this.open.has(point.id)) this.close(point.id)
    else this.show(point, marker)
  }

  /** Ferme toutes les fenêtres d'un coup */
  closeAll(): void {
    for (const id of [...this.open.keys()]) this.close(id)
  }

  /** Ferme les fenêtres dont le point ne passe plus le test (ex. point masqué par un filtre) */
  closeWhere(test: (point: MapPoint) => boolean): void {
    for (const [id, card] of [...this.open]) if (test(card.point)) this.close(id)
  }

  private show(point: MapPoint, marker: SVGGElement): void {
    const tags = point.filtres.map((id) => this.filterNames.get(id) ?? id)
    const card = new Card(this.bounds, point, marker, tags, {
      onClose: () => this.close(point.id),
      onFront: () => this.bringToFront(card),
    })
    this.open.set(point.id, card)
    this.bringToFront(card)
    card.show()
    this.onCountChange(this.open.size)
  }

  private close(id: string): void {
    const card = this.open.get(id)
    if (!card) return
    this.open.delete(id)
    const restoreFocus = card.el.contains(document.activeElement)
    card.hide(restoreFocus)
    this.onCountChange(this.open.size)
  }

  private bringToFront(card: Card): void {
    if (card.z === this.zTop) return
    card.setZ(++this.zTop)
  }
}

/**
 * Une fenêtre : s'ouvre en « pop » depuis son point, reste reliée à lui
 * par un trait et peut être déplacée à la souris ou au doigt.
 */
class Card {
  readonly el: HTMLElement
  readonly point: MapPoint
  z = 0

  private readonly bounds: HTMLElement
  private readonly marker: SVGGElement
  private readonly tether: SVGSVGElement
  private readonly line: SVGLineElement
  private readonly anchor: SVGCircleElement
  /** Position de la fenêtre dans la carte (px) */
  private left = 0
  private top = 0
  /** Vrai dès que la fenêtre a été déplacée à la main */
  private moved = false
  private drag: { id: number; x: number; y: number; left: number; top: number } | null = null
  private frame = 0
  /**
   * Point d'accroche du trait sur la fenêtre, en fraction de sa largeur et de sa hauteur.
   * Fixé à l'ouverture : il ne glisse pas quand on déplace la fenêtre.
   */
  private anchorAt = { fx: 0, fy: 0.5 }

  constructor(
    bounds: HTMLElement,
    point: MapPoint,
    marker: SVGGElement,
    tags: string[],
    actions: { onClose: () => void; onFront: () => void },
  ) {
    this.bounds = bounds
    this.point = point
    this.marker = marker

    // Trait, dessiné sous toutes les fenêtres
    this.tether = document.createElementNS(SVG_NS, 'svg')
    this.tether.classList.add('tether')
    this.tether.setAttribute('aria-hidden', 'true')
    this.line = document.createElementNS(SVG_NS, 'line')
    this.anchor = document.createElementNS(SVG_NS, 'circle')
    this.anchor.setAttribute('r', '4')
    this.tether.append(this.line, this.anchor)

    const titleId = `card-title-${point.id}`
    this.el = document.createElement('article')
    this.el.className = 'card'
    this.el.tabIndex = -1
    this.el.setAttribute('role', 'dialog')
    this.el.setAttribute('aria-modal', 'false')
    this.el.setAttribute('aria-labelledby', titleId)
    this.el.innerHTML = `
      <button class="card__close" type="button" aria-label="Fermer">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
      </button>
      <figure class="card__media" data-reveal data-handle></figure>
      <div class="card__body">
        <h2 class="card__title" id="${titleId}" data-reveal data-handle></h2>
        <div class="card__scroll" data-reveal>
          <p class="card__text"></p>
          <div class="card__sources">
            <p class="card__sources-label">Sources</p>
            <ul></ul>
          </div>
        </div>
      </div>
      <footer class="card__tags"></footer>`
    this.fill()
    // Bandeau du bas : les filtres auxquels correspond le point
    const tagBand = this.el.querySelector<HTMLElement>('.card__tags')!
    tagBand.hidden = tags.length === 0
    tagBand.append(
      ...tags.map((tag) => {
        const span = document.createElement('span')
        span.textContent = tag
        return span
      }),
    )

    this.el.querySelector('.card__close')!.addEventListener('click', actions.onClose)
    this.el.addEventListener('pointerdown', actions.onFront)
    this.el.addEventListener('focusin', actions.onFront)
    this.setupDrag()
  }

  setZ(z: number): void {
    this.z = z
    this.el.style.zIndex = String(z)
  }

  async show(): Promise<void> {
    this.marker.classList.add('is-active')
    this.marker.setAttribute('aria-expanded', 'true')
    this.el.style.opacity = '0' // évite un éclair avant le début de l'animation
    this.bounds.append(this.tether, this.el)
    this.place()
    this.startTether()
    // Le focus va sur la fenêtre : Tab mène ensuite au bouton Fermer et aux liens
    this.el.focus({ preventScroll: true })

    if (reducedMotion.matches) {
      await animate(this.el, { opacity: [0, 1] }, { duration: 0.2 })
      return
    }
    const reveal = this.el.querySelectorAll<HTMLElement>('[data-reveal]')
    animate(reveal, { opacity: 0, y: 14 }, { duration: 0 })
    await Promise.all([
      animate(
        this.el,
        { opacity: [0, 1], scale: [0.35, 1] },
        { type: 'spring', visualDuration: 0.45, bounce: 0.28 },
      ),
      animate(
        reveal,
        { opacity: [0, 1], y: [14, 0] },
        { duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: stagger(0.09, { startDelay: 0.15 }) },
      ),
    ])
  }

  async hide(restoreFocus: boolean): Promise<void> {
    this.endDrag()
    this.el.inert = true
    this.marker.classList.remove('is-active')
    this.marker.removeAttribute('aria-expanded')
    if (restoreFocus) this.marker.focus({ preventScroll: true })

    if (reducedMotion.matches) {
      await animate(this.el, { opacity: 0 }, { duration: 0.15 })
    } else {
      // La fenêtre se rétracte vers son point, même après avoir été déplacée
      const p = this.markerCenter()
      this.el.style.transformOrigin = `${p.x - this.left}px ${p.y - this.top}px`
      await animate(this.el, { opacity: 0, scale: 0.4 }, { duration: 0.24, ease: [0.4, 0, 1, 1] })
    }
    cancelAnimationFrame(this.frame)
    this.el.remove()
    this.tether.remove()
  }

  /** Après un redimensionnement de la fenêtre du navigateur */
  refit(): void {
    if (this.moved) this.moveTo(this.left, this.top)
    else this.place()
  }

  // ---------- Contenu ----------

  private fill(): void {
    const point = this.point
    this.el.querySelector('.card__title')!.textContent = point.lieu
    this.el.querySelector('.card__text')!.textContent = point.texte

    this.fillMedia(this.el.querySelector<HTMLElement>('.card__media')!)

    this.el.querySelector('.card__sources ul')!.append(
      ...point.sources.map((source) => {
        const li = document.createElement('li')
        if (/^https?:\/\//.test(source)) {
          const a = document.createElement('a')
          a.href = source
          a.target = '_blank'
          a.rel = 'noopener noreferrer'
          a.title = source
          a.textContent = source.replace(/^https?:\/\/(www\.)?/, '')
          li.append(a)
        } else {
          li.textContent = source
        }
        return li
      }),
    )
    this.el.querySelector<HTMLElement>('.card__sources')!.hidden = point.sources.length === 0
  }

  /** Image unique, ou diaporama si plusieurs images. Sans image, pas d'emplacement. */
  private fillMedia(media: HTMLElement): void {
    const images = this.point.images
    if (images.length === 0) {
      media.remove()
      this.el.classList.add('card--text-only')
      return
    }

    const slides = images.map((image, i) => {
      const img = document.createElement('img')
      img.src = import.meta.env.BASE_URL + image.fichier
      img.alt = image.description
      img.draggable = false
      img.decoding = 'async'
      img.className = 'card__img'
      img.classList.toggle('card__img--whole', !!image.entiere)
      if (i > 0) {
        img.hidden = true
        img.loading = 'lazy'
      }
      return img
    })
    const frame = document.createElement('div')
    frame.className = 'card__frame'
    frame.append(...slides)
    media.append(frame)

    // Légende sous l'image, qui suit le diaporama
    const caption = document.createElement('figcaption')
    caption.className = 'card__caption'
    const showCaption = (i: number) => {
      const text = images[i].legende
      caption.hidden = !text
      caption.replaceChildren(...(text ? withItalics(text) : []))
    }
    showCaption(0)
    media.append(caption)
    if (slides.length < 2) return

    // Diaporama : flèches et pastilles
    let index = 0
    const dots = document.createElement('div')
    dots.className = 'card__dots'
    dots.setAttribute('aria-hidden', 'true')
    dots.append(...slides.map(() => document.createElement('span')))
    const counter = document.createElement('span')
    counter.className = 'visually-hidden'
    counter.setAttribute('aria-live', 'polite')

    const go = (next: number) => {
      const from = slides[index]
      index = (next + slides.length) % slides.length
      const to = slides[index]
      from.hidden = true
      to.hidden = false
      ;[...dots.children].forEach((d, i) => d.classList.toggle('is-current', i === index))
      counter.textContent = `Image ${index + 1} sur ${slides.length}`
      showCaption(index)
      if (!reducedMotion.matches) {
        animate(to, { opacity: [0, 1], scale: [1.03, 1] }, { duration: 0.45, ease: [0.22, 1, 0.36, 1] })
      }
    }
    const arrow = (dir: -1 | 1) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = `card__arrow card__arrow--${dir < 0 ? 'prev' : 'next'}`
      b.setAttribute('aria-label', dir < 0 ? 'Image précédente' : 'Image suivante')
      b.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="${dir < 0 ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      b.addEventListener('click', () => go(index + dir))
      return b
    }
    frame.append(arrow(-1), arrow(1), dots, counter)
    dots.children[0].classList.add('is-current')
  }

  // ---------- Position ----------

  /** Centre du point, dans le repère de la carte */
  private markerCenter(): { x: number; y: number } {
    const area = this.bounds.getBoundingClientRect()
    const dot = this.marker.querySelector('.marker__dot')!.getBoundingClientRect()
    return { x: dot.left + dot.width / 2 - area.left, y: dot.top + dot.height / 2 - area.top }
  }

  /**
   * Position d'ouverture : à côté du point (à droite ou à gauche selon la place),
   * centrée verticalement sur lui. Sur petit écran, en bas de la carte.
   */
  private place(): void {
    const area = this.bounds.getBoundingClientRect()
    const p = this.markerCenter()
    const compact = area.width < 640
    this.el.classList.toggle('card--sheet', compact)

    const w = this.el.offsetWidth
    const h = this.el.offsetHeight
    let left: number
    let top: number
    if (compact) {
      left = (area.width - w) / 2
      top = area.height - h - EDGE
    } else {
      const fitsRight = area.width - p.x - GAP - EDGE >= w
      left = fitsRight || p.x < area.width / 2 ? p.x + GAP : p.x - GAP - w
      top = p.y - h / 2
    }
    this.moveTo(left, top)
    this.el.style.transformOrigin = `${p.x - this.left}px ${p.y - this.top}px`
    this.anchorAt = anchorFacing(p, this.left, this.top, w, h)
  }

  /** Déplace la fenêtre en la gardant entièrement dans la carte */
  private moveTo(left: number, top: number): void {
    const area = this.bounds.getBoundingClientRect()
    const w = this.el.offsetWidth
    const h = this.el.offsetHeight
    this.left = clamp(left, EDGE, Math.max(EDGE, area.width - w - EDGE))
    this.top = clamp(top, EDGE, Math.max(EDGE, area.height - h - EDGE))
    this.el.style.left = `${this.left}px`
    this.el.style.top = `${this.top}px`
  }

  // ---------- Déplacement ----------

  private setupDrag(): void {
    this.el.addEventListener('pointerdown', (e) => {
      const target = e.target as Element
      if (e.button !== 0 || !target.closest('[data-handle]') || target.closest('a, button')) return
      e.preventDefault()
      this.el.setPointerCapture(e.pointerId)
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: this.left, top: this.top }
      this.el.classList.add('is-dragging')
    })
    this.el.addEventListener('pointermove', (e) => {
      if (!this.drag || e.pointerId !== this.drag.id) return
      this.moved = true
      this.moveTo(this.drag.left + e.clientX - this.drag.x, this.drag.top + e.clientY - this.drag.y)
    })
    const end = (e: PointerEvent) => {
      if (this.drag && e.pointerId === this.drag.id) this.endDrag()
    }
    this.el.addEventListener('pointerup', end)
    this.el.addEventListener('pointercancel', end)
  }

  private endDrag(): void {
    if (this.drag && this.el.hasPointerCapture(this.drag.id)) {
      this.el.releasePointerCapture(this.drag.id)
    }
    this.drag = null
    this.el.classList.remove('is-dragging')
  }

  // ---------- Trait entre le point et la fenêtre ----------

  private startTether(): void {
    const tick = () => {
      this.drawTether()
      this.frame = requestAnimationFrame(tick)
    }
    tick()
  }

  /** Relie le point à son accroche fixe sur la fenêtre (redessiné à chaque image) */
  private drawTether(): void {
    const area = this.bounds.getBoundingClientRect()
    const card = this.el.getBoundingClientRect()
    const p = this.markerCenter()
    const x = card.left - area.left + this.anchorAt.fx * card.width
    const y = card.top - area.top + this.anchorAt.fy * card.height

    this.line.setAttribute('x1', p.x.toFixed(1))
    this.line.setAttribute('y1', p.y.toFixed(1))
    this.line.setAttribute('x2', x.toFixed(1))
    this.line.setAttribute('y2', y.toFixed(1))
    this.anchor.setAttribute('cx', x.toFixed(1))
    this.anchor.setAttribute('cy', y.toFixed(1))
    // Le trait apparaît et disparaît avec la fenêtre
    this.tether.style.opacity = getComputedStyle(this.el).opacity
  }
}

/**
 * Accroche sur le côté de la fenêtre tourné vers le point, en face de lui
 * (en fraction de la largeur et de la hauteur de la fenêtre).
 */
function anchorFacing(
  p: { x: number; y: number },
  left: number,
  top: number,
  w: number,
  h: number,
): { fx: number; fy: number } {
  const alongY = clamp((p.y - top) / h, CORNER / h, 1 - CORNER / h)
  const alongX = clamp((p.x - left) / w, CORNER / w, 1 - CORNER / w)
  if (p.x < left) return { fx: 0, fy: alongY }
  if (p.x > left + w) return { fx: 1, fy: alongY }
  if (p.y < top) return { fx: alongX, fy: 0 }
  if (p.y > top + h) return { fx: alongX, fy: 1 }
  return { fx: 0, fy: 0.5 }
}

/** Transforme « texte *en italique* » en nœuds, le passage entre astérisques dans un <em> */
function withItalics(text: string): Node[] {
  return text.split('*').map((part, i) => {
    if (i % 2 === 0) return document.createTextNode(part)
    const em = document.createElement('em')
    em.textContent = part
    return em
  })
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max)
}
