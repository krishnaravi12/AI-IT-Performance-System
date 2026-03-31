import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import { useState, useEffect } from "react";
import { getLiveData } from "./api";

import Overview from "./pages/Overview";
import CPU from "./pages/CPU";
import Memory from "./pages/Memory";
import Disk from "./pages/Disk";
import Network from "./pages/Network";
import XAI from "./pages/XAI";
import Correlation from "./pages/Correlation";
import Anomaly from "./pages/Anomaly";
import Forecast from "./pages/Forecast";
import Drift from "./pages/Drift";

function App() {
  const [data, setData]       = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [range, setRange] = useState(
    () => {
      const savedRange = localStorage.getItem("selectedRange");
      if (savedRange === "24h") return "1d";
      return savedRange || "1h";
    }
  );

  const handleRangeChange = (newRange) => {
    localStorage.setItem("selectedRange", newRange);
    setRange(newRange);
  };

  const fetchData = async (r) => {
    try {
      setRefreshing(true);
      const res = await getLiveData(r);
      setData(res.data);
    } catch (err) {
      console.error("Fetch error:", err);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData(range);

    if (range === "live") {
      const interval = setInterval(() => fetchData("live"), 5000);
      return () => clearInterval(interval);
    }
  }, [range]); // eslint-disable-line react-hooks/exhaustive-deps

  const pageProps = { data, setData, range, setRange: handleRangeChange, refreshing, fetchData };

  return (
    <BrowserRouter>
      <nav className="nav">
        <Link to="/">OVERVIEW</Link>
        <Link to="/cpu">CPU</Link>
        <Link to="/memory">MEMORY</Link>
        <Link to="/disk">DISK</Link>
        <Link to="/network">NETWORK</Link>
        <Link to="/anomaly">ANOMALY</Link>
        <Link to="/drift">DRIFT</Link>
        <Link to="/correlation">CORRELATION</Link>
        <Link to="/forecast">FORECAST</Link>
        <Link to="/xai">XAI</Link>

        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "8px" }}>
          {range === "live" && (
            <span style={{
              display: "inline-block", width: "8px", height: "8px",
              borderRadius: "50%", background: "#22c55e",
              boxShadow: "0 0 6px #22c55e", animation: "pulse 1.5s infinite"
            }} />
          )}
          <select
            id="global-range-select"
            value={range}
            onChange={(e) => handleRangeChange(e.target.value)}
            style={{
              padding: "6px 12px",
              borderRadius: "8px",
              background: "rgba(239,246,255,0.95)",
              color: "#0f172a",
              border: "1px solid rgba(96,165,250,0.35)",
              cursor: "pointer",
              fontSize: "13px",
              backdropFilter: "blur(4px)",
            }}
          >
            <option value="live"  style={{ background: "#eff6ff", color: "#0f172a" }}>Live</option>
            <option value="1h"    style={{ background: "#eff6ff", color: "#0f172a" }}>Last 1 Hour</option>
            <option value="1d"    style={{ background: "#eff6ff", color: "#0f172a" }}>Last 1 Day</option>
            <option value="2d"    style={{ background: "#eff6ff", color: "#0f172a" }}>Last 2 Days</option>
            <option value="7d"    style={{ background: "#eff6ff", color: "#0f172a" }}>Last 7 Days</option>
            <option value="30d"   style={{ background: "#eff6ff", color: "#0f172a" }}>Last 30 Days</option>
          </select>
          {refreshing && (
            <span style={{ color: "#475569", fontSize: "12px" }}>Refreshing</span>
          )}
        </div>
      </nav>

      <Routes>
        <Route path="/"           element={<Overview    {...pageProps} />} />
        <Route path="/cpu"        element={<CPU         {...pageProps} />} />
        <Route path="/memory"     element={<Memory      {...pageProps} />} />
        <Route path="/disk"       element={<Disk        {...pageProps} />} />
        <Route path="/network"    element={<Network     {...pageProps} />} />
        <Route path="/anomaly"    element={<Anomaly     {...pageProps} />} />
        <Route path="/drift"      element={<Drift       {...pageProps} />} />
        <Route path="/correlation" element={<Correlation {...pageProps} />} />
        <Route path="/forecast"   element={<Forecast    {...pageProps} />} />
        <Route path="/xai"        element={<XAI         {...pageProps} />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
