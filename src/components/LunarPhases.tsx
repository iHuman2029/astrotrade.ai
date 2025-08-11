"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { calculateLunarPhase, getLunarPhaseEmoji, getFinancialImpact, getLunarAspects, type LunarPhaseData } from "@/utils/lunarCalculations";



// Reference data for the phases tab display
const lunarPhaseNames = [
  "New Moon",
  "Waxing Crescent", 
  "First Quarter",
  "Waxing Gibbous",
  "Full Moon",
  "Waning Gibbous",
  "Last Quarter",
  "Waning Crescent"
];

export default function LunarPhases() {
  const [currentLunarData, setCurrentLunarData] = useState<LunarPhaseData | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [lunarAspects, setLunarAspects] = useState<ReturnType<typeof getLunarAspects>>([]);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentTime(now);
      const lunarData = calculateLunarPhase(now);
      setCurrentLunarData(lunarData);
      setLunarAspects(getLunarAspects(now));
    }, 1000);

    // Initial calculation
    const lunarData = calculateLunarPhase();
    setCurrentLunarData(lunarData);
    setLunarAspects(getLunarAspects());

    return () => clearInterval(timer);
  }, []);

  const getStrengthColor = (strength: string) => {
    switch (strength) {
      case "strong": return "bg-red-500 hover:bg-red-600";
      case "moderate": return "bg-yellow-500 hover:bg-yellow-600";
      case "weak": return "bg-green-500 hover:bg-green-600";
      default: return "bg-gray-500 hover:bg-gray-600";
    }
  };

  return (
    <div className="space-y-6">
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="phases">Lunar Phases</TabsTrigger>
          <TabsTrigger value="aspects">Lunar Aspects</TabsTrigger>
          <TabsTrigger value="visualization">3D Visualization</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="text-2xl">🌙</span>
                Current Lunar Phase: {currentLunarData?.phaseName || "Loading..."}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {currentLunarData ? (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <h3 className="font-semibold">Phase Details</h3>
                      <p><strong>Phase:</strong> {(currentLunarData.phase * 100).toFixed(1)}%</p>
                      <p><strong>Illumination:</strong> {currentLunarData.illumination.toFixed(1)}%</p>
                      <p><strong>Angle:</strong> {currentLunarData.phaseAngle.toFixed(1)}°</p>
                      <p><strong>Days Since New Moon:</strong> {currentLunarData.daysSinceNewMoon.toFixed(1)}</p>
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-semibold">Financial Impact</h3>
                      <p className="text-sm text-muted-foreground">{getFinancialImpact(currentLunarData.phase)}</p>
                    </div>
                  </div>
                  
                  <Separator />
                  
                  <div className="text-center">
                    <div className="text-6xl mb-2">
                      {getLunarPhaseEmoji(currentLunarData.phase)}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Current Time: {currentTime.toLocaleTimeString()}
                    </p>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                    <div className="text-center p-3 bg-blue-50 rounded-lg">
                      <p className="text-sm font-medium">Next New Moon</p>
                      <p className="text-xs text-muted-foreground">
                        {currentLunarData.nextNewMoon.toLocaleDateString()}
                      </p>
                    </div>
                    <div className="text-center p-3 bg-purple-50 rounded-lg">
                      <p className="text-sm font-medium">Next Full Moon</p>
                      <p className="text-xs text-muted-foreground">
                        {currentLunarData.nextFullMoon.toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center py-8">
                  <div className="text-4xl mb-2">🌙</div>
                  <p>Calculating lunar phase...</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="phases" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {lunarPhaseNames.map((phaseName, index) => {
              const phase = index * 0.125; // 0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875
              const illumination = Math.abs(Math.sin(phase * 2 * Math.PI)) * 100;
              const isCurrentPhase = currentLunarData?.phaseName === phaseName;
              
              return (
                <Card key={index} className={`${isCurrentPhase ? 'ring-2 ring-blue-500' : ''}`}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">{phaseName}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="text-center text-2xl mb-2">
                      {getLunarPhaseEmoji(phase)}
                    </div>
                    <p className="text-xs">{illumination.toFixed(0)}% illuminated</p>
                    <p className="text-xs text-muted-foreground">{getFinancialImpact(phase)}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="aspects" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Lunar Aspects & Financial Implications</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {lunarAspects.length > 0 ? (
                  lunarAspects.map((aspect, index) => (
                    <div key={index} className="border rounded-lg p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">
                            {aspect.planet === "Sun" && "☀️"}
                            {aspect.planet === "Mercury" && "☿"}
                            {aspect.planet === "Venus" && "♀"}
                            {aspect.planet === "Mars" && "♂"}
                            {aspect.planet === "Jupiter" && "♃"}
                            {aspect.planet === "Saturn" && "♄"}
                          </span>
                          <span className="font-semibold">{aspect.planet}</span>
                          <span className="text-muted-foreground">{aspect.aspect}</span>
                        </div>
                        <Badge className={getStrengthColor(aspect.strength)}>
                          {aspect.strength.toUpperCase()}
                        </Badge>
                      </div>
                      <p className="text-sm font-medium">{aspect.significance}</p>
                      <p className="text-sm text-muted-foreground">{aspect.financialImplication}</p>
                      <p className="text-xs text-muted-foreground">
                        <strong>Orb:</strong> {aspect.orb.toFixed(1)}°
                      </p>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <p>No significant lunar aspects at this time</p>
                    <p className="text-sm">Check back during New Moon, Full Moon, or Quarter phases</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="visualization" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>3D Solar System Visualization</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="text-center p-8 bg-gradient-to-br from-blue-900 to-purple-900 rounded-lg relative overflow-hidden">
                  {/* Background Stars */}
                  <div className="absolute inset-0">
                    {[...Array(20)].map((_, i) => (
                      <div
                        key={i}
                        className="absolute w-1 h-1 bg-white rounded-full animate-pulse"
                        style={{
                          left: `${Math.random() * 100}%`,
                          top: `${Math.random() * 100}%`,
                          animationDelay: `${Math.random() * 3}s`,
                          animationDuration: `${2 + Math.random() * 3}s`
                        }}
                      />
                    ))}
                  </div>
                  
                  <div className="relative w-80 h-80 mx-auto">
                    {/* Sun - Center */}
                    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                      <div className="w-16 h-16 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full shadow-lg shadow-yellow-400/50 animate-pulse"></div>
                      <div className="text-center text-white text-sm mt-2 font-semibold">☀️ Sun</div>
                    </div>
                    
                    {/* Earth Orbit Path with Zodiac Months */}
                    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                      <div className="w-56 h-56 border border-blue-400/30 rounded-full"></div>
                      
                      {/* Zodiac Months around the orbit */}
                      {[
                        { month: "Jan", sign: "♑", angle: 0, color: "text-blue-300" },
                        { month: "Feb", sign: "♒", angle: 30, color: "text-blue-300" },
                        { month: "Mar", sign: "♓", angle: 60, color: "text-blue-300" },
                        { month: "Apr", sign: "♈", angle: 90, color: "text-green-300" },
                        { month: "May", sign: "♉", angle: 120, color: "text-green-300" },
                        { month: "Jun", sign: "♊", angle: 150, color: "text-green-300" },
                        { month: "Jul", sign: "♋", angle: 180, color: "text-yellow-300" },
                        { month: "Aug", sign: "♌", angle: 210, color: "text-yellow-300" },
                        { month: "Sep", sign: "♍", angle: 240, color: "text-yellow-300" },
                        { month: "Oct", sign: "♎", angle: 270, color: "text-orange-300" },
                        { month: "Nov", sign: "♏", angle: 300, color: "text-orange-300" },
                        { month: "Dec", sign: "♐", angle: 330, color: "text-orange-300" }
                      ].map((item, index) => (
                        <div
                          key={index}
                          className={`absolute text-xs font-medium ${item.color}`}
                          style={{
                            left: '50%',
                            top: '50%',
                            transform: `translate(-50%, -50%) rotate(${item.angle}deg) translateY(-112px) rotate(-${item.angle}deg)`
                          }}
                        >
                          <div className="text-center">
                            <div className="text-lg">{item.sign}</div>
                            <div className="text-xs">{item.month}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                    
                    {/* Earth - Orbiting around Sun */}
                    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                      <div 
                        className="w-8 h-8 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full shadow-lg shadow-blue-500/50 absolute"
                        style={{
                          transform: 'translate(-16px, -16px)',
                          animation: 'earthOrbit 60s linear infinite'
                        }}
                      >
                        <div className="w-full h-full bg-green-400 rounded-full opacity-30"></div>
                        {/* Earth's atmosphere glow */}
                        <div className="absolute inset-0 w-full h-full bg-blue-300 rounded-full opacity-20 blur-sm"></div>
                      </div>
                      <div 
                        className="text-center text-white text-xs mt-2 font-medium absolute"
                        style={{
                          transform: 'translate(-16px, 20px)',
                          animation: 'earthOrbit 60s linear infinite'
                        }}
                      >
                        🌍 Earth
                      </div>
                    </div>
                    
                    {/* Moon Orbit Path around Earth */}
                    <div 
                      className="absolute border border-gray-400/50 rounded-full shadow-lg shadow-gray-400/20"
                      style={{
                        width: '24px',
                        height: '24px',
                        transform: 'translate(-12px, -12px)',
                        animation: 'earthOrbit 60s linear infinite'
                      }}
                    ></div>
                    
                    {/* Moon - Orbiting around Earth */}
                    <div 
                      className="absolute w-5 h-5 bg-gradient-to-br from-gray-200 to-gray-400 rounded-full shadow-lg shadow-gray-300/50"
                      style={{
                        transform: 'translate(-10px, -10px)',
                        animation: 'moonOrbit 8s linear infinite'
                      }}
                    >
                      {/* Moon's current phase visualization */}
                      <div 
                        className="w-full h-full rounded-full overflow-hidden"
                        style={{
                          background: `conic-gradient(from 0deg, 
                            ${currentLunarData && currentLunarData.phase < 0.5 ? '#333' : 'transparent'} 0deg, 
                            ${currentLunarData && currentLunarData.phase < 0.5 ? '#333' : 'transparent'} ${currentLunarData ? (currentLunarData.illumination / 100) * 180 : 0}deg, 
                            transparent ${currentLunarData ? (currentLunarData.illumination / 100) * 180 : 0}deg, 
                            transparent 180deg
                          )`
                        }}
                      ></div>
                      {/* Moon's glow effect */}
                      <div className="absolute inset-0 w-full h-full bg-gray-200 rounded-full opacity-30 blur-sm"></div>
                    </div>
                    
                    {/* Moon Label */}
                    <div 
                      className="text-center text-white text-xs mt-2 font-medium absolute"
                      style={{
                        transform: 'translate(-10px, 20px)',
                        animation: 'moonOrbit 8s linear infinite'
                      }}
                    >
                      🌙 Moon
                    </div>
                  </div>
                  
                  {/* CSS Animations */}
                  <style jsx>{`
                    @keyframes earthOrbit {
                      from { transform: translate(-16px, -16px) rotate(0deg) translateX(112px) rotate(0deg); }
                      to { transform: translate(-16px, -16px) rotate(360deg) translateX(112px) rotate(-360deg); }
                    }
                    
                    @keyframes moonOrbit {
                      from { transform: translate(-10px, -10px) rotate(0deg) translateX(12px) rotate(0deg); }
                      to { transform: translate(-10px, -10px) rotate(360deg) translateX(12px) rotate(-360deg); }
                    }
                  `}</style>
                  
                  <div className="mt-6 text-white text-sm space-y-2">
                    <p><strong>Current Phase:</strong> {currentLunarData?.phaseName || "Loading..."}</p>
                    <p><strong>Illumination:</strong> {currentLunarData?.illumination.toFixed(1) || "0"}%</p>
                    <p><strong>Phase Angle:</strong> {currentLunarData?.phaseAngle.toFixed(1) || "0"}°</p>
                    <p><strong>Financial Impact:</strong> {currentLunarData ? getFinancialImpact(currentLunarData.phase) : "Loading..."}</p>
                  </div>
                  
                  {/* Orbital Information */}
                  <div className="mt-4 p-3 bg-black/20 rounded-lg">
                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <p className="font-semibold text-blue-300">🌍 Earth Orbit</p>
                        <p className="text-gray-300">Period: ~365.25 days</p>
                        <p className="text-gray-300">Distance: ~150M km</p>
                        <p className="text-gray-300">Speed: 60s per year</p>
                      </div>
                      <div>
                        <p className="font-semibold text-gray-300">🌙 Moon Orbit</p>
                        <p className="text-gray-300">Period: ~27.3 days</p>
                        <p className="text-gray-300">Distance: ~384K km</p>
                        <p className="text-gray-300">Speed: 8s per month</p>
                      </div>
                    </div>
                  </div>
                  
                  {/* Visualization Legend */}
                  <div className="mt-3 p-2 bg-black/10 rounded text-xs text-gray-300">
                    <p className="font-semibold mb-1">Visualization Guide:</p>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>☀️ Sun: Central star (pulsing)</div>
                      <div>🌍 Earth: Blue planet orbiting Sun</div>
                      <div>🌙 Moon: Gray satellite orbiting Earth</div>
                      <div>💫 Orbits: Blue & gray paths</div>
                      <div>♈♉♊: Zodiac signs around orbit</div>
                      <div>📅 Months: Jan-Dec around Earth&apos;s path</div>
                    </div>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm">Market Correlation</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground">
                        Lunar phases have been correlated with market cycles, with Full Moons often 
                        coinciding with market peaks and New Moons with market bottoms.
                      </p>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm">Trading Strategy</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground">
                        Use lunar phases to time market entries and exits, with New Moon periods 
                        ideal for accumulation and Full Moon periods for distribution.
                      </p>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
