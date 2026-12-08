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

  "United Kingdom": "/api-eu",
  Germany: "/api-eu",
  France: "/api-eu",
  Italy: "/api-eu",
  Spain: "/api-eu",
  Netherlands: "/api-eu",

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
}: LiveRoadMapProps) {
  const [roads, setRoads] = useState<Road[]>([]);
  const [selectedRoad, setSelectedRoad] = useState<Road | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dataTimestamp, setDataTimestamp] = useState("");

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

      const query =
        `[out:json][timeout:25];` +
        `way["highway"](around:2200,${center[0]},${center[1]});` +
        `out tags geom;`;

      const endpoint =
        `https://ovp.dresel.systems${region}/interpreter?` +
        new URLSearchParams({ data: query }).toString();

      try {
        const response = await fetch(endpoint, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Road-data server returned HTTP ${response.status}`);
        }

        const result: OSMResponse = await response.json();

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

        {roads.map((road) => (
          <Polyline
            key={road.id}
            positions={road.geometry}
            pathOptions={{
              color: selectedRoad?.id === road.id ? "#f4c66a" : "#25a9bd",
              weight: selectedRoad?.id === road.id ? 6 : 3,
              opacity: selectedRoad?.id === road.id ? 1 : 0.78,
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
