import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Polyline,
  Popup,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

export type Road = {
  id: number;
  geometry: [number, number][];
  tags: Record<string, string>;
};

type LiveRoadMapProps = {
  country?: string;
  city?: string;
  center?: [number, number];
  onRoadsLoaded?: (roads: Road[]) => void;
  highlightedRoadIds?: number[];
};

type OSMResponse = {
  elements?: {
    type: string;
    id: number;
    geometry?: { lat: number; lon: number }[];
    tags?: Record<string, string>;
  }[];
  osm3s?: {
    timestamp_osm_base?: string;
  };
};

const regionByCountry: Record<string, string> = {
  Pakistan: "/api-as",
  India: "/api-as",
  China: "/api-as",
  Japan: "/api-as",
  Singapore: "/api-as",
  Malaysia: "/api-as",
  Indonesia: "/api-as",
  "South Korea": "/api-as",
  UAE: "/api-as",
  "Saudi Arabia": "/api-as",
  Qatar: "/api-as",
  Oman: "/api-as",

  "United States": "/api-na",
  Canada: "/api-na",
  Mexico: "/api-na",

  Brazil: "/api-sa",
  Argentina: "/api-sa",
  Chile: "/api-sa",
  Colombia: "/api-sa",

  "United Kingdom": "/api",
  Germany: "/api",
  France: "/api",
  Italy: "/api",
  Spain: "/api",
  Netherlands: "/api",

  "South Africa": "/api-af",
  Egypt: "/api-af",
  Nigeria: "/api-af",
  Kenya: "/api-af",
  Morocco: "/api-af",

  Australia: "/api-oc",
  "New Zealand": "/api-oc",
};

function MapController({ center }: { center: [number, number] }) {
  const map = useMap();

  useEffect(() => {
    map.setView(center, 14, { animate: true });
    const timer = setTimeout(() => map.invalidateSize(), 200);
    return () => clearTimeout(timer);
  }, [map, center]);

  return null;
}

function TrafficPane() {
  const map = useMap();

  useEffect(() => {
    const pane = map.getPane("trafficPane") ?? map.createPane("trafficPane");
    pane.style.zIndex = "450";
    pane.style.pointerEvents = "none";
  }, [map]);

  return null;
}

function calculateLength(points: [number, number][]) {
  let metres = 0;
  const radius = 6371000;

  for (let i = 1; i < points.length; i++) {
    const toRadians = (value: number) => (value * Math.PI) / 180;
    const [lat1, lon1] = points[i - 1];
    const [lat2, lon2] = points[i];

    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRadians(lat1)) *
        Math.cos(toRadians(lat2)) *
        Math.sin(dLon / 2) ** 2;

    metres += 2 * radius * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  return metres >= 1000
    ? `${(metres / 1000).toFixed(2)} km`
    : `${Math.round(metres)} m`;
}

export default function LiveRoadMap({
  country = "Pakistan",
  city = "Hyderabad",
  center = [25.396, 68.3578],
  onRoadsLoaded,
  highlightedRoadIds = [],
}: LiveRoadMapProps) {
  const [roads, setRoads] = useState<Road[]>([]);
  const [selectedRoad, setSelectedRoad] = useState<Road | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dataTimestamp, setDataTimestamp] = useState("");
  const [showRoadNetwork, setShowRoadNetwork] = useState(true);
  const [showTraffic, setShowTraffic] = useState(true);
  const [layersExpanded, setLayersExpanded] = useState(false);
  const trafficAvailable = country !== "Pakistan";

  const tomtomKey = import.meta.env.VITE_TOMTOM_API_KEY ?? "";
  const trafficUrl =
    `https://api.tomtom.com/maps/orbis/traffic/flow/raster/tile/{z}/{x}/{y}` +
    `?apiVersion=2&style=light&tileSize=256&key=${encodeURIComponent(tomtomKey)}`;

  useEffect(() => {
    const controller = new AbortController();

    async function loadRoads() {
      setLoading(true);
      setError("");
      setRoads([]);
      onRoadsLoaded?.([]);
      setSelectedRoad(null);
      setDataTimestamp("");

      const region = regionByCountry[country];

      if (region === undefined) {
        setError("No regional road-data endpoint configured for this country.");
        setLoading(false);
        return;
      }

      const params = new URLSearchParams({
        region,
        lat: String(center[0]),
        lon: String(center[1]),
      });

      try {
        const response = await fetch(`/api/roads?${params.toString()}`, {
          signal: controller.signal,
        });

        const resultText = await response.text();

        if (!response.ok) {
          let detail = `Road-data server returned HTTP ${response.status}`;
          try {
            const errorData = JSON.parse(resultText);
            detail = errorData.detail || detail;
          } catch {
            // Keep the readable fallback error.
          }
          throw new Error(detail);
        }

        let result: OSMResponse;
        try {
          result = JSON.parse(resultText) as OSMResponse;
        } catch {
          throw new Error("ROADNEX backend returned an invalid road-data response.");
        }

        if (!Array.isArray(result.elements)) {
          throw new Error("ROADNEX backend returned an unexpected road-data format.");
        }

        const mappedRoads: Road[] = (result.elements ?? [])
          .filter(
            (element) =>
              element.type === "way" &&
              element.geometry &&
              element.geometry.length > 1
          )
          .map((element) => ({
            id: element.id,
            geometry: (element.geometry ?? []).map(
              (point) => [point.lat, point.lon] as [number, number]
            ),
            tags: element.tags ?? {},
          }));

        setRoads(mappedRoads);
        onRoadsLoaded?.(mappedRoads);
        setDataTimestamp(result.osm3s?.timestamp_osm_base ?? "");
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to retrieve road network data."
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadRoads();
    return () => controller.abort();
  }, [country, city, center, onRoadsLoaded]);

  const selectedTags = selectedRoad?.tags ?? {};

  return (
    <div className="road-map" style={{ position: "relative" }}>
      <MapContainer
        center={center}
        zoom={14}
        scrollWheelZoom
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution="Tiles &copy; Esri"
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
          maxZoom={20}
        />

        <MapController center={center} />
        <TrafficPane />

        {showTraffic && tomtomKey && trafficAvailable && (
          <TileLayer
            pane="trafficPane"
            url={trafficUrl}
            opacity={0.9}
            maxZoom={22}
            attribution="Traffic data &copy; TomTom"
          />
        )}

        {showRoadNetwork && roads.map((road) => (
          <Polyline
            key={road.id}
            positions={road.geometry}
            pathOptions={{
              color: highlightedRoadIds.includes(road.id)
                ? "#ff3030"
                : selectedRoad?.id === road.id
                  ? "#f4c66a"
                  : "#25a9bd",
              weight: highlightedRoadIds.includes(road.id)
                ? 7
                : selectedRoad?.id === road.id ? 6 : 3,
              opacity: highlightedRoadIds.includes(road.id)
                ? 1
                : selectedRoad?.id === road.id ? 1 : 0.78,
            }}
            eventHandlers={{
              click: () => setSelectedRoad(road),
            }}
          >
            <Popup>
              <strong>{road.tags.name || "Unnamed road"}</strong>
              <br />
              Road type: {road.tags.highway || "Not mapped"}
              <br />
              OSM Way: {road.id}
              <br />
              <small>OpenStreetMap geographic data</small>
            </Popup>
          </Polyline>
        ))}
      </MapContainer>

      <div
        className="road-map-layers"
        style={{
          position: "absolute",
          bottom: 12,
          right: 12,
          zIndex: 1000,
          width: "min(230px, 65%)",
          padding: 11,
          borderRadius: 8,
          background: "#102235ee",
          border: "1px solid #315168",
          color: "#e8f3fa",
          fontSize: 10,
          boxShadow: "0 5px 20px #0005",
        }}
      >
        <button
          type="button"
          className="road-map-layers-toggle"
          onClick={() => setLayersExpanded(value => !value)}
          aria-expanded={layersExpanded}
        >
          MAP LAYERS {layersExpanded ? "▲" : "▼"}
        </button>

        <div className={`road-map-layer-content ${layersExpanded ? "expanded" : ""}`}>
        <div style={{ display: "flex", gap: 6, marginTop: 9 }}>
          <button
            onClick={() => setShowRoadNetwork((value) => !value)}
            style={{
              flex: 1,
              padding: "7px 5px",
              borderRadius: 5,
              border: "1px solid #426176",
              background: showRoadNetwork ? "#17465a" : "#263343",
              color: showRoadNetwork ? "#8ce8f0" : "#aebed0",
              cursor: "pointer",
              fontSize: 10,
            }}
          >
            {showRoadNetwork ? "✓ Roads" : "Roads off"}
          </button>

          <button
            disabled={!trafficAvailable}
            onClick={() => setShowTraffic((value) => !value)}
            style={{
              flex: 1,
              padding: "7px 5px",
              borderRadius: 5,
              border: "1px solid #426176",
              background: showTraffic ? "#17465a" : "#263343",
              color: showTraffic ? "#8ce8f0" : "#aebed0",
              cursor: "pointer",
              fontSize: 10,
            }}
          >
            {!trafficAvailable ? "Traffic unavailable" : showTraffic ? "✓ Traffic" : "Traffic off"}
          </button>
        </div>

        {showTraffic && trafficAvailable && (
          <div style={{ marginTop: 10, lineHeight: 1.9 }}>
            <strong>Traffic flow legend</strong>
            {[
              ["#ad0000", "Very severe"],
              ["#fb2d09", "Severe"],
              ["#ffc105", "Moderate"],
              ["#2ae57b", "Flowing"],
            ].map(([color, label]) => (
              <div key={label} style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <span
                  style={{
                    width: 17,
                    height: 5,
                    borderRadius: 3,
                    background: color,
                    display: "inline-block",
                  }}
                />
                <span>{label}</span>
              </div>
            ))}
            <div style={{ color: "#9eb4c7", marginTop: 5 }}>
              Grey / blank: no traffic observation displayed
            </div>
          </div>
        )}

        {showTraffic && !trafficAvailable && (
          <div style={{ color: "#f4c66a", marginTop: 10, lineHeight: 1.6 }}>
            Live traffic data is currently unavailable for Pakistan.
            The road network remains visible; no traffic conditions are being assumed.
          </div>
        )}

        {!tomtomKey && trafficAvailable && (
          <div style={{ color: "#f4c66a", marginTop: 8 }}>
            TomTom key not found. Check frontend/.env.local
          </div>
        )}

        <div style={{ color: "#8da9bb", marginTop: 7 }}>
          Traffic source: {trafficAvailable ? "TomTom Orbis" : "Unavailable for this market"}
        </div>
        </div>
      </div>

      <div
        className="road-map-network"
        style={{
          position: "absolute",
          top: 12,
          left: 12,
          zIndex: 1000,
          background: "#102235ee",
          color: "#e8f3fa",
          padding: "9px 12px",
          border: "1px solid #315168",
          borderRadius: 7,
          fontSize: 11,
          pointerEvents: "none",
        }}
      >
        <strong>ROAD NETWORK · {city.toUpperCase()}</strong>
        <div style={{ marginTop: 4, color: loading ? "#f4c66a" : "#65d6b0" }}>
          {loading
            ? "Retrieving OpenStreetMap roads..."
            : error
              ? "Road data unavailable"
              : `${roads.length} mapped road segments`}
        </div>
        {dataTimestamp && (
          <div style={{ marginTop: 3, color: "#9eb4c7", fontSize: 9 }}>
            OSM snapshot: {dataTimestamp}
          </div>
        )}
      </div>

      {error && (
        <div
          style={{
            position: "absolute",
            bottom: 12,
            left: 12,
            right: 12,
            zIndex: 1000,
            padding: 10,
            background: "#482b2b",
            color: "#ffe0df",
            borderRadius: 6,
            fontSize: 11,
          }}
        >
          {error}
        </div>
      )}

      {selectedRoad && (
        <div
          style={{
            position: "absolute",
            top: 12,
            right: 12,
            zIndex: 1000,
            width: "min(245px, 48%)",
            maxHeight: "75%",
            overflowY: "auto",
            padding: 12,
            borderRadius: 8,
            background: "#101f30f2",
            border: "1px solid #3c6074",
            color: "#e8f3fa",
            fontSize: 10,
            boxShadow: "0 5px 20px #0006",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <strong style={{ color: "#66d5df", fontSize: 12 }}>
              RoadDNA Profile
            </strong>
            <button
              onClick={() => setSelectedRoad(null)}
              style={{
                background: "transparent",
                border: 0,
                color: "#b8c9d8",
                cursor: "pointer",
              }}
            >
              ✕
            </button>
          </div>

          <h3 style={{ fontSize: 13, margin: "10px 0" }}>
            {selectedTags.name || "Unnamed road"}
          </h3>

          <div style={{ lineHeight: 2 }}>
            <div>Road ID: OSM-WAY-{selectedRoad.id}</div>
            <div>Classification: {selectedTags.highway || "Unknown"}</div>
            <div>Surface: {selectedTags.surface || "Not mapped"}</div>
            <div>Lanes: {selectedTags.lanes || "Not mapped"}</div>
            <div>Speed limit: {selectedTags.maxspeed || "Not mapped"}</div>
            <div>One-way: {selectedTags.oneway || "Not mapped"}</div>
            <div>Bridge: {selectedTags.bridge || "Not mapped"}</div>
            <div>Lighting: {selectedTags.lit || "Not mapped"}</div>
            <div>Mapped length: {calculateLength(selectedRoad.geometry)}</div>
          </div>

          <div
            style={{
              marginTop: 10,
              padding: 9,
              background: "#263343",
              borderRadius: 5,
            }}
          >
            <strong style={{ color: "#f1c36c" }}>Risk status: UNKNOWN</strong>
            <div style={{ color: "#aebed0", marginTop: 4 }}>
              No verified risk evidence has been assessed for this road.
            </div>
          </div>

          <div style={{ marginTop: 9, color: "#8da9bb", lineHeight: 1.5 }}>
            Source: OpenStreetMap
            <br />
            Identity: OSM Way {selectedRoad.id}
            <br />
            Geometry and attributes are mapped data, not a road inspection.
          </div>
        </div>
      )}
    </div>
  );
}
