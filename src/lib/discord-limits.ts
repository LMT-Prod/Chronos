/** Taille maximale d’un message Discord, en caractères. */
export const DISCORD_MESSAGE_LIMIT = 2000;

/**
 * Plafond du message libre publié dans le salon via webhook.
 * On reste sous la limite Discord pour laisser de la marge aux mentions
 * et au formatage.
 */
export const WEBHOOK_MAX_LENGTH = 1900;

/** Consigne réservée à l’interface admin. Ne pas l’afficher à un membre. */
export const DISCORD_BOT_SETUP =
  "Les messages privés sont inactifs. Ajoutez DISCORD_BOT_TOKEN dans les variables d’environnement du serveur, puis redéployez.";

/** Refuse un texte trop long. Ne le raccourcit pas. */
export function limitMessage(content: string, limit: number) {
  if (content.length > limit)
    throw new Error(
      `Message refusé : ${content.length} caractères, limite ${limit}.`,
    );
  return content;
}
