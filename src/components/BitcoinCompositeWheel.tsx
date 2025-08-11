"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Ecliptic, EclipticGeoMoon, GeoVector, SunPosition } from "astronomy-engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";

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
      const vec = GeoVector(body as Body, date, true);
      lon = Ecliptic(vec).elon;
    }
    longs.set(body, (lon + 360) % 360);
  }
  return longs;
}

type AspectId = "CONJ" | "OPP" | "TRI" | "SQR" | "SXT" | "QNX";
const ASPECTS: { id: AspectId; name: string; angle: number; orb: number; color: string; dash?: number[]; energy: number }[] = [
  { id: "CONJ", name: "Conjunction", angle: 0, orb: 8, color: "#6b7280", energy: 6 },
  { id: "OPP", name: "Opposition", angle: 180, orb: 8, color: "#ef4444", energy: 5 },
  { id: "SQR", name: "Square", angle: 90, orb: 6, color: "#ef4444", energy: 4 },
  { id: "TRI", name: "Trine", angle: 120, orb: 7, color: "#10b981", energy: 3 },
  { id: "SXT", name: "Sextile", angle: 60, orb: 5, color: "#22c55e", energy: 2 },
  { id: "QNX", name: "Quincunx", angle: 150, orb: 3, color: "#a855f7", dash: [5, 4], energy: 1 },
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

const SIGN_SYMBOLS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"];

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
    case "QNX":
      return "⚻";
    default:
      return "";
  }
};

const angularSep = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

type FoundAspect = { a: Body; b: Body; id: AspectId; exact: number; delta: number };

export default function BitcoinCompositeWheel() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [now, setNow] = useState<Date>(new Date());
  // Default to BitcoinMarket.com launch (first exchange trading): 2010-03-17 00:00:00Z
  const [natal, setNatal] = useState<Date>(new Date("2010-03-17T00:00:00Z"));

  const longsNow = useMemo(() => getPlanetLongitudes(now), [now]);
  const longsNatal = useMemo(() => getPlanetLongitudes(natal), [natal]);

  const [offsetDeg, setOffsetDeg] = useState<number>(180);
  const toAngle = (deg: number) => ((deg + offsetDeg) * Math.PI) / 180;

  const [showAspects, setShowAspects] = useState<boolean>(true);
  const [selectedAspects, setSelectedAspects] = useState<AspectId[]>(["CONJ", "OPP", "TRI", "SQR", "SXT"]);
  const [orbScale, setOrbScale] = useState<number>(1);

  const [hoveredNow, setHoveredNow] = useState<Body | null>(null);
  const [hoveredNatal, setHoveredNatal] = useState<Body | null>(null);
  const [hoveredAspectIdx, setHoveredAspectIdx] = useState<number | null>(null);
  const nowScreenPosRef = useRef<Map<Body, { x: number; y: number }>>(new Map());
  const natalScreenPosRef = useRef<Map<Body, { x: number; y: number }>>(new Map());

  const ASPECTS_BY_ENERGY = useMemo(() => [...ASPECTS].sort((a, b) => b.energy - a.energy), []);

  const foundAspectsNow = useMemo<FoundAspect[]>(() => {
    const entries = Array.from(longsNow.entries());
    const results: FoundAspect[] = [];
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const [ba, la] = entries[i];
        const [bb, lb] = entries[j];
        const sep = angularSep(la, lb);
        for (const asp of ASPECTS) {
          if (!selectedAspects.includes(asp.id)) continue;
          const tol = asp.orb * orbScale;
          const delta = Math.abs(sep - asp.angle);
          if (delta <= tol) results.push({ a: ba, b: bb, id: asp.id, exact: sep, delta });
        }
      }
    }
    results.sort((x, y) => {
      const eDiff = ASPECTS.find(a => a.id === y.id)!.energy - ASPECTS.find(a => a.id === x.id)!.energy;
      if (eDiff !== 0) return eDiff;
      return x.delta - y.delta;
    });
    return results;
  }, [longsNow, selectedAspects, orbScale]);

  const foundAspectsNatal = useMemo<FoundAspect[]>(() => {
    const entries = Array.from(longsNatal.entries());
    const results: FoundAspect[] = [];
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const [ba, la] = entries[i];
        const [bb, lb] = entries[j];
        const sep = angularSep(la, lb);
        for (const asp of ASPECTS) {
          if (!selectedAspects.includes(asp.id)) continue;
          const tol = asp.orb * orbScale;
          const delta = Math.abs(sep - asp.angle);
          if (delta <= tol) results.push({ a: ba, b: bb, id: asp.id, exact: sep, delta });
        }
      }
    }
    results.sort((x, y) => {
      const eDiff = ASPECTS.find(a => a.id === y.id)!.energy - ASPECTS.find(a => a.id === x.id)!.energy;
      if (eDiff !== 0) return eDiff;
      return x.delta - y.delta;
    });
    return results;
  }, [longsNatal, selectedAspects, orbScale]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(width, height) / 2 - 40;

    // Outer circle
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "#e5e7eb";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner circle for natal chart
    const innerRadius = radius - 110;
    ctx.beginPath();
    ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2);
    ctx.strokeStyle = "#e5e7eb";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Zodiac boundaries
    for (let i = 0; i < 12; i++) {
      const angle = toAngle(i * 30);
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
      ctx.strokeStyle = i % 3 === 0 ? "#9ca3af" : "#d1d5db";
      ctx.lineWidth = i % 3 === 0 ? 2 : 1;
      ctx.stroke();
    }

    // Degree ticks every 10° on outer ring
    for (let deg = 0; deg < 360; deg += 10) {
      const a = toAngle(deg);
      const inner = radius - (deg % 30 === 0 ? 14 : 8);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      ctx.strokeStyle = "#e5e7eb";
      ctx.lineWidth = deg % 30 === 0 ? 2 : 1;
      ctx.stroke();
    }

    // Labels
    const signNames = [
      "Aries",
      "Taurus",
      "Gemini",
      "Cancer",
      "Leo",
      "Virgo",
      "Libra",
      "Scorpio",
      "Sagittarius",
      "Capricorn",
      "Aquarius",
      "Pisces",
    ];
    ctx.fillStyle = "#374151";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const drawCurvedText = (text: string, r: number, angleCenter: number, font: string) => {
      ctx.save();
      ctx.font = font;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const chars = Array.from(text);
      const widths = chars.map((ch) => ctx.measureText(ch).width);
      const totalWidth = widths.reduce((a, b) => a + b, 0);
      const totalAngle = totalWidth / r;
      let angle = angleCenter - totalAngle / 2;
      for (let i = 0; i < chars.length; i++) {
        const w = widths[i];
        angle += w / (2 * r);
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle + Math.PI / 2);
        ctx.fillText(chars[i], 0, 0);
        ctx.restore();
        angle += w / (2 * r);
      }
      ctx.restore();
    };

    for (let i = 0; i < 12; i++) {
      const midDeg = i * 30 + 15;
      const a = toAngle(midDeg);
      const rOuterLabel = radius + 34;
      drawCurvedText(signNames[i].toUpperCase(), rOuterLabel, a, "11px system-ui, -apple-system, Segoe UI, Roboto, sans-serif");
      const rOuterSymbol = radius + 18;
      const osx = cx + Math.cos(a) * rOuterSymbol;
      const osy = cy + Math.sin(a) * rOuterSymbol;
      ctx.font = "20px system-ui, -apple-system, Segoe UI Symbol, Noto Color Emoji, Roboto, sans-serif";
      ctx.fillText(SIGN_SYMBOLS[i], osx, osy);
    }

    // Draw natal planets on inner ring
    natalScreenPosRef.current.clear();
    nowScreenPosRef.current.clear();

    const placedNow: Array<{ x: number; y: number }> = [];
    const placedNatal: Array<{ x: number; y: number }> = [];

    // Natal first (amber)
    ctx.fillStyle = "#f59e0b"; // amber-500
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    longsNatal.forEach((lon, body) => {
      const a = toAngle(lon);
      const r = innerRadius - 24;
      let x = cx + Math.cos(a) * r;
      let y = cy + Math.sin(a) * r;
      const threshold = 18;
      let overlap = 0;
      for (const p of placedNatal) {
        const dx = p.x - x;
        const dy = p.y - y;
        if (dx * dx + dy * dy < threshold * threshold) overlap++;
      }
      if (overlap > 0) {
        const offset = overlap * 10;
        x -= offset;
        y += offset;
      }
      placedNatal.push({ x, y });
      natalScreenPosRef.current.set(body, { x, y });
      const isHovered = hoveredNatal === body;
      ctx.font = `${isHovered ? 18 : 14}px system-ui, -apple-system, Segoe UI Symbol, Noto Color Emoji, Roboto, sans-serif`;
      ctx.fillText(PLANET_GLYPH[body], x, y + 2);
      if (isHovered) {
        ctx.font = "12px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
        ctx.fillStyle = "#111827";
        ctx.fillText(body, x, y - 18);
        ctx.fillStyle = "#f59e0b";
      }
    });

    // Now planets on outer ring (blue)
    ctx.fillStyle = "#3b82f6"; // blue-500
    ctx.strokeStyle = "#3b82f6";
    ctx.lineWidth = 2;
    longsNow.forEach((lon, body) => {
      const a = toAngle(lon);
      const r = radius - 46;
      let x = cx + Math.cos(a) * r;
      let y = cy + Math.sin(a) * r;
      const threshold = 18;
      let overlap = 0;
      for (const p of placedNow) {
        const dx = p.x - x;
        const dy = p.y - y;
        if (dx * dx + dy * dy < threshold * threshold) overlap++;
      }
      if (overlap > 0) {
        const offset = overlap * 10;
        x += offset;
        y -= offset;
      }
      placedNow.push({ x, y });
      nowScreenPosRef.current.set(body, { x, y });
      const isHovered = hoveredNow === body;
      ctx.font = `${isHovered ? 24 : 20}px system-ui, -apple-system, Segoe UI Symbol, Noto Color Emoji, Roboto, sans-serif`;
      ctx.fillText(PLANET_GLYPH[body], x, y + 2);
      if (isHovered) {
        ctx.font = "12px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
        ctx.fillStyle = "#111827";
        ctx.fillText(body, x, y - 20);
        ctx.fillStyle = "#3b82f6";
      }
    });

    // Aspects for NOW only
    type AspectInfo = { a: Body; b: Body; id: AspectId; mx: number; my: number };
    const aspectInfos: AspectInfo[] = [];
    if (showAspects && foundAspectsNow.length > 0) {
      type Raw = {
        idx: number;
        a: Body; b: Body; id: AspectId;
        pa: { x: number; y: number };
        pb: { x: number; y: number };
        mx: number; my: number;
        nx: number; ny: number;
        delta: number;
      };
      const raw: Raw[] = [];
      for (let idx = 0; idx < foundAspectsNow.length; idx++) {
        const fa = foundAspectsNow[idx];
        const pa = nowScreenPosRef.current.get(fa.a);
        const pb = nowScreenPosRef.current.get(fa.b);
        if (!pa || !pb) continue;
        const mx = (pa.x + pb.x) / 2;
        const my = (pa.y + pb.y) / 2;
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        raw.push({ idx, a: fa.a, b: fa.b, id: fa.id, pa, pb, mx, my, nx, ny, delta: fa.delta });
      }
      // cluster
      const assigned = new Array(raw.length).fill(false);
      const clusters: number[][] = [];
      const CLUSTER_DIST = 14;
      for (let i = 0; i < raw.length; i++) {
        if (assigned[i]) continue;
        assigned[i] = true;
        const cluster = [i];
        for (let j = i + 1; j < raw.length; j++) {
          if (assigned[j]) continue;
          const d = Math.hypot(raw[i].mx - raw[j].mx, raw[i].my - raw[j].my);
          if (d < CLUSTER_DIST) {
            assigned[j] = true;
            cluster.push(j);
          }
        }
        clusters.push(cluster);
      }
      const OFFSET_STEP = 6;
      for (const cluster of clusters) {
        const m = cluster.length;
        for (let k = 0; k < m; k++) {
          const r = raw[cluster[k]];
          const disp = (k - (m - 1) / 2) * OFFSET_STEP;
          const ox = r.nx * disp;
          const oy = r.ny * disp;
          const paO = { x: r.pa.x + ox, y: r.pa.y + oy };
          const pbO = { x: r.pb.x + ox, y: r.pb.y + oy };
          const mxO = r.mx + ox;
          const myO = r.my + oy;

          const def = ASPECTS.find((a) => a.id === r.id)!;
          const isHovered = hoveredAspectIdx === r.idx;
          if (r.id !== "CONJ") {
            ctx.save();
            ctx.beginPath();
            if (def.dash) ctx.setLineDash(def.dash); else ctx.setLineDash([]);
            ctx.strokeStyle = def.color;
            ctx.globalAlpha = isHovered ? 0.9 : 0.35;
            ctx.lineWidth = isHovered ? 3 : (r.delta < 1 ? 2.5 : 1.5);
            ctx.moveTo(paO.x, paO.y);
            ctx.lineTo(pbO.x, pbO.y);
            ctx.stroke();
            ctx.restore();
          }
          ctx.font = isHovered ? "18px system-ui, -apple-system, Segoe UI Symbol, Noto Color Emoji, Roboto, sans-serif" : "16px system-ui, -apple-system, Segoe UI Symbol, Noto Color Emoji, Roboto, sans-serif";
          ctx.fillStyle = def.color;
          ctx.fillText(aspectGlyph(r.id), mxO, myO - 2);
          aspectInfos.push({ a: r.a, b: r.b, id: r.id, mx: mxO, my: myO });
        }
      }
      // aspect hover label
      if (hoveredAspectIdx != null && raw[hoveredAspectIdx]) {
        const r = raw[hoveredAspectIdx];
        const label = `${r.a} ${aspectGlyph(r.id)} ${r.b}`;
        ctx.save();
        ctx.font = "12px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillStyle = "#111827";
        ctx.fillText(label, r.mx, r.my - 12);
        ctx.restore();
      }
    }

    // Center labels intentionally omitted for a cleaner, professional look

    // Mouse interaction
    const onMove = (ev: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = (ev.clientX - rect.left) * (canvas.width / rect.width);
      const my = (ev.clientY - rect.top) * (canvas.height / rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const px = mx / dpr;
      const py = my / dpr;
      // find nearest for each ring
      let nearestNow: Body | null = null;
      let bestNow = 9999;
      nowScreenPosRef.current.forEach((p, b) => {
        const d2 = (p.x - px) * (p.x - px) + (p.y - py) * (p.y - py);
        if (d2 < bestNow) { bestNow = d2; nearestNow = b; }
      });
      setHoveredNow(bestNow < 16 * 16 ? nearestNow : null);

      let nearestNatal: Body | null = null;
      let bestNatal = 9999;
      natalScreenPosRef.current.forEach((p, b) => {
        const d2 = (p.x - px) * (p.x - px) + (p.y - py) * (p.y - py);
        if (d2 < bestNatal) { bestNatal = d2; nearestNatal = b; }
      });
      setHoveredNatal(bestNatal < 16 * 16 ? nearestNatal : null);

      // aspect symbol hover
      let foundIdx: number | null = null;
      for (let i = 0; i < aspectInfos.length; i++) {
        const info = aspectInfos[i];
        const distMid = Math.hypot(px - info.mx, py - info.my);
        if (distMid < 18) { foundIdx = i; break; }
      }
      setHoveredAspectIdx(foundIdx);
    };
    const onLeave = () => { setHoveredNow(null); setHoveredNatal(null); setHoveredAspectIdx(null); };
    canvas.addEventListener("mousemove", onMove);
    canvas.addEventListener("mouseleave", onLeave);
    return () => {
      canvas.removeEventListener("mousemove", onMove);
      canvas.removeEventListener("mouseleave", onLeave);
    };
  }, [longsNow, longsNatal, now, natal, offsetDeg, showAspects, foundAspectsNow, hoveredNow, hoveredNatal, hoveredAspectIdx, orbScale]);

  return (
    <div className="w-full space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="dt_now">Current (UTC)</Label>
          <Input
            id="dt_now"
            type="datetime-local"
            value={new Date(now.getTime() - now.getTimezoneOffset() * 60 * 1000).toISOString().slice(0, 16)}
            onChange={(e) => { const v = e.target.value; if (v) setNow(new Date(v + "Z")); }}
            className="w-[220px]"
          />
        </div>
        <Button variant="secondary" onClick={() => setNow(new Date())}>Now</Button>
        <div className="flex flex-col gap-1">
          <Label htmlFor="dt_natal">BTC Natal (UTC)</Label>
          <Input
            id="dt_natal"
            type="datetime-local"
            value={new Date(natal.getTime() - natal.getTimezoneOffset() * 60 * 1000).toISOString().slice(0, 16)}
            onChange={(e) => { const v = e.target.value; if (v) setNatal(new Date(v + "Z")); }}
            className="w-[220px]"
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label>Orientation</Label>
          <Select value={String(offsetDeg)} onValueChange={(v) => setOffsetDeg(parseInt(v))}>
            <SelectTrigger className="w-[200px]"><SelectValue placeholder="Orientation" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="90">Aries at Top</SelectItem>
              <SelectItem value="180">Aries at Left</SelectItem>
              <SelectItem value="270">Aries at Bottom</SelectItem>
              <SelectItem value="0">Aries at Right</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button variant={showAspects ? "default" : "outline"} onClick={() => setShowAspects(v => !v)}>
          {showAspects ? "Hide Aspects" : "Show Aspects"}
        </Button>
        <div className="flex flex-col gap-1">
          <Label htmlFor="orb" className="text-xs text-muted-foreground">Orb scale</Label>
          <Input
            id="orb"
            type="number"
            step="0.1"
            min="0.5"
            max="2"
            value={orbScale}
            onChange={(e) => setOrbScale(Number(e.target.value) || 1)}
            className="w-20 h-8"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="md:col-span-2">
          <canvas ref={canvasRef} className="w-full h-[520px]" aria-label="Bitcoin composite zodiac wheel" />
        </div>
        <div className="md:col-span-2">
          <div className="rounded-md border p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Aspect preset</span>
              <Select
                value={(() => {
                  const major = ["CONJ", "OPP", "SQR", "TRI", "SXT"] as AspectId[];
                  const all = ["CONJ", "OPP", "TRI", "SQR", "SXT", "QNX"] as AspectId[];
                  const isEqual = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
                  if (isEqual(selectedAspects, major)) return "major";
                  if (isEqual(selectedAspects, all)) return "all";
                  if (selectedAspects.length === 1) return selectedAspects[0];
                  return "custom";
                })()}
                onValueChange={(v) => {
                  if (v === "major") setSelectedAspects(["CONJ", "OPP", "SQR", "TRI", "SXT"]);
                  else if (v === "all") setSelectedAspects(["CONJ", "OPP", "TRI", "SQR", "SXT", "QNX"]);
                  else if (["CONJ", "OPP", "TRI", "SQR", "SXT", "QNX"].includes(v as AspectId)) setSelectedAspects([v as AspectId]);
                }}
              >
                <SelectTrigger className="w-[200px]"><SelectValue placeholder="Aspect preset" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="major">Major (energy order)</SelectItem>
                  {ASPECTS_BY_ENERGY.map(a => (
                    <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-sm font-medium mb-2">Now Positions</div>
                <ScrollArea className="h-[180px]">
                  <div className="space-y-1 pr-2">
                    {Array.from(longsNow.entries()).map(([body, lon]) => (
                      <div key={body} className={`flex items-center justify-between rounded px-2 py-1 ${hoveredNow === body ? "bg-blue-50" : ""}`}>
                        <span className="text-sm">{body}</span>
                        <span className="text-sm tabular-nums text-muted-foreground">{formatLon(lon)}</span>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
                <div className="text-sm font-medium mt-4 mb-2">Aspects (Now)</div>
                <ScrollArea className="h-[220px]">
                  <div className="space-y-1 pr-2">
                    {foundAspectsNow.length === 0 && (
                      <div className="text-sm text-muted-foreground">No aspects within orbs.</div>
                    )}
                    {foundAspectsNow.map((fa, idx) => {
                      const asp = ASPECTS.find(a => a.id === fa.id)!;
                      return (
                        <div key={idx} className="flex items-center justify-between rounded px-2 py-1">
                          <div className="flex items-center gap-2">
                            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: asp.color }} />
                            <span className="text-sm">{fa.a} – {fa.b}</span>
                            <span className="text-xs text-muted-foreground">{asp.name}</span>
                          </div>
                          <span className="text-sm tabular-nums text-muted-foreground">{fa.exact.toFixed(1)}° (Δ{fa.delta.toFixed(1)}°)</span>
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              </div>

              <div>
                <div className="text-sm font-medium mb-2">BTC Natal Positions</div>
                <ScrollArea className="h-[180px]">
                  <div className="space-y-1 pr-2">
                    {Array.from(longsNatal.entries()).map(([body, lon]) => (
                      <div key={body} className={`flex items-center justify-between rounded px-2 py-1 ${hoveredNatal === body ? "bg-amber-50" : ""}`}>
                        <span className="text-sm">{body}</span>
                        <span className="text-sm tabular-nums text-muted-foreground">{formatLon(lon)}</span>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
                <div className="text-sm font-medium mt-4 mb-2">Aspects (BTC Natal)</div>
                <ScrollArea className="h-[220px]">
                  <div className="space-y-1 pr-2">
                    {foundAspectsNatal.length === 0 && (
                      <div className="text-sm text-muted-foreground">No aspects within orbs.</div>
                    )}
                    {foundAspectsNatal.map((fa, idx) => {
                      const asp = ASPECTS.find(a => a.id === fa.id)!;
                      return (
                        <div key={idx} className="flex items-center justify-between rounded px-2 py-1">
                          <div className="flex items-center gap-2">
                            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: asp.color }} />
                            <span className="text-sm">{fa.a} – {fa.b}</span>
                            <span className="text-xs text-muted-foreground">{asp.name}</span>
                          </div>
                          <span className="text-sm tabular-nums text-muted-foreground">{fa.exact.toFixed(1)}° (Δ{fa.delta.toFixed(1)}°)</span>
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  function formatLon(lon: number) {
    const norm = ((lon % 360) + 360) % 360;
    const signIndex = Math.floor(norm / 30);
    const degInSign = norm - signIndex * 30;
    const whole = Math.floor(degInSign);
    const mins = Math.round((degInSign - whole) * 60);
    const signNames = [
      "Aries",
      "Taurus",
      "Gemini",
      "Cancer",
      "Leo",
      "Virgo",
      "Libra",
      "Scorpio",
      "Sagittarius",
      "Capricorn",
      "Aquarius",
      "Pisces",
    ];
    return `${whole}°${String(mins).padStart(2, "0")} ${signNames[signIndex]}`;
  }
}


