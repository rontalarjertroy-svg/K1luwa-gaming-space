import {
  AutoSequenceStage,
  BankPreset,
  BenchSettings,
  CylinderStatus,
  InjectorState,
} from './types';

export const BANK_PRESETS: BankPreset[] = [
  {
    id: 'gdi_fouled_4',
    name: '4-Cyl GDI (Carbon Fouled)',
    engineType: '2.0L Turbo Direct Injection',
    description: 'Cylinders 2 and 3 carry heavy tip carbon and narrow, asymmetric spray cones causing rough idle.',
    cylinderCount: 4,
    ratedFlowCc: 380,
    injectors: [
      { carbonLevel: 26, leakSeverity: 0, resistanceOhm: 12.1, inductanceMh: 8.4, nominalAngleDeg: 32, symmetry: 0.88 },
      { carbonLevel: 78, leakSeverity: 12, resistanceOhm: 12.3, inductanceMh: 8.6, nominalAngleDeg: 32, symmetry: 0.42 },
      { carbonLevel: 64, leakSeverity: 0, resistanceOhm: 12.2, inductanceMh: 8.5, nominalAngleDeg: 32, symmetry: 0.56 },
      { carbonLevel: 18, leakSeverity: 0, resistanceOhm: 12.0, inductanceMh: 8.3, nominalAngleDeg: 32, symmetry: 0.93 },
    ],
  },
  {
    id: 'port_misfire_6',
    name: '6-Cyl Port (Misfire Set)',
    engineType: '3.5L V6 Multi-Port',
    description: 'Cylinder 4 has a weeping pintle seat under rail pressure; Cylinder 6 shows restricted basket flow.',
    cylinderCount: 6,
    ratedFlowCc: 310,
    injectors: [
      { carbonLevel: 22, leakSeverity: 0, resistanceOhm: 14.2, inductanceMh: 9.8, nominalAngleDeg: 28, symmetry: 0.91 },
      { carbonLevel: 38, leakSeverity: 0, resistanceOhm: 14.4, inductanceMh: 9.9, nominalAngleDeg: 28, symmetry: 0.80 },
      { carbonLevel: 14, leakSeverity: 0, resistanceOhm: 14.1, inductanceMh: 9.7, nominalAngleDeg: 28, symmetry: 0.96 },
      { carbonLevel: 44, leakSeverity: 68, resistanceOhm: 14.3, inductanceMh: 9.9, nominalAngleDeg: 28, symmetry: 0.72 },
      { carbonLevel: 28, leakSeverity: 10, resistanceOhm: 14.5, inductanceMh: 10.0, nominalAngleDeg: 28, symmetry: 0.86 },
      { carbonLevel: 82, leakSeverity: 0, resistanceOhm: 14.6, inductanceMh: 10.2, nominalAngleDeg: 28, symmetry: 0.36 },
    ],
  },
  {
    id: 'e85_highflow_4',
    name: '4-Cyl High-Flow (E85 Varnish)',
    engineType: '2.5L Tuned Performance',
    description: 'Ethanol varnish film across all four 850 cc/min injectors with mild coil wear on Cylinder 1.',
    cylinderCount: 4,
    ratedFlowCc: 850,
    injectors: [
      { carbonLevel: 46, leakSeverity: 8, resistanceOhm: 11.8, inductanceMh: 6.2, nominalAngleDeg: 36, symmetry: 0.74 },
      { carbonLevel: 54, leakSeverity: 0, resistanceOhm: 12.1, inductanceMh: 6.4, nominalAngleDeg: 36, symmetry: 0.68 },
      { carbonLevel: 35, leakSeverity: 18, resistanceOhm: 12.2, inductanceMh: 6.3, nominalAngleDeg: 36, symmetry: 0.82 },
      { carbonLevel: 49, leakSeverity: 0, resistanceOhm: 12.0, inductanceMh: 6.4, nominalAngleDeg: 36, symmetry: 0.71 },
    ],
  },
  {
    id: 'clean_ref_4',
    name: '4-Cyl Reference Set',
    engineType: 'OEM Matched Baseline',
    description: 'Freshly calibrated injectors matched within 1.5% flow tolerance for comparison.',
    cylinderCount: 4,
    ratedFlowCc: 380,
    injectors: [
      { carbonLevel: 4, leakSeverity: 0, resistanceOhm: 12.1, inductanceMh: 8.4, nominalAngleDeg: 32, symmetry: 0.98 },
      { carbonLevel: 3, leakSeverity: 0, resistanceOhm: 12.2, inductanceMh: 8.4, nominalAngleDeg: 32, symmetry: 0.99 },
      { carbonLevel: 5, leakSeverity: 0, resistanceOhm: 12.1, inductanceMh: 8.4, nominalAngleDeg: 32, symmetry: 0.97 },
      { carbonLevel: 4, leakSeverity: 0, resistanceOhm: 12.2, inductanceMh: 8.4, nominalAngleDeg: 32, symmetry: 0.98 },
    ],
  },
];

export const AUTO_SEQUENCE_STAGES: AutoSequenceStage[] = [
  { name: 'Static Leak Check', mode: 'leak', durationSec: 5, pressureBar: 5.0, rpm: 0, pulseWidthMs: 0 },
  { name: 'Spray Pattern Scan', mode: 'spray', durationSec: 5, pressureBar: 3.5, rpm: 2400, pulseWidthMs: 3.5 },
  { name: 'Reverse Backflush', mode: 'backflush', durationSec: 8, pressureBar: 4.5, rpm: 1800, pulseWidthMs: 6.0 },
  { name: 'Pulse Flush Cycle', mode: 'uniformity', durationSec: 8, pressureBar: 4.0, rpm: 3600, pulseWidthMs: 5.0 },
];

/**
 * Effective static flow rate in cc/min at current pressure & carbon fouling level.
 * Uses orifice equation Q2 = Q1 * sqrt(P2 / P1).
 */
export function computeEffectiveStaticFlow(inj: InjectorState, pressureBar: number): number {
  const pressureScale = Math.sqrt(Math.max(0.2, pressureBar) / 3.0);
  // Up to 34% restriction at 100% carbon fouling
  const clogFactor = 1 - (inj.carbonLevel / 100) * 0.34;
  const faultFactor = inj.coilFault ? 0.65 : 1;
  return inj.ratedFlowCc * pressureScale * clogFactor * faultFactor;
}

/**
 * Actual instantaneous volume rate delivered into graduated tube (mL/sec)
 * factoring in RPM (4-stroke fires once per 2 crank revolutions), pulse width, and injector dead time.
 */
export function computeDeliveryMlPerSec(
  inj: InjectorState,
  rpm: number,
  pulseWidthMs: number,
  pressureBar: number
): number {
  if (!inj.enabled || rpm <= 0 || pulseWidthMs <= 0) return 0;
  const injectionsPerSec = rpm / 120; // 4-stroke cycle
  const effectiveOpenMs = Math.max(0.15, pulseWidthMs - inj.deadTimeMs * 0.45);
  const dutyCycle = Math.min(0.95, (injectionsPerSec * effectiveOpenMs) / 1000);
  const staticFlowCcPerSec = computeEffectiveStaticFlow(inj, pressureBar) / 60;
  return staticFlowCcPerSec * dutyCycle;
}

/**
 * Evaluates spray cone angle dynamically from nominal angle and fouling level.
 */
export function computeSprayAngle(nominalDeg: number, carbonLevel: number): number {
  return Math.max(10, Math.round(nominalDeg * (1 - (carbonLevel / 100) * 0.48)));
}

/**
 * Computes flow imbalance % across enabled cylinders: ((max - min) / avg) * 100
 */
export function computeImbalancePct(flows: number[]): number {
  if (flows.length === 0) return 0;
  const min = Math.min(...flows);
  const max = Math.max(...flows);
  const avg = flows.reduce((a, b) => a + b, 0) / flows.length;
  if (avg <= 0.001) return 0;
  return ((max - min) / avg) * 100;
}

export function evaluateCylinderStatus(inj: InjectorState, avgFlowCc: number): CylinderStatus {
  if (inj.coilFault) return 'Fault';
  if (inj.leakSeverity >= 28 || inj.leakDrops >= 3) return 'Leaking';
  const flowRatio = avgFlowCc > 0 ? inj.liveFlowCc / avgFlowCc : 1;
  if (inj.carbonLevel >= 40 || flowRatio < 0.90) return 'Restricted';
  return 'Nominal';
}

export function buildInjectorsFromPreset(preset: BankPreset, countOverride?: 4 | 6): InjectorState[] {
  const count = countOverride ?? preset.cylinderCount;
  const list: InjectorState[] = [];
  for (let i = 0; i < count; i++) {
    const src = preset.injectors[i % preset.injectors.length];
    // Slightly vary repeated items if expanding a 4-cyl preset to 6-cyl
    const extraCarbon = i >= preset.injectors.length ? ((i * 11) % 24) : 0;
    const carbonLevel = Math.min(95, src.carbonLevel + extraCarbon);
    const deadTimeMs = 0.72 + (carbonLevel / 100) * 0.42;
    const temp: InjectorState = {
      id: i,
      label: `CYL ${i + 1}`,
      ratedFlowCc: preset.ratedFlowCc,
      nominalResistanceOhm: src.resistanceOhm,
      resistanceOhm: src.resistanceOhm,
      inductanceMh: src.inductanceMh,
      deadTimeMs: Number(deadTimeMs.toFixed(2)),
      nominalAngleDeg: src.nominalAngleDeg,
      sprayAngleDeg: computeSprayAngle(src.nominalAngleDeg, carbonLevel),
      carbonLevel,
      leakSeverity: src.leakSeverity,
      tubeVolumeMl: 0,
      leakDrops: 0,
      symmetry: Number(Math.max(0.28, src.symmetry - extraCarbon / 200).toFixed(2)),
      enabled: true,
      baselineFlowCc: 0,
      baselineCarbon: carbonLevel,
      baselineLeak: src.leakSeverity,
      pulseGlow: 0,
      liveFlowCc: 0,
      coilFault: Boolean(src.coilFault),
    };
    const baseFlow = computeEffectiveStaticFlow(temp, 3.0);
    temp.baselineFlowCc = Number(baseFlow.toFixed(1));
    temp.liveFlowCc = Number(baseFlow.toFixed(1));
    list.push(temp);
  }
  return list;
}

export const DEFAULT_BENCH_SETTINGS: BenchSettings = {
  mode: 'uniformity',
  rpm: 2400,
  pulseWidthMs: 4.5,
  pressureBar: 3.5,
  timerSec: 20,
  cylinderCount: 4,
};

export function getRecommendedAction(inj: InjectorState, avgFlowCc: number): string {
  const status = evaluateCylinderStatus(inj, avgFlowCc);
  if (status === 'Fault') return 'Coil winding degraded — replace injector assembly.';
  if (status === 'Leaking') return 'Pintle seat weeping — run ultrasonic bath & inspect O-rings.';
  if (status === 'Restricted') {
    if (inj.carbonLevel >= 60) return 'Heavy nozzle carbon — run 28 kHz bath + reverse backflush.';
    return 'Moderate deposit restriction — run 40 kHz ultrasonic cycle.';
  }
  return 'Within OEM ±3% flow tolerance. Ready for installation.';
}
