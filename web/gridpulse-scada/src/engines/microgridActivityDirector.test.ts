import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MICROGRID_ACTIVITY_PHASES,
  createInitialMicrogridActivityState,
  evaluateMicrogridChoreography,
  getMicrogridPhaseSpec,
  getNextMicrogridPhaseId,
  selectMicrogridActivityPhase,
  stepMicrogridActivityState,
  toggleMicrogridAutoCycle,
} from './microgridActivityDirector';

describe('Microgrid Living World Activity Director', () => {
  it('defines 4 bilingual VPP choreography phases with zero Unicode emojis', () => {
    expect(MICROGRID_ACTIVITY_PHASES).toHaveLength(4);
    const ids = MICROGRID_ACTIVITY_PHASES.map((p) => p.id);
    expect(ids).toEqual([
      'SOLAR_SURPLUS',
      'V2G_PEAK_SHAVE',
      'LINE_DRONE_SCAN',
      'FREQ_LOCK_50HZ',
    ]);

    const emojiPattern = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    for (const phase of MICROGRID_ACTIVITY_PHASES) {
      expect(phase.labelEn.length).toBeGreaterThan(4);
      expect(phase.labelVi.length).toBeGreaterThan(4);
      expect(phase.durationSec).toBeGreaterThan(0);
      expect(emojiPattern.test(phase.labelEn)).toBe(false);
      expect(emojiPattern.test(phase.labelVi)).toBe(false);
      expect(emojiPattern.test(phase.captionEn)).toBe(false);
      expect(emojiPattern.test(phase.captionVi)).toBe(false);
    }
  });

  it('cycles deterministically across all 4 phases with clamped dt and tracks full loops', () => {
    let state = createInitialMicrogridActivityState('SOLAR_SURPLUS', true);
    expect(state.activePhaseId).toBe('SOLAR_SURPLUS');
    expect(state.autoCycleEnabled).toBe(true);
    expect(state.totalCycleCount).toBe(0);

    // Clamps oversized dt spikes to 0.05s per frame
    const spiked = stepMicrogridActivityState(state, 5.0);
    expect(spiked.phaseElapsedSec).toBeCloseTo(0.05, 6);

    // Non-positive or NaN dt leaves state unchanged
    expect(stepMicrogridActivityState(state, 0)).toBe(state);
    expect(stepMicrogridActivityState(state, -0.2)).toBe(state);
    expect(stepMicrogridActivityState(state, Number.NaN)).toBe(state);

    // Step across 4 full phases (4 * 9.0s = 36s -> 720 steps of 0.05s)
    const visited = new Set<string>([state.activePhaseId]);
    for (let i = 0; i < 725; i++) {
      state = stepMicrogridActivityState(state, 0.05);
      visited.add(state.activePhaseId);
    }

    expect(visited.size).toBe(4);
    expect(state.activePhaseId).toBe('SOLAR_SURPLUS');
    expect(state.totalCycleCount).toBe(1);
  });

  it('locks onto manually selected phase, disables auto-cycle, and toggles auto-cycle cleanly', () => {
    const initial = createInitialMicrogridActivityState('SOLAR_SURPLUS', true);
    const v2gState = selectMicrogridActivityPhase(initial, 'V2G_PEAK_SHAVE');

    expect(v2gState.activePhaseId).toBe('V2G_PEAK_SHAVE');
    expect(v2gState.autoCycleEnabled).toBe(false);
    expect(v2gState.phaseElapsedSec).toBe(0);

    // Stepping past duration stays on V2G_PEAK_SHAVE while autoCycleEnabled is false
    let held = v2gState;
    for (let i = 0; i < 240; i++) {
      held = stepMicrogridActivityState(held, 0.05);
    }
    expect(held.activePhaseId).toBe('V2G_PEAK_SHAVE');

    // Re-enabling auto-cycle resumes transitions
    const resumed = toggleMicrogridAutoCycle(held);
    expect(resumed.autoCycleEnabled).toBe(true);
    const advanced = stepMicrogridActivityState(resumed, 0.05);
    expect(advanced.activePhaseId).toBe('LINE_DRONE_SCAN');
  });

  it('produces distinct domain-accurate choreography targets for all 4 phases', () => {
    const solar = evaluateMicrogridChoreography(
      createInitialMicrogridActivityState('SOLAR_SURPLUS', false),
    );
    const v2g = evaluateMicrogridChoreography(
      createInitialMicrogridActivityState('V2G_PEAK_SHAVE', false),
    );
    const drone = evaluateMicrogridChoreography(
      createInitialMicrogridActivityState('LINE_DRONE_SCAN', false),
    );
    const lock = evaluateMicrogridChoreography(
      createInitialMicrogridActivityState('FREQ_LOCK_50HZ', false),
    );

    // Phase 1: Solar Surplus dominates solar flow, EVs cruising (v2gDockTarget = 0)
    expect(solar.solarFlowIntensity).toBeGreaterThan(v2g.solarFlowIntensity);
    expect(solar.v2gDockTarget).toBe(0);
    expect(solar.dispatcherGesture).toBe('MONITOR_SOLAR');

    // Phase 2: V2G Peak Shave docks EVs and fires bidirectional emerald arcs
    expect(v2g.v2gDockTarget).toBe(1);
    expect(v2g.v2gArcIntensity).toBeGreaterThan(0.85);
    expect(v2g.dispatcherGesture).toBe('SIGNAL_V2G');

    // Phase 3: Line Drone Scan activates laser sweep, lowers drone altitude, boosts wind turbines
    expect(drone.droneScanTarget).toBe(1);
    expect(drone.droneAltitudeMeters).toBeLessThan(solar.droneAltitudeMeters);
    expect(drone.windTurbineBoost).toBeGreaterThan(1.7);
    expect(drone.dispatcherGesture).toBe('TRACK_DRONE');

    // Phase 4: 50.00 Hz Lock crowns substation & console at exact 50.00 Hz
    expect(lock.freqLockCrownIntensity).toBeGreaterThan(0.9);
    expect(lock.consoleFreqHz).toBeCloseTo(50.0, 5);
    expect(lock.dispatcherGesture).toBe('SIGNOFF_50HZ');

    // Helper functions wrap correctly
    expect(getMicrogridPhaseSpec('FREQ_LOCK_50HZ').index).toBe(3);
    expect(getNextMicrogridPhaseId('FREQ_LOCK_50HZ')).toBe('SOLAR_SURPLUS');
  });

  it('enforces zero PointLights and zero Unicode emojis in livingMicrogridActors.ts', () => {
    const actorsSrc = readFileSync(
      resolve(process.cwd(), 'src/graphics/livingMicrogridActors.ts'),
      'utf-8',
    );
    expect(actorsSrc).not.toMatch(/new\s+(?:THREE\.)?PointLight/);
    expect(actorsSrc).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(actorsSrc).toContain('registry.track');
  });
});
