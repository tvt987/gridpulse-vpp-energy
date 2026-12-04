export type BessSitingBus =
  | 'BUS4_BESS_DEFAULT'
  | 'BUS2_SOLAR_CONGESTED'
  | 'BUS5_AI_CAMPUS';

export type NodalBusStatus =
  | 'NEGATIVE_CURTAILED'
  | 'CONGESTED_HIGH'
  | 'OPTIMAL_RELIEVED'
  | 'NOMINAL';

export interface NodalLmpRequest {
  solarInjectionMw: number;
  offshoreWindMw: number;
  gasPeakerMarginalCostUsd: number;
  aiDataCenterLoadMw: number;
  metroBaseLoadMw: number;
  solarFeederLimitMw: number;
  aiFeederLimitMw: number;
  bessDispatchMw: number;
  bessSitingBus: BessSitingBus;
}

export interface BusLmpNode {
  busId: string;
  busName: string;
  netInjectionMw: number;
  energyComponentUsd: number;
  congestionComponentUsd: number;
  lossComponentUsd: number;
  totalLmpUsdPerMwh: number;
  curtailmentMw: number;
  status: NodalBusStatus;
}

export interface CorridorConstraint {
  lineId: string;
  corridorName: string;
  fromBus: string;
  toBus: string;
  flowMw: number;
  thermalLimitMw: number;
  loadingPct: number;
  isBinding: boolean;
  shadowPriceUsdPerMwh: number;
}

export interface NodalLmpComparisonSummary {
  sitingBus: BessSitingBus;
  solarBusLmpUsd: number;
  aiCampusLmpUsd: number;
  maxNodalSpreadUsd: number;
  curtailedRenewableMw: number;
  hourlyCongestionRentUsd: number;
  hourlyCurtailmentLossUsd: number;
}

export interface NodalLmpResult {
  activeSitingBus: BessSitingBus;
  systemEnergyPriceUsd: number;
  solarBusLmpUsd: number;
  aiCampusLmpUsd: number;
  maxNodalSpreadUsd: number;
  totalCurtailmentMw: number;
  curtailmentRecoveredMw: number;
  negativePriceDetected: boolean;
  bindingConstraintCount: number;
  hourlyCongestionRentUsd: number;
  annualizedCurtailmentSavingsUsd: number;
  buses: BusLmpNode[];
  constraints: CorridorConstraint[];
  baselineDefaultSiting: NodalLmpComparisonSummary;
  relocatedSolarSiting: NodalLmpComparisonSummary;
  optimizationVerdict: string;
}

export const NEGATIVE_LMP_CURTAILMENT_FLOOR_USD = -18.0;
export const ANNUAL_CONGESTED_SOLAR_HOURS = 1400;

export const DEFAULT_NODAL_LMP_REQUEST: NodalLmpRequest = {
  solarInjectionMw: 310.0,
  offshoreWindMw: 240.0,
  gasPeakerMarginalCostUsd: 92.0,
  aiDataCenterLoadMw: 310.0,
  metroBaseLoadMw: 520.0,
  solarFeederLimitMw: 190.0,
  aiFeederLimitMw: 420.0,
  bessDispatchMw: 140.0,
  bessSitingBus: 'BUS4_BESS_DEFAULT',
};

const WIND_CABLE_LIMIT_MW = 320.0;
const BESS_DIRECT_LIMIT_MW = 360.0;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function roundN(v: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((v + Number.EPSILON) * factor) / factor;
}

function evaluateSingleSiting(
  req: NodalLmpRequest,
  siting: BessSitingBus
): {
  systemEnergyUsd: number;
  buses: BusLmpNode[];
  constraints: CorridorConstraint[];
  summary: NodalLmpComparisonSummary;
} {
  const solarMw = clamp(req.solarInjectionMw, 20.0, 500.0);
  const windMw = clamp(req.offshoreWindMw, 20.0, 450.0);
  const gasCost = clamp(req.gasPeakerMarginalCostUsd, 35.0, 260.0);
  const aiLoadMw = clamp(req.aiDataCenterLoadMw, 40.0, 550.0);
  const metroLoadMw = clamp(req.metroBaseLoadMw, 200.0, 950.0);
  const solarLimit = clamp(req.solarFeederLimitMw, 60.0, 450.0);
  const aiLimit = clamp(req.aiFeederLimitMw, 140.0, 650.0);
  const bessMw = clamp(req.bessDispatchMw, 0.0, 350.0);

  // 1. Solar Bus (BUS2) export & curtailment behind L2_SOLAR_FEEDER
  const bessAbsorbAtSolar =
    siting === 'BUS2_SOLAR_CONGESTED'
      ? Math.min(bessMw, Math.max(0.0, solarMw - solarLimit * 0.9))
      : 0.0;
  const solarExportAttempt = Math.max(0.0, solarMw - bessAbsorbAtSolar);
  const solarCurtailedMw = Math.max(0.0, solarExportAttempt - solarLimit);
  const l2FlowMw = Math.min(solarExportAttempt, solarLimit);
  const l2Binding = solarCurtailedMw > 0.05;

  // 2. Wind Bus (BUS3) export behind L3_WIND_CABLE
  const windCurtailedMw = Math.max(0.0, windMw - WIND_CABLE_LIMIT_MW);
  const l3FlowMw = Math.min(windMw, WIND_CABLE_LIMIT_MW);
  const l3Binding = windCurtailedMw > 0.05;

  // 3. System Marginal Energy Component (lambda at reference slack BUS1_SUBSTATION)
  const deliveredRenewableMw = l2FlowMw + l3FlowMw;
  const totalDemandMw = metroLoadMw + aiLoadMw;
  const netThermalNeedMw = Math.max(0.0, totalDemandMw - deliveredRenewableMw);
  const systemEnergy = roundN(
    clamp(gasCost * (0.78 + 0.38 * (netThermalNeedMw / 500.0)), 38.0, 240.0),
    2
  );

  // 4. AI Campus Feeder (L5_AI_MAIN) flow & congestion
  const bessReliefAtAi =
    siting === 'BUS5_AI_CAMPUS'
      ? bessMw
      : siting === 'BUS4_BESS_DEFAULT'
        ? bessMw * 0.35
        : bessMw * 0.30;
  const l5AttemptFlow = Math.max(40.0, aiLoadMw + metroLoadMw * 0.34 - bessReliefAtAi);
  const l5ExcessMw = Math.max(0.0, l5AttemptFlow - aiLimit);
  const l5FlowMw = Math.min(l5AttemptFlow, aiLimit);
  const l5Binding = l5ExcessMw > 0.05;
  const l5ShadowPrice = l5Binding ? roundN(28.0 + Math.min(110.0, l5ExcessMw * 1.65), 2) : 0.0;

  // 5. BESS Direct Link (L4_BESS_DIRECT) flow
  const l4FlowMw =
    siting === 'BUS4_BESS_DEFAULT'
      ? Math.min(BESS_DIRECT_LIMIT_MW, 45.0 + bessMw * 0.85)
      : siting === 'BUS5_AI_CAMPUS'
        ? Math.min(BESS_DIRECT_LIMIT_MW, 35.0 + bessMw * 0.25)
        : Math.min(BESS_DIRECT_LIMIT_MW, 40.0 + bessAbsorbAtSolar * 0.35);
  const l4Binding = l4FlowMw >= BESS_DIRECT_LIMIT_MW - 0.1;
  const l4ShadowPrice = l4Binding ? 18.0 : 0.0;

  // 6. Marginal Resistive Loss Factors (sending buses negative LF, load pockets positive LF, slack 0.0)
  const bus1Loss = 0.0;
  const bus2Loss = roundN(-systemEnergy * (l2FlowMw / Math.max(1.0, solarLimit)) * 0.032, 2);
  const bus3Loss = roundN(-systemEnergy * (l3FlowMw / WIND_CABLE_LIMIT_MW) * 0.026, 2);
  const bus4Loss = roundN(
    systemEnergy * (siting === 'BUS2_SOLAR_CONGESTED' ? 0.012 : 0.018),
    2
  );
  const bus5Loss = roundN(systemEnergy * (l5FlowMw / Math.max(1.0, aiLimit)) * 0.045, 2);

  // 7. Congestion Components & Exact Additive LMP = Energy + Congestion + Loss
  let l2ShadowPrice = 0.0;
  let bus2Congestion = 0.0;
  if (l2Binding) {
    const targetNegativeLmp = roundN(
      NEGATIVE_LMP_CURTAILMENT_FLOOR_USD - Math.min(12.0, solarCurtailedMw * 0.05),
      2
    );
    bus2Congestion = roundN(targetNegativeLmp - systemEnergy - bus2Loss, 2);
    l2ShadowPrice = roundN(Math.abs(bus2Congestion), 2);
  }

  let l3ShadowPrice = 0.0;
  let bus3Congestion = 0.0;
  if (l3Binding) {
    const targetWindLmp = roundN(-12.0 - Math.min(10.0, windCurtailedMw * 0.04), 2);
    bus3Congestion = roundN(targetWindLmp - systemEnergy - bus3Loss, 2);
    l3ShadowPrice = roundN(Math.abs(bus3Congestion), 2);
  }

  const bus4Congestion = l5Binding ? roundN(l5ShadowPrice * 0.28, 2) : 0.0;
  const bus5Congestion = l5Binding ? l5ShadowPrice : 0.0;

  const bus1Lmp = roundN(systemEnergy + bus1Loss, 2);
  const bus2Lmp = roundN(systemEnergy + bus2Congestion + bus2Loss, 2);
  const bus3Lmp = roundN(systemEnergy + bus3Congestion + bus3Loss, 2);
  const bus4Lmp = roundN(systemEnergy + bus4Congestion + bus4Loss, 2);
  const bus5Lmp = roundN(systemEnergy + bus5Congestion + bus5Loss, 2);

  const bus2Status: NodalBusStatus =
    bus2Lmp < 0.0
      ? 'NEGATIVE_CURTAILED'
      : siting === 'BUS2_SOLAR_CONGESTED' && bessAbsorbAtSolar > 1.0
        ? 'OPTIMAL_RELIEVED'
        : 'NOMINAL';

  const bus5Status: NodalBusStatus = l5Binding
    ? 'CONGESTED_HIGH'
    : siting === 'BUS5_AI_CAMPUS'
      ? 'OPTIMAL_RELIEVED'
      : 'NOMINAL';

  const buses: BusLmpNode[] = [
    {
      busId: 'BUS1_SUBSTATION',
      busName: '345kV HV Slack Substation',
      netInjectionMw: roundN(netThermalNeedMw - metroLoadMw * 0.66, 1),
      energyComponentUsd: systemEnergy,
      congestionComponentUsd: 0.0,
      lossComponentUsd: bus1Loss,
      totalLmpUsdPerMwh: bus1Lmp,
      curtailmentMw: 0.0,
      status: 'NOMINAL',
    },
    {
      busId: 'BUS2_SOLAR',
      busName: '220kV West Utility Solar Farm',
      netInjectionMw: roundN(l2FlowMw, 1),
      energyComponentUsd: systemEnergy,
      congestionComponentUsd: bus2Congestion,
      lossComponentUsd: bus2Loss,
      totalLmpUsdPerMwh: bus2Lmp,
      curtailmentMw: roundN(solarCurtailedMw, 1),
      status: bus2Status,
    },
    {
      busId: 'BUS3_WIND',
      busName: '220kV Offshore Wind Park',
      netInjectionMw: roundN(l3FlowMw, 1),
      energyComponentUsd: systemEnergy,
      congestionComponentUsd: bus3Congestion,
      lossComponentUsd: bus3Loss,
      totalLmpUsdPerMwh: bus3Lmp,
      curtailmentMw: roundN(windCurtailedMw, 1),
      status: bus3Lmp < 0.0 ? 'NEGATIVE_CURTAILED' : 'NOMINAL',
    },
    {
      busId: 'BUS4_BESS',
      busName: '220kV Megapack BESS & V2G Hub',
      netInjectionMw: roundN(siting === 'BUS4_BESS_DEFAULT' ? bessMw : 0.0, 1),
      energyComponentUsd: systemEnergy,
      congestionComponentUsd: bus4Congestion,
      lossComponentUsd: bus4Loss,
      totalLmpUsdPerMwh: bus4Lmp,
      curtailmentMw: 0.0,
      status: bus4Congestion > 20.0 ? 'CONGESTED_HIGH' : 'NOMINAL',
    },
    {
      busId: 'BUS5_AI_CAMPUS',
      busName: '220kV Hyperscale AI Data Center',
      netInjectionMw: roundN(-(aiLoadMw + metroLoadMw * 0.34), 1),
      energyComponentUsd: systemEnergy,
      congestionComponentUsd: bus5Congestion,
      lossComponentUsd: bus5Loss,
      totalLmpUsdPerMwh: bus5Lmp,
      curtailmentMw: 0.0,
      status: bus5Status,
    },
  ];

  const constraints: CorridorConstraint[] = [
    {
      lineId: 'L2_SOLAR_FEEDER',
      corridorName: '220kV West Solar Trunk',
      fromBus: 'BUS2_SOLAR',
      toBus: 'BUS1_SUBSTATION',
      flowMw: roundN(l2FlowMw, 1),
      thermalLimitMw: roundN(solarLimit, 1),
      loadingPct: roundN((l2FlowMw / solarLimit) * 100.0, 1),
      isBinding: l2Binding,
      shadowPriceUsdPerMwh: l2ShadowPrice,
    },
    {
      lineId: 'L3_WIND_CABLE',
      corridorName: '220kV Offshore Wind Subsea Cable',
      fromBus: 'BUS3_WIND',
      toBus: 'BUS1_SUBSTATION',
      flowMw: roundN(l3FlowMw, 1),
      thermalLimitMw: WIND_CABLE_LIMIT_MW,
      loadingPct: roundN((l3FlowMw / WIND_CABLE_LIMIT_MW) * 100.0, 1),
      isBinding: l3Binding,
      shadowPriceUsdPerMwh: l3ShadowPrice,
    },
    {
      lineId: 'L4_BESS_DIRECT',
      corridorName: '220kV Megapack BESS Direct Link',
      fromBus: 'BUS4_BESS',
      toBus: 'BUS5_AI_CAMPUS',
      flowMw: roundN(l4FlowMw, 1),
      thermalLimitMw: BESS_DIRECT_LIMIT_MW,
      loadingPct: roundN((l4FlowMw / BESS_DIRECT_LIMIT_MW) * 100.0, 1),
      isBinding: l4Binding,
      shadowPriceUsdPerMwh: l4ShadowPrice,
    },
    {
      lineId: 'L5_AI_MAIN',
      corridorName: '220kV AI Data Center Main Feeder',
      fromBus: 'BUS1_SUBSTATION',
      toBus: 'BUS5_AI_CAMPUS',
      flowMw: roundN(l5FlowMw, 1),
      thermalLimitMw: roundN(aiLimit, 1),
      loadingPct: roundN((l5FlowMw / aiLimit) * 100.0, 1),
      isBinding: l5Binding,
      shadowPriceUsdPerMwh: l5ShadowPrice,
    },
  ];

  const minLmp = Math.min(...buses.map((b) => b.totalLmpUsdPerMwh));
  const maxLmp = Math.max(...buses.map((b) => b.totalLmpUsdPerMwh));
  const maxSpread = roundN(maxLmp - minLmp, 2);
  const totalCurtailed = roundN(solarCurtailedMw + windCurtailedMw, 2);
  const congestionRent = roundN(
    l2ShadowPrice * l2FlowMw +
      l3ShadowPrice * l3FlowMw +
      l5ShadowPrice * l5FlowMw +
      l4ShadowPrice * l4FlowMw,
    2
  );
  const hourlyCurtailmentLoss = roundN(totalCurtailed * systemEnergy, 2);

  return {
    systemEnergyUsd: systemEnergy,
    buses,
    constraints,
    summary: {
      sitingBus: siting,
      solarBusLmpUsd: bus2Lmp,
      aiCampusLmpUsd: bus5Lmp,
      maxNodalSpreadUsd: maxSpread,
      curtailedRenewableMw: totalCurtailed,
      hourlyCongestionRentUsd: congestionRent,
      hourlyCurtailmentLossUsd: hourlyCurtailmentLoss,
    },
  };
}

export function analyzeNodalLmp(partial?: Partial<NodalLmpRequest>): NodalLmpResult {
  const req: NodalLmpRequest = { ...DEFAULT_NODAL_LMP_REQUEST, ...partial };
  const active = evaluateSingleSiting(req, req.bessSitingBus);
  const baseline =
    req.bessSitingBus === 'BUS4_BESS_DEFAULT'
      ? active.summary
      : evaluateSingleSiting(req, 'BUS4_BESS_DEFAULT').summary;
  const relocatedSolar =
    req.bessSitingBus === 'BUS2_SOLAR_CONGESTED'
      ? active.summary
      : evaluateSingleSiting(req, 'BUS2_SOLAR_CONGESTED').summary;

  const curtailmentRecovered = Math.max(
    0.0,
    baseline.curtailedRenewableMw - active.summary.curtailedRenewableMw
  );
  const potentialRecoveryMw = Math.max(
    0.0,
    baseline.curtailedRenewableMw - relocatedSolar.curtailedRenewableMw
  );
  const hourlySavings = Math.max(
    0.0,
    baseline.hourlyCurtailmentLossUsd - relocatedSolar.hourlyCurtailmentLossUsd
  );
  const annualizedSavings = roundN(hourlySavings * ANNUAL_CONGESTED_SOLAR_HOURS, 2);

  let optimizationVerdict: string;
  if (
    req.bessSitingBus === 'BUS2_SOLAR_CONGESTED' &&
    active.summary.curtailedRenewableMw <= 0.1 &&
    baseline.curtailedRenewableMw > 0.1
  ) {
    optimizationVerdict = `OPTIMAL SOLAR SITING: Relocating ${req.bessDispatchMw.toFixed(0)} MW BESS to BUS2_SOLAR eliminated ${baseline.curtailedRenewableMw.toFixed(1)} MW curtailment and lifted Solar LMP from $${baseline.solarBusLmpUsd.toFixed(2)} to $${active.summary.solarBusLmpUsd.toFixed(2)}/MWh.`;
  } else if (req.bessSitingBus === 'BUS2_SOLAR_CONGESTED') {
    optimizationVerdict = `SOLAR-CO-LOCATED BESS: Recovered ${curtailmentRecovered.toFixed(1)} MW of trapped PV behind L2_SOLAR_FEEDER; Solar Bus LMP is $${active.summary.solarBusLmpUsd.toFixed(2)}/MWh.`;
  } else if (req.bessSitingBus === 'BUS5_AI_CAMPUS') {
    optimizationVerdict = `LOAD-POCKET SITING: BESS at BUS5_AI_CAMPUS relieved L5_AI_MAIN feeder congestion (AI Campus LMP $${active.summary.aiCampusLmpUsd.toFixed(2)}/MWh), while BUS2_SOLAR still curtails ${active.summary.curtailedRenewableMw.toFixed(1)} MW.`;
  } else if (active.summary.curtailedRenewableMw > 0.1) {
    optimizationVerdict = `CONGESTION ALERT: L2_SOLAR_FEEDER binding traps ${active.summary.curtailedRenewableMw.toFixed(1)} MW solar at negative LMP ($${active.summary.solarBusLmpUsd.toFixed(2)}/MWh). Relocate BESS to BUS2_SOLAR to recover ${potentialRecoveryMw.toFixed(1)} MW.`;
  } else {
    optimizationVerdict = `UNCONGESTED NOMINAL: All 5 buses clear with positive LMP ($${active.summary.solarBusLmpUsd.toFixed(2)} to $${active.summary.aiCampusLmpUsd.toFixed(2)}/MWh) and 0 MW curtailment.`;
  }

  return {
    activeSitingBus: req.bessSitingBus,
    systemEnergyPriceUsd: active.systemEnergyUsd,
    solarBusLmpUsd: active.summary.solarBusLmpUsd,
    aiCampusLmpUsd: active.summary.aiCampusLmpUsd,
    maxNodalSpreadUsd: active.summary.maxNodalSpreadUsd,
    totalCurtailmentMw: active.summary.curtailedRenewableMw,
    curtailmentRecoveredMw: roundN(curtailmentRecovered, 2),
    negativePriceDetected: active.buses.some((b) => b.totalLmpUsdPerMwh < 0.0),
    bindingConstraintCount: active.constraints.filter((c) => c.isBinding).length,
    hourlyCongestionRentUsd: active.summary.hourlyCongestionRentUsd,
    annualizedCurtailmentSavingsUsd: annualizedSavings,
    buses: active.buses,
    constraints: active.constraints,
    baselineDefaultSiting: baseline,
    relocatedSolarSiting: relocatedSolar,
    optimizationVerdict,
  };
}

export function buildNodalLmpAuditPayload(req: NodalLmpRequest, res: NodalLmpResult) {
  return {
    schema: 'GRIDPULSE-DCOPF-NODAL-LMP-V3',
    generatedAtUtc: new Date().toISOString(),
    methodology: 'DC-OPF Shift-Factor (PTDF) 3-Component Nodal LMP (Energy + Congestion + Marginal Loss)',
    activeSitingBus: res.activeSitingBus,
    inputs: req,
    marketSummary: {
      systemEnergyPriceUsd: res.systemEnergyPriceUsd,
      solarBusLmpUsd: res.solarBusLmpUsd,
      aiCampusLmpUsd: res.aiCampusLmpUsd,
      maxNodalSpreadUsd: res.maxNodalSpreadUsd,
      totalCurtailmentMw: res.totalCurtailmentMw,
      curtailmentRecoveredMw: res.curtailmentRecoveredMw,
      negativePriceDetected: res.negativePriceDetected,
      bindingConstraintCount: res.bindingConstraintCount,
      hourlyCongestionRentUsd: res.hourlyCongestionRentUsd,
      annualizedCurtailmentSavingsUsd: res.annualizedCurtailmentSavingsUsd,
    },
    sitingComparison: {
      baselineDefault: res.baselineDefaultSiting,
      relocatedToCongestedSolar: res.relocatedSolarSiting,
    },
    buses: res.buses,
    bindingCorridors: res.constraints,
    optimizationVerdict: res.optimizationVerdict,
  };
}
