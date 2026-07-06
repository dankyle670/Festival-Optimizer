/**
 * Modele de donnees du Festival Optimizer.
 *
 * Toutes les entites sont fictives mais realistes : lieux parisiens, expositions
 * de photographie, creneaux horaires avec affluence estimee, et profils visiteurs.
 * Les types sont volontairement simples pour rester lisibles et testables.
 */

/** Thematiques photographiques couvertes par le festival. */
export type Theme =
  | "photojournalisme"
  | "portrait"
  | "nature"
  | "street"
  | "architecture"
  | "mode"
  | "documentaire"
  | "experimental";

/** Un lieu d'exposition (musee, fondation, galerie...). */
export interface Venue {
  id: string;
  name: string;
  /** Arrondissement de Paris (indicatif). */
  district: string;
  /** Capacite d'accueil simultanee (nb de visiteurs). */
  capacity: number;
  /**
   * Coordonnees simplifiees sur une grille fictive en kilometres.
   * Servent uniquement a estimer les temps de trajet entre lieux.
   */
  coord: { x: number; y: number };
}

/**
 * Un creneau horaire pour une exposition, avec l'affluence estimee.
 * `estimatedOccupancy` est un ratio d'occupation dans [0, 1] :
 *   0   = lieu vide,
 *   0.8 = proche de la saturation,
 *   1   = complet.
 */
export interface Slot {
  /** Heure de debut au format "HH:MM". */
  start: string;
  /** Heure de fin au format "HH:MM". */
  end: string;
  /** Taux d'occupation estime dans [0, 1]. */
  estimatedOccupancy: number;
}

/** Une exposition presentee dans un lieu, sur plusieurs creneaux. */
export interface Exhibition {
  id: string;
  title: string;
  /** Reference vers le lieu (`Venue.id`). */
  venueId: string;
  /** Thematiques de l'exposition. */
  themes: Theme[];
  /** Notoriete / caractere "incontournable" dans [0, 1]. */
  popularity: number;
  /** Duree moyenne de visite conseillee, en minutes. */
  visitDuration: number;
  /** Creneaux horaires avec leur affluence estimee. */
  slots: Slot[];
}

/** Un visiteur du festival et ses preferences. */
export interface Visitor {
  id: string;
  name: string;
  /**
   * Interets ponderes par thematique, chaque poids dans [0, 1].
   * Les thematiques absentes sont traitees comme un interet nul.
   */
  interests: Partial<Record<Theme, number>>;
  /** Fenetre de presence sur le festival (format "HH:MM"). */
  availability: { start: string; end: string };
  /** Temps total disponible pour visiter, en minutes. */
  timeBudget: number;
  /**
   * Aversion a la foule dans [0, 1] :
   *   0 = indifferent a l'affluence,
   *   1 = cherche activement a eviter la foule.
   */
  crowdAversion: number;
  /** Nombre maximum d'expositions souhaite (rythme de visite). */
  maxVisits?: number;
}

/** Poids de base des criteres de scoring (avant personnalisation). */
export interface Weights {
  interest: number;
  crowd: number;
  popularity: number;
}

/** Seuils metier utilises par le moteur. */
export interface Thresholds {
  /** A partir de ce taux d'occupation, on emet un avertissement de saturation. */
  saturationWarn: number;
  /** A partir de ce taux, le creneau est considere complet (infaisable). */
  saturationFull: number;
}

/** Detail explicable d'un score pour une exposition sur un creneau donne. */
export interface ScoreBreakdown {
  /** Sous-scores bruts, chacun dans [0, 1]. */
  subScores: {
    interest: number;
    crowd: number;
    popularity: number;
  };
  /** Poids effectifs (personnalises puis normalises, somme = 1). */
  weights: {
    interest: number;
    crowd: number;
    popularity: number;
  };
  /** Contribution de chaque critere au score final (sous-score x poids). */
  contributions: {
    interest: number;
    crowd: number;
    popularity: number;
  };
  /** Score final dans [0, 1]. */
  total: number;
  /** Le creneau respecte-t-il les contraintes dures (non complet) ? */
  feasible: boolean;
  /** Explications lisibles justifiant le score. */
  reasons: string[];
  /** Avertissements (proche saturation, hors interets...). */
  warnings: string[];
}
