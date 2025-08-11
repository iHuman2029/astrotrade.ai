"use client";

import dynamic from "next/dynamic";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import AspectInsights from "@/components/AspectInsights";
import dynamicImport from "next/dynamic";

const AspectChart = dynamic(() => import("@/components/AspectChart"), { ssr: false });

const BtcChart = dynamic(() => import("@/components/BtcChart"), { ssr: false });
const ZodiacWheel = dynamic(() => import("@/components/ZodiacWheel"), { ssr: false });
const BitcoinCompositeWheel = dynamic(() => import("@/components/BitcoinCompositeWheel"), { ssr: false });
const LunarPhases = dynamic(() => import("@/components/LunarPhases"), { ssr: false });

export default function Home() {
  return (
    <div className="min-h-screen p-6 sm:p-10">
      <div className="mx-auto w-full max-w-6xl space-y-6">
        <h1 className="text-2xl font-semibold">AstroTrade</h1>
        <Separator />
        <Tabs defaultValue="btc" className="w-full">
          <TabsList>
            <TabsTrigger value="btc">BTC Chart</TabsTrigger>
            <TabsTrigger value="astro">Zodiac Wheel</TabsTrigger>
            <TabsTrigger value="insights">Insights</TabsTrigger>
            <TabsTrigger value="aspect-chart">Aspect Chart</TabsTrigger>
            <TabsTrigger value="btc-composite">BTC Composite Wheel</TabsTrigger>
            <TabsTrigger value="lunar-phases">Lunar Phases</TabsTrigger>
          </TabsList>
          <TabsContent value="btc" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Bitcoin / USD</CardTitle>
              </CardHeader>
              <CardContent>
                <BtcChart />
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="astro" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Geocentric Zodiac Wheel</CardTitle>
              </CardHeader>
              <CardContent>
                <ZodiacWheel />
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="btc-composite" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Bitcoin Natal + Current Day Composite Wheel</CardTitle>
              </CardHeader>
              <CardContent>
                <BitcoinCompositeWheel />
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="insights" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Financial Astrology Insights</CardTitle>
              </CardHeader>
              <CardContent>
                <AspectInsights />
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="aspect-chart" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>TradingView-like Aspect Chart (Chart.js)</CardTitle>
              </CardHeader>
              <CardContent>
                <AspectChart />
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="lunar-phases" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Lunar Phases & Financial Astrology</CardTitle>
              </CardHeader>
              <CardContent>
                <LunarPhases />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
