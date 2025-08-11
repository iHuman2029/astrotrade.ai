"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Chart,
  TimeScale,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
} from "chart.js";
import { CandlestickController, CandlestickElement } from "chartjs-chart-financial";
import annotationPlugin from "chartjs-plugin-annotation";
import "chartjs-adapter-date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Ecliptic, EclipticGeoMoon, GeoVector, SunPosition } from "astronomy-engine";

Chart.register(
  TimeScale,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  CandlestickController,
  CandlestickElement,
  annotationPlugin
);

type Kline = { time: number; open: number; high: number; low: number; close: number };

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

type AspectId = "CONJ" | "OPP" | "TRI" | "SQR" | "SXT";
const ASPECTS: { id: AspectId; name: string; angle: number; orb: number; color: string }[] = [
  { id: "CONJ", name: "Conjunction", angle: 0, orb: 8, color: "#f59e0b" },
  { id: "OPP", name: "Opposition", angle: 180, orb: 8, color: "#ef4444" },
  { id: "TRI", name: "Trine", angle: 120, orb: 7, color: "#10b981" },
  { id: "SQR", name: "Square", angle: 90, orb: 6, color: "#ef4444" },
  { id: "SXT", name: "Sextile", angle: 60, orb: 5, color: "#22c55e" },
];

function getPlanetLongitude(body: Body, date: Date): number {
  if (body === "Sun") return SunPosition(date).elon;
  if (body === "Moon") return EclipticGeoMoon(date).lon;
  const vec = GeoVector(body as import("astronomy-engine").Body, date, true);
  return Ecliptic(vec).elon;
}

const normalize = (deg: number) => ((deg % 360) + 360) % 360;
const sep = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

export default function AspectChart() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [interval, setIntervalStr] = useState("60m");
  const [klines, setKlines] = useState<Kline[]>([]);
  const [bodyA, setBodyA] = useState<Body>("Sun");
  const [bodyB, setBodyB] = useState<Body>("Moon");
  const [aspect, setAspect] = useState<AspectId>("CONJ");

  // Fetch Binance klines
  useEffect(() => {
    let aborted = false;
    async function fetchKlines() {
      try {
        // Fetch last ~90 days for hourly interval (limit capped by Binance)
        const limit = 1000;
        const res = await fetch(
          `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`
        );
        const data = await res.json();
        if (aborted) return;
        const out: Kline[] = data.map((d: [number, string, string, string, string]) => ({
          time: Math.floor(d[0] / 1000),
          open: parseFloat(d[1]),
          high: parseFloat(d[2]),
          low: parseFloat(d[3]),
          close: parseFloat(d[4]),
        }));
        setKlines(out);
      } catch {
        // ignore
      }
    }
    fetchKlines();
    return () => { aborted = true; };
  }, [symbol, interval]);

  const aspectTimes = useMemo(() => {
    if (klines.length === 0) return [] as number[];
    const target = ASPECTS.find(a => a.id === aspect)!.angle;
    const orb = ASPECTS.find(a => a.id === aspect)!.orb;
    const secondsToDate = (s: number) => new Date(s * 1000);
    const times: number[] = [];
    for (let i = 1; i < klines.length; i++) {
      const t1 = klines[i - 1].time;
      const t2 = klines[i].time;
      const d1 = secondsToDate(t1);
      const d2 = secondsToDate(t2);
      const v1 = sep(normalize(getPlanetLongitude(bodyA, d1)), normalize(getPlanetLongitude(bodyB, d1))) - target;
      const v2 = sep(normalize(getPlanetLongitude(bodyA, d2)), normalize(getPlanetLongitude(bodyB, d2))) - target;
      const near = Math.abs(v1) < orb || Math.abs(v2) < orb;
      if (v1 === 0 || v2 === 0 || v1 * v2 < 0 || near) {
        // record midpoint time for stability
        times.push(Math.floor((t1 + t2) / 2));
      }
    }
    // Deduplicate within one bar
    const uniq: number[] = [];
    for (const t of times) {
      if (uniq.length === 0 || t - uniq[uniq.length - 1] > 1800) uniq.push(t);
    }
    return uniq;
  }, [klines, bodyA, bodyB, aspect]);

  // Build or update chart
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    const build = () => {
      const ctx = el.getContext("2d");
      if (!ctx) return;
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }

      chartRef.current = new Chart(ctx, {
        type: "candlestick",
        data: {
          datasets: [
            {
              label: `${symbol} ${interval}`,
              data: klines.map(k => ({ x: k.time * 1000, o: k.open, h: k.high, l: k.low, c: k.close })),
              borderColor: "#94a3b8",
              // Removed unsupported 'color' property; rely on defaults or set via plugin-specific options if needed
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          parsing: false,
          plugins: {
            legend: { display: false },
            tooltip: { mode: "index", intersect: false },
            annotation: {
              annotations: aspectTimes.map((t, idx) => {
                const def = ASPECTS.find(a => a.id === aspect)!;
                return {
                  type: "line",
                  xMin: new Date(t * 1000),
                  xMax: new Date(t * 1000),
                  borderColor: def.color,
                  borderWidth: 2,
                  label: {
                    display: true,
                    position: "start",
                    backgroundColor: "rgba(0,0,0,0.6)",
                    color: "#fff",
                    content: [`${bodyA} ${def.name} ${bodyB}`],
                    rotation: 0,
                  },
                };
              }),
            },
          },
          scales: {
            x: {
              type: "time",
              time: { unit: "hour" },
              grid: { color: "rgba(148,163,184,0.15)" },
            },
            y: {
              grid: { color: "rgba(148,163,184,0.15)" },
              ticks: { maxTicksLimit: 8 },
            },
          },
        },
      });
    };

    build();
    return () => { if (chartRef.current) chartRef.current.destroy(); };
  }, [klines, aspectTimes, aspect, bodyA, bodyB, interval, symbol]);

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex flex-wrap gap-3 items-end mb-3">
          <div className="flex flex-col gap-1">
            <Label>Symbol</Label>
            <Input value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())} className="w-36" />
          </div>
          <div className="flex flex-col gap-1">
            <Label>Interval</Label>
            <Select value={interval} onValueChange={(v) => setIntervalStr(v)}>
              <SelectTrigger className="w-36"><SelectValue placeholder="Interval" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="15m">15m</SelectItem>
                <SelectItem value="30m">30m</SelectItem>
                <SelectItem value="60m">1h</SelectItem>
                <SelectItem value="4h">4h</SelectItem>
                <SelectItem value="1d">1d</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <Label>Planet A</Label>
            <Select value={bodyA} onValueChange={(v) => setBodyA(v as Body)}>
              <SelectTrigger className="w-40"><SelectValue placeholder="Planet A" /></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Bodies</SelectLabel>
                  {BODIES.map((b) => (
                    <SelectItem key={b} value={b}>{b}</SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <Label>Aspect</Label>
            <Select value={aspect} onValueChange={(v) => setAspect(v as AspectId)}>
              <SelectTrigger className="w-40"><SelectValue placeholder="Aspect" /></SelectTrigger>
              <SelectContent>
                {ASPECTS.map(a => (
                  <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <Label>Planet B</Label>
            <Select value={bodyB} onValueChange={(v) => setBodyB(v as Body)}>
              <SelectTrigger className="w-40"><SelectValue placeholder="Planet B" /></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Bodies</SelectLabel>
                  {BODIES.map((b) => (
                    <SelectItem key={b} value={b}>{b}</SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <Button variant="secondary" onClick={() => setKlines([])}>Reload</Button>
        </div>
        <div className="w-full h-[520px]">
          <canvas ref={canvasRef} />
        </div>
      </CardContent>
    </Card>
  );
}


