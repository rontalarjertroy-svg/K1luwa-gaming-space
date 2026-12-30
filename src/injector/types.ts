export type TestMode =
  | 'uniformity'
  | 'spray'
  | 'leak'
  | 'backflush'
  | 'auto';

export type ConsoleView = 'bench' | 'ultrasonic' | 'diagnostics' | 'log';

export type CylinderStatus = 'Nominal' | 'Restricted' | 'Leaking' | 'Fault';

export interface InjectorState {
  id: number;
  label: string;
  ratedFlowCc: number; // Manufacturer spec @ 3.0 bar (cc/min)
  nominalResistanceOhm: number; // e.g. 12.2 Ω high-impedance saturated
  resistanceOhm: number;
  inductanceMh: number;
  deadTimeMs: number;
  nominalAngleDeg: number;
  sprayAngleDeg: number;
  /** 0 (spotless) to 100 (severely carbon fouled) */
  carbonLevel: number;
  /** 0 (sealed) to 100 (badly weeping pintle seat) */
  leakSeverity: number;
  /** Accumulated calibration fluid in graduated tube (mL, max 150) */
  tubeVolumeMl: number;
  /** Accumulated leak droplets observed during leak test */
  leakDrops: number;
  /** Spray symmetry 0 (severely skewed/split) to 1 (perfect cone) */
  symmetry: number;
  /** Whether cylinder is manually enabled/disabled for firing */
  enabled: boolean;
  /** Baseline snapshot values for Before/After diagnostics */
  baselineFlowCc: number;
  baselineCarbon: number;
  baselineLeak: number;
  /** Momentary firing visual state 0..1 */
  pulseGlow: number;
  /** Current live flow rate under active bench settings (cc/min) */
  liveFlowCc: number;
  /** Permanent mechanical fault (e.g., degraded coil winding) */
  coilFault: boolean;
}

export interface BenchSettings {
  mode: TestMode;
  rpm: number; // 600 - 7500
  pulseWidthMs: number; // 1.0 - 12.0
  pressureBar: number; // 1.5 - 6.0
  timerSec: number; // 5 - 60
  cylinderCount: 4 | 6;
}

export interface UltrasonicSettings {
  frequencyKhz: 28 | 40 | 68;
  targetTempC: number; // 25 - 65
  currentTempC: number;
  pulseSolenoids: boolean;
  durationSec: number; // 15 - 120
  solventSaturationPct: number; // 0 - 100
}

export interface AutoSequenceStage {
  name: string;
  mode: TestMode | 'ultrasonic';
  durationSec: number;
  pressureBar: number;
  rpm: number;
  pulseWidthMs: number;
}

export interface BankPreset {
  id: string;
  name: string;
  engineType: string;
  description: string;
  cylinderCount: 4 | 6;
  ratedFlowCc: number;
  injectors: Array<{
    carbonLevel: number;
    leakSeverity: number;
    resistanceOhm: number;
    inductanceMh: number;
    nominalAngleDeg: number;
    symmetry: number;
    coilFault?: boolean;
  }>;
}

export interface ServiceLogEntry {
  id: string;
  timestamp: string;
  presetName: string;
  operation: string;
  cylinderCount: 4 | 6;
  beforeImbalancePct: number;
  afterImbalancePct: number;
  avgFlowBeforeCc: number;
  avgFlowAfterCc: number;
  carbonRemovedPct: number;
  verdict: 'Pass' | 'Review' | 'Fail';
  injectorsSnapshot: Array<{
    label: string;
    flowCc: number;
    carbonLevel: number;
    leakSeverity: number;
    resistanceOhm: number;
    status: CylinderStatus;
  }>;
}
