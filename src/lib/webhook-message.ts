import { z } from "zod";
import { WEBHOOK_MAX_LENGTH } from "./discord-limits";

// Message libre du salon. trim puis longueur : les espaces seuls sont refusés,
// et on n’atteint pas la limite Discord de 2 000 caractères.
export const webhookMessageSchema = z
  .object({
    content: z.string().trim().min(1).max(WEBHOOK_MAX_LENGTH),
  })
  .strict();
