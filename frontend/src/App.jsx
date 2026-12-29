import { useEffect, useState } from "react";
import ErrorBanner from "./components/ErrorBanner";
import Navbar from "./components/Navbar";
import DiagnosticsPage from "./pages/DiagnosticsPage";
import ForecastPage from "./pages/ForecastPage";
import ReplayPage from "./pages/ReplayPage";
import {
  getHealth,
  getMetrics,
  getScenarios,
  predictTraffic,
} from "./services/api";

export default function App() {
  const [activePage, setActivePage] = useState("forecast");
  const [apiOnline, setApiOnline] = useState(false);
  const [metrics, setMetrics] = useState(null);
  const [scenarios, setScenarios] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [bootError, setBootError] = useState("");
  const [forecastError, setForecastError] = useState("");

  // Initial load: health check, metrics metadata, and preset scenarios
  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const [, metricsRes, scenariosRes] = await Promise.all([
          getHealth(),
          getMetrics(),
          getScenarios(),
        ]);
        if (cancelled) return;

        setApiOnline(true);
        setMetrics(metricsRes);
        const list = scenariosRes?.scenarios || [];
        setScenarios(list);

        const defaultIdx =
          list.length > 0
            ? list[0].target_index
            : metricsRes.index_range.min_index;
        setSelectedIndex(defaultIdx);
      } catch (err) {
        if (!cancelled) {
          setApiOnline(false);
          setBootError(
            `Could not reach FastAPI backend (${err.message}). Make sure uvicorn is running on port 8000.`,
          );
        }
      }
    }

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch next-hour prediction whenever selectedIndex changes
  useEffect(() => {
    if (selectedIndex === null) return undefined;
    let cancelled = false;
    setForecastLoading(true);
    setForecastError("");

    predictTraffic({ target_index: selectedIndex })
      .then((res) => {
        if (!cancelled) setForecast(res);
      })
      .catch((err) => {
        if (!cancelled) setForecastError(err.message);
      })
      .finally(() => {
        if (!cancelled) setForecastLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedIndex]);

  const handleInspectFromReplay = (idx) => {
    setSelectedIndex(idx);
    setActivePage("forecast");
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(34,211,238,0.08),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(99,102,241,0.08),_transparent_50%)]" />

      <div className="relative z-10 flex min-h-screen flex-col">
        <Navbar
          activePage={activePage}
          onChangePage={setActivePage}
          apiOnline={apiOnline}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 space-y-6">
          <ErrorBanner message={bootError} />

          {activePage === "forecast" && (
            <ForecastPage
              metrics={metrics}
              scenarios={scenarios}
              selectedIndex={selectedIndex}
              onSelectIndex={setSelectedIndex}
              forecast={forecast}
              loading={forecastLoading}
              error={forecastError}
            />
          )}

          {activePage === "replay" && (
            <ReplayPage
              metrics={metrics}
              onInspectIndex={handleInspectFromReplay}
            />
          )}

          {activePage === "diagnostics" && (
            <DiagnosticsPage metrics={metrics} />
          )}
        </main>
      </div>
    </div>
  );
}
