/** Data only (no imports from the model), so the project schema can use it. */
import * as z from 'zod';
const int=z.number().int();
export const behaviorSchema=z.strictObject({type:z.enum(['fixed','look','wander','patrol','follow','flee']),
  /** Tiles around home (wander) or around the player (look, flee). */ radius:int.min(1).max(20).optional(),
  /** Rest after reaching a destination. */ pauseMs:int.min(0).max(60000).optional(),
  /** Custom route for patrol. */ points:z.array(z.strictObject({x:int.min(0),y:int.min(0)})).max(32).optional()});
export type Behavior=z.infer<typeof behaviorSchema>;
export const behaviorNames:Record<Behavior['type'],string>={fixed:'Parado',look:'Olha o jogador',wander:'Anda ao acaso',patrol:'Patrulha (pontos)',follow:'Segue o jogador',flee:'Foge do jogador'};
