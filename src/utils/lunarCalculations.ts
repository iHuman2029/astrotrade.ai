// Lunar phase calculation utilities
// Based on astronomical algorithms for accurate lunar phase determination

export interface LunarPhaseData {
  phase: number; // 0-1, where 0 = New Moon, 0.5 = Full Moon, 1 = New Moon
  illumination: number; // 0-100%
  phaseName: string;
  phaseAngle: number; // 0-360 degrees
  daysSinceNewMoon: number;
  nextNewMoon: Date;
  nextFullMoon: Date;
}

export function calculateLunarPhase(date: Date = new Date()): LunarPhaseData {
  // Julian Day Number calculation
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  
  let jd = 367 * year - Math.floor(7 * (year + Math.floor((month + 9) / 12)) / 4) + 
           Math.floor(275 * month / 9) + day + 1721013.5;
  
  // Time of day adjustment
  const hour = date.getHours();
  const minute = date.getMinutes();
  const second = date.getSeconds();
  jd += (hour - 12) / 24 + minute / 1440 + second / 86400;
  
  // Lunar phase calculation
  // Known new moon: 2000-01-06 18:14 UTC
  const knownNewMoon = 2451550.1;
  const lunarMonth = 29.53058867; // Synodic month in days
  
  const daysSinceKnown = jd - knownNewMoon;
  const phase = (daysSinceKnown % lunarMonth) / lunarMonth;
  
  // Calculate illumination (approximate)
  const illumination = Math.abs(Math.sin(phase * 2 * Math.PI)) * 100;
  
  // Calculate phase angle
  const phaseAngle = phase * 360;
  
  // Determine phase name
  let phaseName = "";
  if (phase < 0.0625) phaseName = "New Moon";
  else if (phase < 0.1875) phaseName = "Waxing Crescent";
  else if (phase < 0.3125) phaseName = "First Quarter";
  else if (phase < 0.4375) phaseName = "Waxing Gibbous";
  else if (phase < 0.5625) phaseName = "Full Moon";
  else if (phase < 0.6875) phaseName = "Waning Gibbous";
  else if (phase < 0.8125) phaseName = "Last Quarter";
  else if (phase < 0.9375) phaseName = "Waning Crescent";
  else phaseName = "New Moon";
  
  // Calculate days since new moon
  const daysSinceNewMoon = (phase * lunarMonth);
  
  // Calculate next new moon and full moon
  const nextNewMoon = new Date(date.getTime() + (lunarMonth - daysSinceNewMoon) * 24 * 60 * 60 * 1000);
  const nextFullMoon = new Date(date.getTime() + (lunarMonth / 2 - daysSinceNewMoon) * 24 * 60 * 60 * 1000);
  
  return {
    phase,
    illumination,
    phaseName,
    phaseAngle,
    daysSinceNewMoon,
    nextNewMoon,
    nextFullMoon
  };
}

export function getLunarPhaseEmoji(phase: number): string {
  if (phase < 0.0625) return "🌑"; // New Moon
  if (phase < 0.1875) return "🌒"; // Waxing Crescent
  if (phase < 0.3125) return "🌓"; // First Quarter
  if (phase < 0.4375) return "🌔"; // Waxing Gibbous
  if (phase < 0.5625) return "🌕"; // Full Moon
  if (phase < 0.6875) return "🌖"; // Waning Gibbous
  if (phase < 0.8125) return "🌗"; // Last Quarter
  if (phase < 0.9375) return "🌘"; // Waning Crescent
  return "🌑"; // New Moon
}

export function getFinancialImpact(phase: number): string {
  if (phase < 0.0625) return "New beginnings, fresh starts, good for initiating new investments or trading strategies";
  if (phase < 0.1875) return "Building momentum, accumulating positions, gradual growth phase";
  if (phase < 0.3125) return "Decision point, overcoming obstacles, breakthrough moments in markets";
  if (phase < 0.4375) return "Refinement, preparation, fine-tuning strategies before culmination";
  if (phase < 0.5625) return "Peak energy, culmination, maximum volatility, good for taking profits";
  if (phase < 0.6875) return "Harvesting results, distributing gains, reducing exposure";
  if (phase < 0.8125) return "Release, letting go, closing positions, preparing for new cycle";
  if (phase < 0.9375) return "Rest, reflection, planning, minimal trading activity";
  return "New beginnings, fresh starts, good for initiating new investments or trading strategies";
}

export function getLunarAspects(date: Date = new Date()): Array<{
  planet: string;
  aspect: string;
  orb: number;
  significance: string;
  financialImplication: string;
  strength: "strong" | "moderate" | "weak";
}> {
  const lunarPhase = calculateLunarPhase(date);
  
  const aspects = [
    {
      planet: "Sun",
      aspect: "Conjunction",
      orb: Math.abs(lunarPhase.phaseAngle),
      significance: "New Moon - New beginnings and fresh starts",
      financialImplication: "Excellent time to initiate new positions, start new trading strategies, or enter new markets",
      strength: lunarPhase.phase < 0.0625 ? "strong" : "weak" as "strong" | "moderate" | "weak"
    },
    {
      planet: "Sun",
      aspect: "Opposition",
      orb: Math.abs(lunarPhase.phaseAngle - 180),
      significance: "Full Moon - Peak energy and culmination",
      financialImplication: "Maximum volatility expected, good time to take profits, markets at extremes",
      strength: lunarPhase.phase > 0.4375 && lunarPhase.phase < 0.5625 ? "strong" : "weak" as "strong" | "moderate" | "weak"
    },
    {
      planet: "Sun",
      aspect: "Square",
      orb: Math.min(Math.abs(lunarPhase.phaseAngle - 90), Math.abs(lunarPhase.phaseAngle - 270)),
      significance: "Quarter Moons - Crisis and decision points",
      financialImplication: "High tension in markets, forced decisions, potential breakouts or breakdowns",
      strength: (lunarPhase.phase > 0.1875 && lunarPhase.phase < 0.3125) || 
               (lunarPhase.phase > 0.6875 && lunarPhase.phase < 0.8125) ? "moderate" : "weak" as "strong" | "moderate" | "weak"
    }
  ];
  
  // Filter out aspects with large orbs (weak aspects)
  return aspects.filter(aspect => aspect.orb < 10);
}
