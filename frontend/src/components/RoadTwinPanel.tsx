import { useMemo, useState } from "react";
import {
  Waves,
  Ban,
  Construction,
  Play,
  ShieldAlert,
  Network,
  Info,
} from "lucide-react";
import type { Road } from "./LiveRoadMap";

type Props = {
  country: string;
  city: string;
  roads: Road[];
  onAffectedRoadsChange: (roadIds: number[]) => void;
};

type Scenario = "Flood event" | "Road closure" | "Road deterioration";
type Intensity = "Low" | "Medium" | "High";

const scenarios: {
  name: Scenario;
  description: string;
  icon: typeof Waves;
}[] = [
  {
    name: "Flood event",
    description: "Simulate potential disruption from flooding.",
    icon: Waves,
  },
  {
    name: "Road closure",
    description: "Simulate selected road-network closures.",
    icon: Ban,
  },
  {
    name: "Road deterioration",
    description: "Estimate network exposure to worsening road conditions.",
    icon: Construction,
  },
];


type GraphEdge = { to: string; roadId: number };

function analyseNetwork(roads: Road[], excludedRoadId?: number) {
  const graph = new Map<string, GraphEdge[]>();

  const addNode = (key: string) => {
    if (!graph.has(key)) graph.set(key, []);
  };

  const nodeKey = (point: [number, number]) =>
    `${point[0].toFixed(5)},${point[1].toFixed(5)}`;

  for (const road of roads) {
    for (let i = 0; i < road.geometry.length - 1; i++) {
      const a = nodeKey(road.geometry[i]);
      const b = nodeKey(road.geometry[i + 1]);

      if (a === b) continue;

      addNode(a);
      addNode(b);

      graph.get(a)!.push({ to: b, roadId: road.id });
      graph.get(b)!.push({ to: a, roadId: road.id });
    }
  }

  const visited = new Set<string>();
  let components = 0;
  let largestComponent = 0;

  for (const start of graph.keys()) {
    if (visited.has(start)) continue;

    components++;
    let size = 0;
    const queue = [start];
    visited.add(start);

    while (queue.length) {
      const current = queue.shift()!;
      size++;

      for (const edge of graph.get(current) ?? []) {
        if (edge.roadId === excludedRoadId || visited.has(edge.to)) continue;
        visited.add(edge.to);
        queue.push(edge.to);
      }
    }

    largestComponent = Math.max(largestComponent, size);
  }

  return { components, largestComponent };
}

function hasAlternativeConnection(road: Road, roads: Road[]) {
  if (road.geometry.length < 2) return false;

  const nodeKey = (point: [number, number]) =>
    `${point[0].toFixed(5)},${point[1].toFixed(5)}`;

  const start = nodeKey(road.geometry[0]);
  const target = nodeKey(road.geometry[road.geometry.length - 1]);

  if (start === target) return false;

  const graph = new Map<string, string[]>();

  for (const item of roads) {
    if (item.id === road.id) continue;

    for (let i = 0; i < item.geometry.length - 1; i++) {
      const a = nodeKey(item.geometry[i]);
      const b = nodeKey(item.geometry[i + 1]);

      if (!graph.has(a)) graph.set(a, []);
      if (!graph.has(b)) graph.set(b, []);

      graph.get(a)!.push(b);
      graph.get(b)!.push(a);
    }
  }

  const visited = new Set([start]);
  const queue = [start];

  while (queue.length) {
    const current = queue.shift()!;

    if (current === target) return true;

    for (const next of graph.get(current) ?? []) {
      if (visited.has(next)) continue;
      visited.add(next);
      queue.push(next);
    }
  }

  return false;
}

export default function RoadTwinPanel({
  country,
  city,
  roads,
  onAffectedRoadsChange,
}: Props) {
  const [scenario, setScenario] = useState<Scenario>("Flood event");
  const [intensity, setIntensity] = useState<Intensity>("Medium");
  const [selectedRoadId, setSelectedRoadId] = useState("");
  const [hasRun, setHasRun] = useState(false);

  const selectedRoad = roads.find(
    (road) => String(road.id) === selectedRoadId
  );

  const networkAnalysis = useMemo(() => {
    const before = analyseNetwork(roads);
    const after = selectedRoad
      ? analyseNetwork(roads, selectedRoad.id)
      : before;

    const alternativeConnection = selectedRoad
      ? hasAlternativeConnection(selectedRoad, roads)
      : false;

    return { before, after, alternativeConnection };
  }, [roads, selectedRoad]);

  return (
    <div className="panel roadtwin-panel">
      <div className="panel-heading">
        <div>
          <h2>RoadTwin · Network Simulation</h2>
          <p>
            Explore hypothetical road disruptions in {city}, {country}.
          </p>
        </div>
        <span className="ai-status">SIMULATION ENGINE</span>
      </div>

      <div className="roadtwin-notice">
        <Info size={16} />
        <span>
          Scenario estimates use illustrative assumptions. They are not live
          hazard forecasts or verified engineering assessments.
        </span>
      </div>

      <div className="roadtwin-section">
        <h3>01 · Select a disruption scenario</h3>
        <div className="roadtwin-scenarios">
          {scenarios.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.name}
                type="button"
                className={`roadtwin-scenario ${
                  scenario === item.name ? "selected" : ""
                }`}
                onClick={() => {
                  setScenario(item.name);
                  setHasRun(false);
                }}
              >
                <Icon size={21} />
                <strong>{item.name}</strong>
                <small>{item.description}</small>
              </button>
            );
          })}
        </div>
      </div>

      <div className="roadtwin-section">
        <h3>02 · Select a target road</h3>
        <p className="roadtwin-empty">
          Road records received: {roads.length}
        </p>
        <select
          value={selectedRoadId}
          onChange={(event) => {
            setSelectedRoadId(event.target.value);
            setHasRun(false);
            onAffectedRoadsChange([]);
          }}
          disabled={roads.length === 0}
          className="roadtwin-road-select"
        >
          <option value="">Choose a road from the loaded network</option>
          {roads.map((road) => (
            <option key={road.id} value={String(road.id)}>
              {road.tags.name || road.tags.highway || "Unnamed road"} · OSM {road.id}
            </option>
          ))}
        </select>
        {roads.length === 0 && (
          <p className="roadtwin-empty">Waiting for road-network data to load.</p>
        )}
      </div>

      <div className="roadtwin-section">
        <h3>03 · Set scenario intensity</h3>
        <div className="roadtwin-intensities">
          {(["Low", "Medium", "High"] as Intensity[]).map((level) => (
            <button
              key={level}
              type="button"
              className={`roadtwin-intensity ${
                intensity === level ? "selected" : ""
              }`}
              onClick={() => {
                setIntensity(level);
                setHasRun(false);
              }}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        className="primary-button roadtwin-run"
        disabled={!selectedRoad}
        onClick={() => {
          if (!selectedRoad) return;
          onAffectedRoadsChange([selectedRoad.id]);
          setHasRun(true);
        }}
      >
        <Play size={15} />
        Run targeted simulation
      </button>

      {hasRun && (
        <div className="roadtwin-results">
          <div className="roadtwin-results-heading">
            <div>
              <span className="roadtwin-kicker">SIMULATION RESULTS</span>
              <h3>{scenario} · {intensity} intensity</h3>
              <p>{city}, {country}</p>
            </div>
            <ShieldAlert size={25} />
          </div>

          {roads.length === 0 ? (
            <p className="roadtwin-empty">
              No road-network segments are loaded. Open the Global road map
              page and wait for the road network to load, then return here.
            </p>
          ) : (
            <>
              <div className="roadtwin-metrics">
                <div>
                  <small>Network segments loaded</small>
                  <strong>{roads.length}</strong>
                </div>
                <div>
                  <small>Selected target road</small>
                  <strong>1</strong>
                </div>
                <div>
                  <small>Other network segments</small>
                  <strong>{Math.max(0, roads.length - 1)}</strong>
                </div>
              </div>

              <div className="roadtwin-target">
                <strong>Highlighted target road</strong>
                <p>
                  {selectedRoad?.tags.name || selectedRoad?.tags.highway || "Unnamed road"}
                  {" · OSM ID "}{selectedRoad?.id}
                </p>
                <span>The selected road is highlighted in red on the map.</span>
              </div>

              <div className="roadtwin-connectivity">
                <h4>Network connectivity analysis</h4>
                <div className="roadtwin-connectivity-grid">
                  <div>
                    <small>Components before closure</small>
                    <strong>{networkAnalysis.before.components}</strong>
                  </div>
                  <div>
                    <small>Components after closure</small>
                    <strong>{networkAnalysis.after.components}</strong>
                  </div>
                  <div>
                    <small>Largest connected group after closure</small>
                    <strong>{networkAnalysis.after.largestComponent}</strong>
                  </div>
                </div>
                <div className="roadtwin-alternative">
                  <strong>Alternative connection between road endpoints</strong>
                  <span className={networkAnalysis.alternativeConnection ? "available" : "unavailable"}>
                    {networkAnalysis.alternativeConnection
                      ? "Found in the loaded road network"
                      : "No alternative connection found in the loaded road network"}
                  </span>
                </div>
              </div>

              <p className="roadtwin-method">
                <Network size={14} />
                This is a user-selected, illustrative disruption scenario.
                Intensity does not calculate a verified geographic hazard
                footprint or predict real-world damage.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
