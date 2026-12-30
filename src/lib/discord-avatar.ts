/** Portrait Discord public. `avatar` est le hash renvoyé par l’API Discord, ou null. */
export function discordAvatarUrl(discordId: string, avatar: string | null) {
  if (!avatar || !/^[\w-]+$/.test(avatar)) return null;
  if (!/^\d{5,25}$/.test(discordId)) return null;
  return `https://cdn.discordapp.com/avatars/${discordId}/${avatar}.png?size=64`;
}
