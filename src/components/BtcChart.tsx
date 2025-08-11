"use client";

import { useEffect, useRef } from "react";

interface TradingViewWidget {
  new (options: Record<string, unknown>): void;
}

declare global {
  interface Window {
    TradingView?: { widget: TradingViewWidget };
  }
}

export default function BtcChart() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let disposed = false;

    function createWidget() {
      if (!window.TradingView || !containerRef.current || disposed) return;
      // Create a unique container for the chart
      const chartContainerId = "tv_btc_chart";
      containerRef.current.id = chartContainerId;

      // Instantiate TradingView Advanced Real-Time Chart
      new window.TradingView.widget({
        autosize: true,
        symbol: "BINANCE:BTCUSDT",
        interval: "60",
        timezone: "Etc/UTC",
        theme: "dark",
        style: "1",
        locale: "en",
        hide_top_toolbar: false,
        allow_symbol_change: true,
        container_id: chartContainerId,
      });
    }

    // If script already loaded
    if (window.TradingView) {
      createWidget();
    } else {
      const script = document.createElement("script");
      script.src = "https://s3.tradingview.com/tv.js";
      script.async = true;
      script.onload = () => createWidget();
      document.body.appendChild(script);
    }

    return () => {
      disposed = true;
      // TradingView widget cleans up on container removal automatically.
      if (containerRef.current) containerRef.current.innerHTML = "";
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="w-full h-[520px] rounded-md overflow-hidden"
      aria-label="Bitcoin chart"
    />
  );
}


