"use client";

import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Ecliptic, EclipticGeoMoon, GeoVector, SunPosition } from "astronomy-engine";
import meanings from "@/utils/financial_astrology_aspect_meaning.json";

type Body =
  | "Sun"
  | "Moon"
  | "Mercury"
  | "Venus"
  | "Mars"
  | "Jupiter"
  | "Saturn"
  | "Uranus"
  | "Neptune"
  | "Pluto";

const BODIES: Body[] = [
  "Sun",
  "Moon",
  "Mercury",
  "Venus",
  "Mars",
  "Jupiter",
  "Saturn",
  "Uranus",
  "Neptune",
  "Pluto",
];

function getPlanetLongitudes(date: Date) {
  const longs = new Map<Body, number>();
  for (const body of BODIES) {
    let lon: number;
    if (body === "Sun") {
      lon = SunPosition(date).elon;
    } else if (body === "Moon") {
      lon = EclipticGeoMoon(date).lon;
    } else {
      const vec = GeoVector(body as import("astronomy-engine").Body, date, true);
      lon = Ecliptic(vec).elon;
    }
    longs.set(body, (lon + 360) % 360);
  }
  return longs;
}

type AspectId = "CONJ" | "OPP" | "TRI" | "SQR" | "SXT";
const ASPECTS: { id: AspectId; name: string; angle: number; orb: number; color: string; energy: number }[] = [
  { id: "CONJ", name: "Conjunction", angle: 0, orb: 8, color: "#6b7280", energy: 6 },
  { id: "OPP", name: "Opposition", angle: 180, orb: 8, color: "#ef4444", energy: 5 },
  { id: "SQR", name: "Square", angle: 90, orb: 6, color: "#ef4444", energy: 4 },
  { id: "TRI", name: "Trine", angle: 120, orb: 7, color: "#10b981", energy: 3 },
  { id: "SXT", name: "Sextile", angle: 60, orb: 5, color: "#22c55e", energy: 2 },
];

const PLANET_GLYPH: Record<Body, string> = {
  Sun: "☉",
  Moon: "☽",
  Mercury: "☿",
  Venus: "♀",
  Mars: "♂",
  Jupiter: "♃",
  Saturn: "♄",
  Uranus: "♅",
  Neptune: "♆",
  Pluto: "♇",
};
const aspectGlyph = (id: AspectId): string => {
  switch (id) {
    case "CONJ":
      return "☌";
    case "OPP":
      return "☍";
    case "TRI":
      return "△";
    case "SQR":
      return "□";
    case "SXT":
      return "⚹";
    default:
      return "";
  }
};

const angularSep = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

type FoundAspect = { a: Body; b: Body; id: AspectId; exact: number; delta: number };

function findAspects(date: Date): FoundAspect[] {
  const longs = getPlanetLongitudes(date);
  const entries = Array.from(longs.entries());
  const results: FoundAspect[] = [];
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const [ba, la] = entries[i];
      const [bb, lb] = entries[j];
      const sep = angularSep(la, lb);
      for (const asp of ASPECTS) {
        const delta = Math.abs(sep - asp.angle);
        if (delta <= asp.orb) results.push({ a: ba, b: bb, id: asp.id, exact: sep, delta });
      }
    }
  }
  results.sort((x, y) => {
    const energyDiff = ASPECTS.find(a => a.id === y.id)!.energy - ASPECTS.find(a => a.id === x.id)!.energy;
    if (energyDiff !== 0) return energyDiff;
    return x.delta - y.delta;
  });
  return results;
}

type Meaning = {
  [key: string]: {
    "what to expect": string;
    Long?: number;
    Short?: number;
    Hold?: number;
    suggestion?: string[];
    Probability?: number;
    Rank?: number;
  };
};

const MEANINGS = meanings as unknown as Meaning;

function findMeaning(a: Body, aspectId: AspectId, b: Body) {
  const name = ASPECTS.find(x => x.id === aspectId)!.name;
  const k1 = `${a} ${name} ${b}`;
  const k2 = `${b} ${name} ${a}`;
  return MEANINGS[k1] ?? MEANINGS[k2] ?? null;
}

export default function AspectInsights() {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const todayAspects = useMemo(() => findAspects(now), [now.toISOString().slice(0, 10)]);
  const tomorrowAspects = useMemo(() => findAspects(tomorrow), [tomorrow.toISOString().slice(0, 10)]);

  // Summary builder reusable for any day
  function computeSummary(aspects: FoundAspect[]) {
    type Bucket = { weight: number; label: string };
    const weightByAspect: Record<AspectId, Bucket> = {
      CONJ: { weight: 1.0, label: "Conjunction" },
      OPP: { weight: 0.9, label: "Opposition" },
      SQR: { weight: 0.8, label: "Square" },
      TRI: { weight: 0.5, label: "Trine" },
      SXT: { weight: 0.3, label: "Sextile" },
    };

    let tension = 0;
    let support = 0;
    const counts: Record<AspectId, number> = { CONJ: 0, OPP: 0, SQR: 0, TRI: 0, SXT: 0 };
    let strongest: FoundAspect | null = null;
    let strongestScore = -1;

    // rank aspects by influence score for expectation aggregation
    const ranked: Array<{ item: FoundAspect; score: number }> = [];

    for (const a of aspects) {
      counts[a.id]++;
      const closeness = 1 - Math.min(1, a.delta / (ASPECTS.find(x => x.id === a.id)!.orb));
      const w = weightByAspect[a.id].weight * closeness;
      if (a.id === "TRI" || a.id === "SXT") support += w; else tension += w;
      if (w > strongestScore) { strongest = a; strongestScore = w; }
      ranked.push({ item: a, score: w });
    }

    ranked.sort((x, y) => y.score - x.score);

    const total = tension + support;
    const riskScore = Math.min(100, Math.round((tension / Math.max(1e-6, total)) * 100));
    const bias = support >= tension ? "supportive" : "volatile";

    const mostInfluentialText = (() => {
      if (!strongest) return "None";
      const def = ASPECTS.find(x => x.id === strongest!.id)!;
      return `${strongest!.a} ${def.name} ${strongest!.b}`;
    })();

    // Aggregate top suggestions
    const suggestionSet = new Set<string>();
    const expectations: string[] = [];
    for (const r of ranked) {
      const a = r.item;
      const m = findMeaning(a.a, a.id, a.b);
      if (m?.suggestion) {
        for (const s of m.suggestion) {
          if (s.trim()) suggestionSet.add(s.trim());
          if (suggestionSet.size >= 6) break;
        }
      }
      if (m?.["what to expect"]) {
        const t = m["what to expect"].trim();
        if (t && !expectations.includes(t)) expectations.push(t);
      }
      if (expectations.length >= 5 && suggestionSet.size >= 6) break;
    }

    // Guidance
    const protections: string[] = [];
    if (riskScore >= 70) protections.push("Trade smaller size, widen stops moderately, and avoid over-leverage");
    if (riskScore >= 40 && riskScore < 70) protections.push("Wait for momentum confirmation and avoid chasing breakouts");
    if (riskScore < 40) protections.push("Stick to your plan; avoid complacency and still respect risk limits");
    protections.push("Use time-based stops around key releases; step aside during extreme spikes");

    const opportunities: string[] = [];
    if (bias === "supportive") {
      opportunities.push("Focus on continuation setups and pullbacks to structure");
      opportunities.push("Scale into winners; trail stops to capture trend days");
    } else {
      opportunities.push("Favor mean-reversion fades at clear extremes; take profits faster");
      opportunities.push("Trade the second move after fakeouts; keep risk per trade low");
    }
    opportunities.push("Journal high-quality setups to repeat later this week");

    return {
      riskScore,
      bias,
      counts,
      mostInfluentialText,
      protections: Array.from(new Set(protections)).slice(0, 4),
      opportunities: Array.from(new Set(opportunities)).slice(0, 4),
      crowdSuggestions: Array.from(suggestionSet),
      expectations: expectations.slice(0, 5),
    };
  }

  const todaySummary = useMemo(() => computeSummary(todayAspects), [
    todayAspects.map(a => `${a.a}-${a.id}-${a.b}-${a.delta.toFixed(2)}`).join("|")
  ]);

  const tomorrowSummary = useMemo(() => computeSummary(tomorrowAspects), [
    tomorrowAspects.map(a => `${a.a}-${a.id}-${a.b}-${a.delta.toFixed(2)}`).join("|")
  ]);

  const Section = ({ title, aspects }: { title: string; aspects: FoundAspect[] }) => (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[420px] pr-2">
          <div className="space-y-3">
            {aspects.length === 0 && (
              <div className="text-sm text-muted-foreground">No major aspects within orbs.</div>
            )}
            {aspects.map((fa, idx) => {
              const aspDef = ASPECTS.find(a => a.id === fa.id)!;
              const meaning = findMeaning(fa.a, fa.id, fa.b);
              return (
                <div key={idx} className="rounded-md border p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: aspDef.color }} />
                      <span className="text-sm font-medium">
                        {PLANET_GLYPH[fa.a]} {fa.a} {aspectGlyph(fa.id)} {PLANET_GLYPH[fa.b]} {fa.b}
                      </span>
                      <span className="text-xs text-muted-foreground">{aspDef.name}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">{fa.exact.toFixed(1)}° (Δ{fa.delta.toFixed(1)}°)</span>
                  </div>
                  {meaning && (
                    <div className="mt-2 space-y-2">
                      <div className="text-sm">{meaning["what to expect"]}</div>
                      <Separator />
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        {typeof meaning.Probability === "number" && <span>Probability: {meaning.Probability}/10</span>}
                        {typeof meaning.Rank === "number" && <span>Rank: {meaning.Rank}</span>}
                        {meaning.suggestion && meaning.suggestion.length > 0 && (
                          <span>Suggestion: {meaning.suggestion.join(" / ")}</span>
                        )}
                      </div>
                    </div>
                  )}
                  {!meaning && (
                    <div className="mt-2 text-xs text-muted-foreground">No insight available for this pairing.</div>
                  )}
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );

  return (
    <div className="w-full space-y-4">
      <div className="text-xs text-muted-foreground">UTC: {now.toUTCString()}</div>
      {/* AI Summary side-by-side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>AI Summary for Today</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div>
                <span className="font-medium">Market mood</span>: {todaySummary.bias === "supportive" ? "constructive, smoother flows" : "volatile, headline-sensitive"}.
                <span className="ml-2">Risk level: <span className={todaySummary.riskScore >= 70 ? "text-red-500" : todaySummary.riskScore >= 40 ? "text-yellow-600" : "text-green-600"}>{todaySummary.riskScore}/100</span></span>
              </div>
              <div>
                <span className="font-medium">Most influential aspect</span>: {todaySummary.mostInfluentialText}
              </div>
              <div className="text-muted-foreground">Conj: {todaySummary.counts.CONJ} · Opp: {todaySummary.counts.OPP} · Sqr: {todaySummary.counts.SQR} · Tri: {todaySummary.counts.TRI} · Sxt: {todaySummary.counts.SXT}</div>
              <div className="mt-2">
                <div className="font-medium">Protect yourself today</div>
                <ul className="list-disc pl-5 space-y-1">
                  {todaySummary.protections.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
              <div className="mt-2">
                <div className="font-medium">How to use this for profits (day & week)</div>
                <ul className="list-disc pl-5 space-y-1">
                  {todaySummary.opportunities.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
              {todaySummary.crowdSuggestions.length > 0 && (
                <div className="mt-2">
                  <div className="font-medium">Aspect-based suggestions</div>
                  <div className="text-xs text-muted-foreground">{todaySummary.crowdSuggestions.join(" · ")}</div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>AI Summary for Tomorrow</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div>
                <span className="font-medium">Expected mood</span>: {tomorrowSummary.bias === "supportive" ? "constructive with potential for trend continuation" : "choppy/volatile with two-way risk"}.
                <span className="ml-2">Projected risk: <span className={tomorrowSummary.riskScore >= 70 ? "text-red-500" : tomorrowSummary.riskScore >= 40 ? "text-yellow-600" : "text-green-600"}>{tomorrowSummary.riskScore}/100</span></span>
              </div>
              <div>
                <span className="font-medium">Most influential aspect</span>: {tomorrowSummary.mostInfluentialText}
              </div>
              <div className="text-muted-foreground">Conj: {tomorrowSummary.counts.CONJ} · Opp: {tomorrowSummary.counts.OPP} · Sqr: {tomorrowSummary.counts.SQR} · Tri: {tomorrowSummary.counts.TRI} · Sxt: {tomorrowSummary.counts.SXT}</div>
              {tomorrowSummary.expectations.length > 0 && (
                <div className="mt-2">
                  <div className="font-medium">What to expect</div>
                  <ul className="list-disc pl-5 space-y-1">
                    {tomorrowSummary.expectations.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-2">
                <div className="font-medium">How to prepare for tomorrow</div>
                <ul className="list-disc pl-5 space-y-1">
                  {[...tomorrowSummary.protections.slice(0, 3), ...tomorrowSummary.opportunities.slice(0, 3)].map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
              {tomorrowSummary.crowdSuggestions.length > 0 && (
                <div className="mt-2">
                  <div className="font-medium">Aspect-based suggestions</div>
                  <div className="text-xs text-muted-foreground">{tomorrowSummary.crowdSuggestions.join(" · ")}</div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Section title="Today's Aspects & What to Expect" aspects={todayAspects} />
        <Section title="Tomorrow's Aspects & What to Expect" aspects={tomorrowAspects} />
      </div>
    </div>
  );
}


