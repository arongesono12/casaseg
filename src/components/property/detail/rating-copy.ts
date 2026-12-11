import type { RatingIneligibilityReason, RatingLevel } from '@/features/properties/property-rating';
import { defineCopy } from '@/providers/i18n-context';

/** Textos de la valoración por estrellas; los mismos que la web (propertyRating). */
export const ratingCopy = defineCopy({
  es: {
    rateAction: 'Valorar', rateThisHome: 'Valora esta vivienda', rateHint: 'Toca una estrella: 1 es la nota más baja y 5 la más alta.',
    level1: 'Muy mala', level2: 'Mala', level3: 'Correcta', level4: 'Muy buena', level5: 'Excelente',
    starLabel: '{value} de 5 estrellas', progress: '{value}/5',
    commentLabel: 'Cuéntanos tu experiencia (opcional)', commentPlaceholder: '¿Qué te gustó? ¿Qué mejorarías?', charactersLeft: '{count} caracteres restantes',
    submit: 'Enviar valoración', update: 'Actualizar valoración', close: 'Cerrar', done: 'Listo',
    thanksTitle: '¡Gracias por tu valoración!', thanksBody: 'Tu opinión ayuda a otros inquilinos a elegir mejor.',
    editHint: 'Ya valoraste esta vivienda. Puedes cambiar tu nota cuando quieras.',
    loginRequired: 'Inicia sesión para valorar esta vivienda.', loginAction: 'Iniciar sesión',
    notClient: 'Solo los clientes pueden valorar viviendas. Propietarios y administradores no votan.', isOwner: 'No puedes valorar tu propia vivienda.', inactiveProperty: 'Esta vivienda aún no está publicada.',
    selectRating: 'Elige de 1 a 5 estrellas para continuar.', loadError: 'No pudimos cargar tu valoración.', submitError: 'No se pudo guardar la valoración. Inténtalo de nuevo.', retry: 'Reintentar',
    sectionTitle: 'Valoraciones', showAllRatings: 'Mostrar las {count} reseñas', searchRatings: 'Buscar en las reseñas', noMatchingRatings: 'Ninguna reseña contiene ese texto.', noRatings: 'Aún no hay valoraciones. ¡Sé el primero en opinar!', newListing: 'Nuevo',
    ratingsCount: '{count} valoraciones', ratingsCountOne: '1 valoración', verifiedStay: 'Estancia verificada', loadRatingsError: 'No se pudieron cargar las valoraciones.', openRating: 'Valorar esta vivienda',
  },
  fr: {
    rateAction: 'Évaluer', rateThisHome: 'Évaluez ce logement', rateHint: 'Touchez une étoile : 1 est la note la plus basse et 5 la plus haute.',
    level1: 'Très mauvais', level2: 'Mauvais', level3: 'Correct', level4: 'Très bien', level5: 'Excellent',
    starLabel: '{value} sur 5 étoiles', progress: '{value}/5',
    commentLabel: 'Racontez-nous votre expérience (facultatif)', commentPlaceholder: 'Qu’avez-vous aimé ? Que faudrait-il améliorer ?', charactersLeft: '{count} caractères restants',
    submit: 'Envoyer la note', update: 'Mettre à jour la note', close: 'Fermer', done: 'Terminé',
    thanksTitle: 'Merci pour votre note !', thanksBody: 'Votre avis aide les autres locataires à mieux choisir.',
    editHint: 'Vous avez déjà noté ce logement. Vous pouvez modifier votre note à tout moment.',
    loginRequired: 'Connectez-vous pour évaluer ce logement.', loginAction: 'Se connecter',
    notClient: 'Seuls les clients peuvent évaluer les logements. Propriétaires et administrateurs ne votent pas.', isOwner: 'Vous ne pouvez pas évaluer votre propre logement.', inactiveProperty: 'Ce logement n’est pas encore publié.',
    selectRating: 'Choisissez de 1 à 5 étoiles pour continuer.', loadError: 'Impossible de charger votre note.', submitError: 'La note n’a pas pu être enregistrée. Réessayez.', retry: 'Réessayer',
    sectionTitle: 'Évaluations', showAllRatings: 'Afficher les {count} avis', searchRatings: 'Rechercher dans les avis', noMatchingRatings: 'Aucun avis ne contient ce texte.', noRatings: 'Pas encore d’évaluation. Soyez le premier à donner votre avis !', newListing: 'Nouveau',
    ratingsCount: '{count} évaluations', ratingsCountOne: '1 évaluation', verifiedStay: 'Séjour vérifié', loadRatingsError: 'Impossible de charger les évaluations.', openRating: 'Évaluer ce logement',
  },
  en: {
    rateAction: 'Rate', rateThisHome: 'Rate this home', rateHint: 'Tap a star: 1 is the lowest score and 5 the highest.',
    level1: 'Very poor', level2: 'Poor', level3: 'Fair', level4: 'Very good', level5: 'Excellent',
    starLabel: '{value} of 5 stars', progress: '{value}/5',
    commentLabel: 'Tell us about your experience (optional)', commentPlaceholder: 'What did you like? What would you improve?', charactersLeft: '{count} characters left',
    submit: 'Submit rating', update: 'Update rating', close: 'Close', done: 'Done',
    thanksTitle: 'Thanks for your rating!', thanksBody: 'Your feedback helps other tenants choose better.',
    editHint: 'You already rated this home. You can change your score at any time.',
    loginRequired: 'Sign in to rate this home.', loginAction: 'Sign in',
    notClient: 'Only clients can rate homes. Owners and administrators cannot vote.', isOwner: 'You cannot rate your own home.', inactiveProperty: 'This home is not published yet.',
    selectRating: 'Choose 1 to 5 stars to continue.', loadError: 'We could not load your rating.', submitError: 'The rating could not be saved. Please try again.', retry: 'Retry',
    sectionTitle: 'Ratings', showAllRatings: 'Show all {count} reviews', searchRatings: 'Search reviews', noMatchingRatings: 'No review contains that text.', noRatings: 'No ratings yet. Be the first to share your opinion!', newListing: 'New',
    ratingsCount: '{count} ratings', ratingsCountOne: '1 rating', verifiedStay: 'Verified stay', loadRatingsError: 'The ratings could not be loaded.', openRating: 'Rate this home',
  },
});

export type RatingCopy = (typeof ratingCopy)['es'];

export const levelLabel = (copy: RatingCopy, level: RatingLevel): string => copy[`level${level}`];

const REASON_KEYS: Record<RatingIneligibilityReason, keyof RatingCopy> = {
  not_authenticated: 'loginRequired',
  not_client: 'notClient',
  is_owner: 'isOwner',
  inactive_property: 'inactiveProperty',
};

export const ineligibleLabel = (copy: RatingCopy, reason: RatingIneligibilityReason): string => copy[REASON_KEYS[reason]];
