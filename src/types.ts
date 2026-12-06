/** Une image d'une fenêtre */
export interface PointImage {
  /** Chemin relatif au dossier public/, ex. « images/gando.webp » (voir npm run images) */
  fichier: string
  /** Description de l'image pour les lecteurs d'écran */
  description: string
  /** Légende affichée sous l'image ; le texte entre *astérisques* est mis en italique */
  legende?: string
  /** Vrai pour montrer l'image en entier (affiche, capture d'écran) au lieu de la recadrer */
  entiere?: boolean
}

/** Un point de la carte, tel que décrit dans src/data/points.json */
export interface MapPoint {
  id: string
  /** Lieu, affiché comme titre de la fenêtre, ex. « Gando, Burkina Faso » */
  lieu: string
  latitude: number
  longitude: number
  /** Identifiants des filtres du point (voir src/data/filtres.json) */
  filtres: string[]
  texte: string
  /**
   * Sources : une adresse commençant par http(s) devient un lien,
   * tout autre texte (ex. le nom d'un document) est affiché tel quel.
   */
  sources: string[]
  /** Images de la fenêtre : aucune, une, ou plusieurs (diaporama) */
  images: PointImage[]
}

/** Une catégorie de filtres, telle que décrite dans src/data/filtres.json */
export interface FilterCategory {
  id: string
  titre: string
  filtres: { id: string; nom: string }[]
}
