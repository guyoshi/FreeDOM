/** Project settings for the game HUD. No DOM here. */
import * as z from 'zod';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),color=z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const hudSchema=z.strictObject({
  colors:z.strictObject({ink:color,panel:color,accent:color,good:color,track:color}).partial().optional(),
  /** What this game calls its characters, e.g. "Moradores". */
  peopleLabel:z.string().min(1).max(20).optional(),
  /** Skills listed on a character sheet, in order. Without it, the skills the rules use. */
  skills:z.array(z.strictObject({id,name:z.string().min(1).max(30),icon:z.enum(['sprout','basket','pick','hammer','gift','heart','chat','card','axe','fish','pot','boot']).optional()})).max(6).optional()
});
export type HudSettings=z.infer<typeof hudSchema>;
