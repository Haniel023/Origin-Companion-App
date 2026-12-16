import {useQuery} from "@tanstack/react-query";

import {
  Orbit,
  Activity,
  Server,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
} from "lucide-react";

import { getServerHealth } from "./services/api";
import "./App.css";

function App(){
  const{
    data,
    isPending,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey:["server-health"],
    queryFn: getServerHealth,
  });

  return (
    <main className="initialization-screen">
      <div className="background-glow"/>

      <section className="initialization-card">
        <div className="brand-icon">
          <Orbit size={48} strokeWidth={1.4}/>
        </div>

        <p className="eyebrow">
          PERSONAL TENNO NAVIGATION SYSTEM
        </p>

        <h1>ORIGIN COMPANION</h1>

        <p className="subtitle">
          Your journey. Your progression.
          Your guide to the Origin System.''
        </p>

        <div className="system-divider"/>

        <div className="system-heading">
          <Activity size={16}/>
          <span>SYSTEM INITIALIZATION</span>
        </div>

        <div className="status-row">
          <div className="status-label">
            <CheckCircle2 size={18}/>
            <span>Frontend</span>
          </div>

          <span className="status online">
            ONLINE
          </span>
        </div>

        <div className="status-row">
          <div className="status-label">
            <Server size={18}/>
            <span>Backend API</span>
          </div>

          {isPending ? (
            <span className="status pending">
              CONNECTING
            </span>
          ) : isError ? (
            <span className="status offline">
              OFFLINE
            </span>
          ) : (
            <span className="status online">
              ONLINE
            </span>
          )}
        </div>

        <div className="status-row">
          <div className="status-label">
            <Activity size={18}/>
            <span>API Version</span>
          </div>

          <span className="version">
            {data?.version ?? "-"}
          </span>
        </div>

        {isError && (
          <div className="error-message">
            <AlertCircle size={18}/>
            Unable to connect to the backend.
          </div>
        )}

        {data && !isError && (
          <div className="success-message">
            <CheckCircle2 size={18}/>
            All initial systems operational.
          </div>
        )}

        <button
          className="refresh-button"
          disabled={isFetching}
          onClick={() => refetch()}>
            {isFetching ? (
              <LoaderCircle
                size={16}
                className="spin"/>
            ) : (
              <RefreshCw size={16}/>
            )}

            {isFetching
              ? "Checking systems..."
              : "Check system status"}
          </button>

          <footer className="initialization-footer">
            DEVELOPMENT BUILD · PHASE 1.1
          </footer>
      </section>
    </main>
  );
}

export default App;