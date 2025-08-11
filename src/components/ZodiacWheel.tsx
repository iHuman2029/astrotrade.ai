"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Ecliptic, EclipticGeoMoon, GeoVector, SunPosition } from "astronomy-engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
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
      lon = SunPosition(date).elon; // apparent geocentric ecliptic longitude
    } else if (body === "Moon") {
      lon = EclipticGeoMoon(date).lon; // geocentric ecliptic longitude of the Moon
    } else {
      // Apparent geocentric ecliptic longitude for planets
      const vec = GeoVector(body as import("astronomy-engine").Body, date, true); // aberration-corrected geocentric vector
      lon = Ecliptic(vec).elon;
    }
    longs.set(body, (lon + 360) % 360);
  }
  return longs;
}

export default function ZodiacWheel() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [now, setNow] = useState<Date>(new Date());
  const longs = useMemo(() => getPlanetLongitudes(now), [now]);

  // Place 0° Aries at the left side of the wheel (as in common zodiac depictions)
  // and have longitudes increase clockwise. Canvas angles are naturally
  // clockwise when using +sin for y, so we just apply a global rotation offset.
  const [offsetDeg, setOffsetDeg] = useState<number>(180); // default Aries at left
  const toAngle = (deg: number) => ((deg + offsetDeg) * Math.PI) / 180;

  // Hover state for better UX
  const [hovered, setHovered] = useState<Body | null>(null);
  const bodyScreenPosRef = useRef<Map<Body, { x: number; y: number }>>(new Map());

  // Helpers
  const formatLon = (lon: number) => {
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
  };

  // Aspect configuration and detection
  type AspectId = "CONJ" | "OPP" | "TRI" | "SQR" | "SXT" | "QNX";
  const ASPECTS: { id: AspectId; name: string; angle: number; orb: number; color: string; dash?: number[]; energy: number }[] = [
    // Energy ranking (highest → lowest): Conjunction, Opposition, Square, Trine, Sextile, Quincunx
    { id: "CONJ", name: "Conjunction", angle: 0, orb: 8, color: "#6b7280", energy: 6 },
    { id: "OPP", name: "Opposition", angle: 180, orb: 8, color: "#ef4444", energy: 5 },
    { id: "SQR", name: "Square", angle: 90, orb: 6, color: "#ef4444", energy: 4 },
    { id: "TRI", name: "Trine", angle: 120, orb: 7, color: "#10b981", energy: 3 },
    { id: "SXT", name: "Sextile", angle: 60, orb: 5, color: "#22c55e", energy: 2 },
    { id: "QNX", name: "Quincunx", angle: 150, orb: 3, color: "#a855f7", dash: [5, 4], energy: 1 },
  ];
  const ASPECTS_BY_ENERGY = [...ASPECTS].sort((a, b) => b.energy - a.energy);
  const [showAspects, setShowAspects] = useState<boolean>(true);
  const [selectedAspects, setSelectedAspects] = useState<AspectId[]>([
    "CONJ",
    "OPP",
    "TRI",
    "SQR",
    "SXT",
  ]);
  const [orbScale, setOrbScale] = useState<number>(1);
  const [hoveredAspectIdx, setHoveredAspectIdx] = useState<number | null>(null);
  const aspectRenderInfoRef = useRef<
    Array<{
      a: Body;
      b: Body;
      id: AspectId;
      mx: number;
      my: number;
      pa: { x: number; y: number };
      pb: { x: number; y: number };
    }>
  >([]);
  const aspectEnergyById: Record<AspectId, number> = useMemo(() => {
    const m: Record<AspectId, number> = {
      CONJ: 0,
      OPP: 0,
      TRI: 0,
      SQR: 0,
      SXT: 0,
      QNX: 0,
    };
    for (const a of ASPECTS) m[a.id] = a.energy;
    return m;
  }, []);

  const angularSep = (a: number, b: number) => {
    const d = Math.abs(a - b) % 360;
    return d > 180 ? 360 - d : d; // 0..180
  };

  type FoundAspect = { a: Body; b: Body; id: AspectId; exact: number; delta: number };
  const foundAspects = useMemo<FoundAspect[]>(() => {
    const entries = Array.from(longs.entries());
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
    // Sort by energy desc, then by closeness to exact (delta asc)
    results.sort((x, y) => {
      const eDiff = aspectEnergyById[y.id] - aspectEnergyById[x.id];
      if (eDiff !== 0) return eDiff;
      return x.delta - y.delta;
    });
    return results;
  }, [longs, orbScale, selectedAspects]);

  // Symbols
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
  const SIGN_SYMBOLS = [
    "♈",
    "♉",
    "♊",
    "♋",
    "♌",
    "♍",
    "♎",
    "♏",
    "♐",
    "♑",
    "♒",
    "♓",
  ];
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
        return "⚹"; // sextile
      case "QNX":
        return "⚻"; // quincunx (fallback if unsupported)
      default:
        return "";
    }
  };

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

    // Clear
    ctx.clearRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    // Even larger wheel while preserving minimal space for outer labels
    const radius = Math.min(width, height) / 2 - 40;

    // Outer circle
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "#e5e7eb"; // gray-200
    ctx.lineWidth = 2;
    ctx.stroke();

    // Zodiac signs: 12 sector boundaries every 30°
    for (let i = 0; i < 12; i++) {
      const angle = toAngle(i * 30);
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
      ctx.strokeStyle = i % 3 === 0 ? "#9ca3af" : "#d1d5db"; // major every 90°
      ctx.lineWidth = i % 3 === 0 ? 2 : 1;
      ctx.stroke();
    }

    // Degree ticks every 10°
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

    // Labels for signs at middle of each 30° sector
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
    ctx.fillStyle = "#374151"; // gray-700
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Helper: draw text along an arc centered at angle `angleCenter` (radians)
    const drawCurvedText = (
      text: string,
      r: number,
      angleCenter: number,
      font: string
    ) => {
      ctx.save();
      ctx.font = font;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const chars = Array.from(text);
      const widths = chars.map((ch) => ctx.measureText(ch).width);
      const totalWidth = widths.reduce((a, b) => a + b, 0);
      const totalAngle = totalWidth / r; // small-angle approximation
      let angle = angleCenter - totalAngle / 2;
      for (let i = 0; i < chars.length; i++) {
        const w = widths[i];
        angle += w / (2 * r);
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        ctx.save();
        // Rotate so text is tangent to the circle and upright facing outward
        ctx.translate(x, y);
        ctx.rotate(angle + Math.PI / 2);
        ctx.fillText(chars[i], 0, 0);
        ctx.restore();
        angle += w / (2 * r);
      }
      ctx.restore();
    };

    for (let i = 0; i < 12; i++) {
      const midDeg = i * 30 + 15; // center of sign
      const a = toAngle(midDeg);

      // Draw the sign name outside the wheel along the arc
      const rOuterLabel = radius + 34;
      drawCurvedText(
        signNames[i].toUpperCase(),
        rOuterLabel,
        a,
        "11px system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
      );

      // Also draw the zodiac symbol outside near the arc midpoint
      const rOuterSymbol = radius + 18;
      const osx = cx + Math.cos(a) * rOuterSymbol;
      const osy = cy + Math.sin(a) * rOuterSymbol;
      ctx.font = "20px system-ui, -apple-system, Segoe UI Symbol, Noto Color Emoji, Roboto, sans-serif";
      ctx.fillText(SIGN_SYMBOLS[i], osx, osy);
    }

    // Draw planets as glyphs with hover labels only
    const planetColor = "#3b82f6"; // blue-500
    ctx.fillStyle = planetColor;
    ctx.strokeStyle = planetColor;
    ctx.lineWidth = 2;
    bodyScreenPosRef.current.clear();
    const placedPositions: Array<{ x: number; y: number }> = [];
    longs.forEach((lon, body) => {
      // Astronomy-Engine returns 0..360 ecliptic longitude, true of date.
      const deg = lon; // geocentric apparent ecliptic longitude
      const a = toAngle(deg);
      const r = radius - 46;
      let x = cx + Math.cos(a) * r;
      let y = cy + Math.sin(a) * r;
      // Avoid overlap: if a previously placed planet is too close, offset diagonally
      const threshold = 18; // px
      let overlapCount = 0;
      for (const p of placedPositions) {
        const dx = p.x - x;
        const dy = p.y - y;
        if (dx * dx + dy * dy < threshold * threshold) overlapCount++;
      }
      if (overlapCount > 0) {
        const offset = overlapCount * 10; // px per overlap
        x += offset;
        y -= offset;
      }
      placedPositions.push({ x, y });
      bodyScreenPosRef.current.set(body, { x, y });

      const isHovered = hovered === body;
      // glyph (bigger base size, larger on hover)
      ctx.font = `${isHovered ? 28 : 22}px system-ui, -apple-system, Segoe UI Symbol, Noto Color Emoji, Roboto, sans-serif`;
      ctx.fillText(PLANET_GLYPH[body], x, y + 2);
      // show label only on hover
      if (isHovered) {
        ctx.font = "12px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
        ctx.fillStyle = "#111827"; // gray-900
        ctx.fillText(body, x, y - 20);
        ctx.fillStyle = planetColor;
      }
    });

    // Title moved outside canvas (below) so it doesn't overlap the wheel
    // Aspects overlay with clustering/offset so overlapping aspects are separated
    const aspectInfos: Array<{
      a: Body;
      b: Body;
      id: AspectId;
      mx: number;
      my: number;
      pa: { x: number; y: number };
      pb: { x: number; y: number };
    }> = [];
    if (showAspects && foundAspects.length > 0) {
      type RawInfo = {
        idx: number;
        a: Body; b: Body; id: AspectId; fa: typeof foundAspects[number];
        pa: { x: number; y: number };
        pb: { x: number; y: number };
        mx: number; my: number;
        nx: number; ny: number; // unit perpendicular
      };
      const raw: RawInfo[] = [];
      for (let idx = 0; idx < foundAspects.length; idx++) {
        const fa = foundAspects[idx];
        const pa = bodyScreenPosRef.current.get(fa.a);
        const pb = bodyScreenPosRef.current.get(fa.b);
        if (!pa || !pb) continue;
        const mx = (pa.x + pb.x) / 2;
        const my = (pa.y + pb.y) / 2;
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        raw.push({ idx, a: fa.a, b: fa.b, id: fa.id, fa, pa, pb, mx, my, nx, ny });
      }
      // cluster by close midpoints
      const assigned = new Array(raw.length).fill(false);
      const clusters: number[][] = [];
      const CLUSTER_DIST = 14; // px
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
      // draw with per-cluster offsets
      const OFFSET_STEP = 6; // px between parallel lines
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
          const isHoveredAspect = hoveredAspectIdx === r.idx;
          // draw line unless conjunction
          if (r.id !== "CONJ") {
            ctx.save();
            ctx.beginPath();
            if (def.dash) ctx.setLineDash(def.dash); else ctx.setLineDash([]);
            ctx.strokeStyle = def.color;
            ctx.globalAlpha = isHoveredAspect ? 0.9 : 0.35;
            ctx.lineWidth = isHoveredAspect ? 3 : (r.fa.delta < 1 ? 2.5 : 1.5);
            ctx.moveTo(paO.x, paO.y);
            ctx.lineTo(pbO.x, pbO.y);
            ctx.stroke();
            ctx.restore();
          }
          // glyph at offset midpoint
          ctx.font = isHoveredAspect
            ? "18px system-ui, -apple-system, Segoe UI Symbol, Noto Color Emoji, Roboto, sans-serif"
            : "16px system-ui, -apple-system, Segoe UI Symbol, Noto Color Emoji, Roboto, sans-serif";
          ctx.fillStyle = def.color;
          ctx.fillText(aspectGlyph(r.id), mxO, myO - 2);
          aspectInfos.push({ a: r.a, b: r.b, id: r.id, mx: mxO, my: myO, pa: paO, pb: pbO });
        }
      }
    }
    aspectRenderInfoRef.current = aspectInfos;

    // When hovering an aspect symbol, show a simple text label (no box)
    if (hoveredAspectIdx != null && aspectRenderInfoRef.current[hoveredAspectIdx]) {
      const info = aspectRenderInfoRef.current[hoveredAspectIdx];
      const label = `${info.a} ${aspectGlyph(info.id)} ${info.b}`;
      ctx.save();
      ctx.font = "12px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = "#111827"; // dark text
      // place label just above the aspect glyph midpoint
      ctx.fillText(label, info.mx, info.my - 12);
      ctx.restore();
    }
    // Mouse interaction for hover
    const pointToSegmentDistance = (
      px: number,
      py: number,
      x1: { x: number; y: number },
      x2: { x: number; y: number }
    ) => {
      const vx = x2.x - x1.x;
      const vy = x2.y - x1.y;
      const wx = px - x1.x;
      const wy = py - x1.y;
      const c1 = vx * wx + vy * wy;
      const c2 = vx * vx + vy * vy;
      const t = c2 > 0 ? Math.max(0, Math.min(1, c1 / c2)) : 0;
      const projx = x1.x + t * vx;
      const projy = x1.y + t * vy;
      const dx = px - projx;
      const dy = py - projy;
      return Math.sqrt(dx * dx + dy * dy);
    };

    const onMove = (ev: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = (ev.clientX - rect.left) * (canvas.width / rect.width);
      const my = (ev.clientY - rect.top) * (canvas.height / rect.height);
      // Convert back to CSS pixel space used for drawing (dpr scaled)
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const px = mx / dpr;
      const py = my / dpr;
      let nearest: Body | null = null;
      let best = 9999;
      bodyScreenPosRef.current.forEach((p, b) => {
        const dx = p.x - px;
        const dy = p.y - py;
        const d2 = dx * dx + dy * dy;
        if (d2 < best) {
          best = d2;
          nearest = b;
        }
      });
      setHovered(best < 16 * 16 ? nearest : null);

      // aspect hover detection (only when near the aspect symbol midpoint)
      let foundIdx: number | null = null;
      for (let i = 0; i < aspectRenderInfoRef.current.length; i++) {
        const info = aspectRenderInfoRef.current[i];
        const distMid = Math.hypot(px - info.mx, py - info.my);
        if (distMid < 18) {
          foundIdx = i;
          break;
        }
      }
      setHoveredAspectIdx(foundIdx);
    };
    const onLeave = () => { setHovered(null); setHoveredAspectIdx(null); };
    canvas.addEventListener("mousemove", onMove);
    canvas.addEventListener("mouseleave", onLeave);
    return () => {
      canvas.removeEventListener("mousemove", onMove);
      canvas.removeEventListener("mouseleave", onLeave);
    };
  }, [longs, now, offsetDeg, hovered, hoveredAspectIdx, showAspects, foundAspects]);

  return (
    <div className="w-full space-y-3">
      {/* Controls */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="dt">Date/Time (UTC)</Label>
          <Input
            id="dt"
            type="datetime-local"
            value={new Date(
              now.getTime() - now.getTimezoneOffset() * 60 * 1000
            )
              .toISOString()
              .slice(0, 16)}
            onChange={(e) => {
              const v = e.target.value;
              if (v) setNow(new Date(v + "Z"));
            }}
            className="w-[220px]"
          />
        </div>
        <Button
          variant="secondary"
          onClick={() => setNow(new Date())}
        >
          Now
        </Button>
        <div className="flex flex-col gap-1">
          <Label>Orientation</Label>
          <Select
            value={String(offsetDeg)}
            onValueChange={(v) => setOffsetDeg(parseInt(v))}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Orientation" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="90">Aries at Top</SelectItem>
              <SelectItem value="180">Aries at Left</SelectItem>
              <SelectItem value="270">Aries at Bottom</SelectItem>
              <SelectItem value="0">Aries at Right</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button
          variant={showAspects ? "default" : "outline"}
          onClick={() => setShowAspects((v) => !v)}
        >
          {showAspects ? "Hide Aspects" : "Show Aspects"}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2">
          <canvas
            ref={canvasRef}
            className="w-full h-[520px]"
            aria-label="Geocentric zodiac wheel"
          />
          <div className="mt-2 text-center text-xs text-muted-foreground">{now.toUTCString()}</div>
        </div>
        <div className="md:col-span-1">
          <div className="rounded-md border p-3">
            <div className="text-sm font-medium mb-2">Positions</div>
            <ScrollArea className="h-[220px]">
              <div className="space-y-1 pr-2">
                {Array.from(longs.entries()).map(([body, lon]) => (
                  <div
                    key={body}
                    className={`flex items-center justify-between rounded px-2 py-1 ${
                      hovered === body ? "bg-blue-50" : ""
                    }`}
                  >
                    <span className="text-sm">{body}</span>
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {formatLon(lon)}
                    </span>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <div className="my-3 h-px bg-border" />
            <div className="text-sm font-medium mb-2 flex items-center justify-between">
              <span>Aspects</span>
              {(() => {
                const isEqual = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
                // major aspects in energy order
                const major = ["CONJ", "OPP", "SQR", "TRI", "SXT"] as AspectId[];
                const all = ["CONJ", "OPP", "TRI", "SQR", "SXT", "QNX"] as AspectId[];
                let aspectSelectValue: string = "custom";
                if (isEqual(selectedAspects, major)) aspectSelectValue = "major";
                else if (isEqual(selectedAspects, all)) aspectSelectValue = "all";
                else if (selectedAspects.length === 1) aspectSelectValue = selectedAspects[0];
                return (
                  <Select
                    value={aspectSelectValue}
                    onValueChange={(v) => {
                      if (v === "major") {
                        setSelectedAspects(["CONJ", "OPP", "SQR", "TRI", "SXT"]);
                      } else if (v === "all") {
                        setSelectedAspects(["CONJ", "OPP", "TRI", "SQR", "SXT", "QNX"]);
                      } else if (["CONJ", "OPP", "TRI", "SQR", "SXT", "QNX"].includes(v as AspectId)) {
                        setSelectedAspects([v as AspectId]);
                      }
                    }}
                  >
                    <SelectTrigger className="w-[200px]">
                      <SelectValue placeholder="Aspect preset" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="major">Major (energy order)</SelectItem>
                      <SelectGroup>
                        <SelectLabel>Single aspect</SelectLabel>
                        {ASPECTS_BY_ENERGY.map((a) => (
                          <SelectItem key={a.id} value={a.id}>
                            {a.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                );
              })()}
            </div>
            <div className="flex items-center gap-2 mb-2">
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
            <ScrollArea className="h-[240px]">
              <div className="space-y-1 pr-2">
                {foundAspects.length === 0 && (
                  <div className="text-sm text-muted-foreground">No aspects within orbs.</div>
                )}
                {foundAspects.map((fa, idx) => {
                  const asp = ASPECTS.find((a) => a.id === fa.id)!;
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
  );
}


