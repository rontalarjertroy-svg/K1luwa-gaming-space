import {
  computeDeliveryMlPerSec,
  computeEffectiveStaticFlow,
  computeSprayAngle,
} from './presets';
import { BenchSettings, InjectorState, TestMode, UltrasonicSettings } from './types';

export interface SimulationStepResult {
  injectors: InjectorState[];
  ultrasonic: UltrasonicSettings;
  triggeredTick: boolean;
  reachedMaxVolume: boolean;
}

/**
 * Advances the physical fuel-injector bench state by dt seconds.
 * Handles:
 * - Graduated tube filling (visual acceleration factor so a 10–20s test fills meaningfully)
 * - Carbon removal during backflush, pulse flush, and ultrasonic cavitation
 * - Solvent darkening / saturation
 * - Pintle leak drop accumulation under static rail pressure
 * - Heater thermal ramp toward target bath temperature
 */
export function stepSimulation(
  prevInjectors: InjectorState[],
  bench: BenchSettings,
  activeMode: TestMode | 'ultrasonic',
  running: boolean,
  ultrasonic: UltrasonicSettings,
  dt: number,
  pulsePhaseRef: { current: number }
): SimulationStepResult {
  let triggeredTick = false;
  let reachedMaxVolume = false;
  let nextUltra = ultrasonic;

  // Thermal ramp when ultrasonic bath runs (cools slowly when off)
  if (activeMode === 'ultrasonic' && running) {
    const heatDelta = (ultrasonic.targetTempC - ultrasonic.currentTempC) * Math.min(1, dt * 0.25);
    nextUltra = {
      ...ultrasonic,
      currentTempC: Number(Math.max(20, Math.min(70, ultrasonic.currentTempC + heatDelta + dt * 0.35)).toFixed(1)),
    };
  } else if (ultrasonic.currentTempC > 22) {
    nextUltra = {
      ...ultrasonic,
      currentTempC: Number(Math.max(22, ultrasonic.currentTempC - dt * 0.12).toFixed(1)),
    };
  }

  // Advance solenoid trigger phase when pulsing
  const isPulsing =
    running &&
    (activeMode === 'uniformity' ||
      activeMode === 'spray' ||
      activeMode === 'backflush' ||
      (activeMode === 'ultrasonic' && ultrasonic.pulseSolenoids));

  const effectiveRpm = activeMode === 'ultrasonic' ? 900 : bench.rpm;
  const firesPerSec = Math.max(0.5, effectiveRpm / 120);
  // Visually readable firing cadence on canvas while reflecting RPM differences
  const visualFiresPerSec = Math.min(18, firesPerSec * 0.48 + 1.2);

  if (isPulsing) {
    pulsePhaseRef.current += dt * visualFiresPerSec;
    if (pulsePhaseRef.current >= 1) {
      pulsePhaseRef.current -= Math.floor(pulsePhaseRef.current);
      triggeredTick = true;
    }
  }

  // Time multiplier so graduated cylinders reach ~90-130 mL during a typical 15-20 s test
  const FILL_TIME_SCALE = 11.5;

  let removedCarbonThisFrame = 0;

  const nextInjectors = prevInjectors.map((inj) => {
    const pressure = running ? bench.pressureBar : 3.0;
    let carbonLevel = inj.carbonLevel;
    let leakSeverity = inj.leakSeverity;
    let tubeVolumeMl = inj.tubeVolumeMl;
    let leakDrops = inj.leakDrops;
    let pulseGlow = Math.max(0, inj.pulseGlow - dt * 7.5);

    if (triggeredTick && inj.enabled) {
      pulseGlow = 1;
    }

    if (running && inj.enabled) {
      if (activeMode === 'uniformity') {
        const rateMlPerSec = computeDeliveryMlPerSec(inj, bench.rpm, bench.pulseWidthMs, bench.pressureBar);
        tubeVolumeMl = Math.min(150, tubeVolumeMl + rateMlPerSec * dt * FILL_TIME_SCALE);
        if (tubeVolumeMl >= 149.8) reachedMaxVolume = true;
        // Mild solvent flushing removes light varnish
        const cleanDelta = dt * 0.55 * (bench.pressureBar / 3.5);
        removedCarbonThisFrame += Math.min(carbonLevel, cleanDelta);
        carbonLevel = Math.max(2, carbonLevel - cleanDelta);
      } else if (activeMode === 'spray') {
        const rateMlPerSec = computeDeliveryMlPerSec(inj, bench.rpm, bench.pulseWidthMs, bench.pressureBar);
        tubeVolumeMl = Math.min(150, tubeVolumeMl + rateMlPerSec * dt * FILL_TIME_SCALE * 0.5);
      } else if (activeMode === 'backflush') {
        // Reverse backflush is very effective at dislodging trapped basket & tip debris
        const flushRate = dt * 5.2 * (bench.pressureBar / 4.0);
        const before = carbonLevel;
        carbonLevel = Math.max(2, carbonLevel - flushRate);
        removedCarbonThisFrame += before - carbonLevel;
        // Also helps flush grit off pintle seat to reduce leak severity
        leakSeverity = Math.max(0, leakSeverity - dt * 2.2);
        // Backflush drains tube slowly upward
        tubeVolumeMl = Math.max(0, tubeVolumeMl - dt * 3.8);
      } else if (activeMode === 'leak') {
        // Static pressure leak detection — no solenoid pulses
        if (inj.leakSeverity > 5) {
          const dropRate = (inj.leakSeverity / 100) * (bench.pressureBar / 3.2) * 1.4;
          leakDrops += dropRate * dt;
          tubeVolumeMl = Math.min(150, tubeVolumeMl + dropRate * 0.35 * dt);
        }
      } else if (activeMode === 'ultrasonic') {
        // Cavitation cleaning effectiveness scales with temp, frequency, solvent freshness, & solenoid pulsing
        const tempFactor = 0.6 + (nextUltra.currentTempC / 65) * 0.9;
        const freqFactor =
          nextUltra.frequencyKhz === 28 ? 1.32 : nextUltra.frequencyKhz === 68 ? 0.78 : 1.05;
        const pulseFactor = nextUltra.pulseSolenoids ? 1.38 : 0.88;
        const saturationFactor = Math.max(0.35, 1 - nextUltra.solventSaturationPct / 155);
        const cleanDelta = dt * 4.4 * tempFactor * freqFactor * pulseFactor * saturationFactor;
        const before = carbonLevel;
        carbonLevel = Math.max(1.5, carbonLevel - cleanDelta);
        removedCarbonThisFrame += before - carbonLevel;
        // Ultrasonic cavitation also cleans carbon off pintle seat
        leakSeverity = Math.max(0, leakSeverity - dt * 1.8 * tempFactor * pulseFactor);
      }
    }

    const updatedSymmetry = Number(
      Math.max(0.28, Math.min(0.99, 1 - (carbonLevel / 100) * 0.66 - (inj.coilFault ? 0.14 : 0))).toFixed(2)
    );
    const updatedDeadTime = Number((0.7 + (carbonLevel / 100) * 0.42).toFixed(2));
    const sprayAngleDeg = computeSprayAngle(inj.nominalAngleDeg, carbonLevel);

    const updated: InjectorState = {
      ...inj,
      carbonLevel: Number(carbonLevel.toFixed(1)),
      leakSeverity: Number(leakSeverity.toFixed(1)),
      tubeVolumeMl: Number(tubeVolumeMl.toFixed(1)),
      leakDrops: Number(leakDrops.toFixed(2)),
      symmetry: updatedSymmetry,
      deadTimeMs: updatedDeadTime,
      sprayAngleDeg,
      pulseGlow,
      liveFlowCc: 0,
    };

    updated.liveFlowCc = Number(computeEffectiveStaticFlow(updated, pressure).toFixed(1));
    return updated;
  });

  if (removedCarbonThisFrame > 0 && activeMode === 'ultrasonic') {
    nextUltra = {
      ...nextUltra,
      solventSaturationPct: Number(
        Math.min(100, nextUltra.solventSaturationPct + removedCarbonThisFrame * 0.28).toFixed(1)
      ),
    };
  }

  return {
    injectors: nextInjectors,
    ultrasonic: nextUltra,
    triggeredTick,
    reachedMaxVolume,
  };
}
