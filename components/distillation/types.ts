import type { DistillationInputs } from '@/lib/distillation';

export interface SavedDistillationScenario {
  id: string;
  label: string;
  inputs: DistillationInputs;
  distillateFlow_kmol_h: number;
  bottomsFlow_kmol_h: number;
  minimumReflux_Rmin: number | null;
  totalTheoreticalStages: number | null;
  fractionalTheoreticalStages: number | null;
  feedStageNumber: number | null;
  feasibilityLabel: string;
}
