import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  BrainCircuit,
  ClipboardList,
  Globe2,
  Menu,
  Navigation,
  Wrench,
  X,
} from "lucide-react";
import LiveRoadMap, { type Road } from "./components/LiveRoadMap";
import LocationSelector, { locationData } from "./components/LocationSelector";
import WeatherPanel from "./components/WeatherPanel";
import InspectionPanel from "./components/InspectionPanel";
import AuthorityReviewPanel from "./components/AuthorityReviewPanel";
import RoadTwinPanel from "./components/RoadTwinPanel";

type Report = {
  id: string;
  road: string;
  city: string;
  risk: string;
  score: number;
  status: string;
  color: string;
};

const reports: Report[] = [
  { id: "RD-1042", road: "University Road", city: "Hyderabad, Pakistan", risk: "Critical", score: 94, status: "Urgent repair", color: "red" },
  { id: "RD-1038", road: "Autobahn Road", city: "Hyderabad, Pakistan", risk: "High", score: 82, status: "Under review", color: "orange" },
  { id: "RD-1029", road: "Indus Highway", city: "Hyderabad, Pakistan", risk: "High", score: 76, status: "Pending review", color: "orange" },
  { id: "RD-1016", road: "Market Road", city: "Hyderabad, Pakistan", risk: "Medium", score: 58, status: "Scheduled", color: "yellow" },
];

const navItems = [
  { label: "Overview", icon: BarChart3 },
  { label: "Global road map", icon: Globe2 },
  { label: "RoadTwin", icon: Activity },
  { label: "Risk intelligence", icon: BrainCircuit },
  { label: "Maintenance", icon: Wrench },
  { label: "Analytics", icon: Activity },
  { label: "Reports & inspections", icon: ClipboardList },
  { label: "Authority Review", icon: ClipboardList },
  { label: "Weather & Climate", icon: Globe2 },
];


function getTotalRoadLengthKm(roads: Road[]) {
  const earthRadius = 6371000;
  let totalMetres = 0;

  for (const road of roads) {
    const points = road.geometry;

    for (let i = 1; i < points.length; i++) {
      const toRad = (value: number) => value * Math.PI / 180;
      const [lat1, lon1] = points[i - 1];
      const [lat2, lon2] = points[i];

      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);

      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) ** 2;

      totalMetres +=
        2 * earthRadius *
        Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
  }

  return totalMetres / 1000;
}

function App() {
  const [activeNav, setActiveNav] = useState("Overview");
  const [selectedCountry, setSelectedCountry] = useState("Pakistan");
  const [selectedCity, setSelectedCity] = useState("Hyderabad");
  const cityLocation = locationData[selectedCountry]?.find((item) => item.name === selectedCity);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [networkRoads, setNetworkRoads] = useState<Road[]>([]);
  const [roadTwinAffectedIds, setRoadTwinAffectedIds] = useState<number[]>([]);
  const [inspectionAnalytics, setInspectionAnalytics] = useState<{
    total_inspections: number;
    pending_review: number;
    verified_inspections: number;
    by_severity: Record<string, number>;
    source: string;
  } | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState("");

  const [locationInspections, setLocationInspections] = useState<{
    id: string;
    country: string;
    city: string;
    road_name: string;
    defect_type: string;
    severity: string;
    status: string;
    verified: boolean;
    created_at: string;
  }[]>([]);
  const [inspectionRecordsLoading, setInspectionRecordsLoading] = useState(false);
  const [inspectionRecordsError, setInspectionRecordsError] = useState("");


  useEffect(() => {
    const controller = new AbortController();

    async function loadInspectionAnalytics() {
      setAnalyticsLoading(true);
      setAnalyticsError("");

      try {
        const params = new URLSearchParams({
          country: selectedCountry,
          city: selectedCity,
        });

        const response = await fetch(
          `/api/analytics/inspections?${params.toString()}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error("Unable to load inspection analytics.");
        }

        const data = await response.json();
        setInspectionAnalytics(data);
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          setAnalyticsError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setAnalyticsLoading(false);
        }
      }
    }

    loadInspectionAnalytics();
    return () => controller.abort();
  }, [selectedCountry, selectedCity]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadLocationInspections() {
      setInspectionRecordsLoading(true);
      setInspectionRecordsError("");

      try {
        const params = new URLSearchParams({
          country: selectedCountry,
          city: selectedCity,
          limit: "100",
        });

        const response = await fetch(
          `/api/inspections?${params.toString()}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error("Unable to load location inspection records.");
        }

        const data = await response.json();
        setLocationInspections(data.inspections ?? []);
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          setInspectionRecordsError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setInspectionRecordsLoading(false);
        }
      }
    }

    loadLocationInspections();
    return () => controller.abort();
  }, [selectedCountry, selectedCity]);

  const locationReports =
    selectedCountry === "Pakistan" && selectedCity === "Hyderabad"
      ? reports
      : [];



  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Navigation size={22} /></div>
          <div>
            <div className="brand-name">ROADNEX<span> AI</span></div>
            <div className="brand-caption">ROAD INTELLIGENCE PLATFORM</div>
          </div>
          <button className="mobile-close" onClick={() => setMobileMenu(false)} aria-label="Close menu">
            <X size={19} />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-card">
          <div className="workspace-icon"><Globe2 size={17} /></div>
          <div><strong>Global Operations</strong><small>Worldwide platform</small></div>
        </div>

        <div className="nav-label">MAIN MENU</div>
        <nav className="nav-list">
          {navItems.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={`nav-item ${activeNav === label ? "active" : ""}`}
              onClick={() => {
                setActiveNav(label);
                setMobileMenu(false);
              }}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-status">
            <span className="live-dot" /> Prototype environment
          </div>
          <div className="profile">
            <div className="avatar">RN</div>
            <div><strong>ROADNEX Team</strong><small>Project workspace</small></div>
          </div>
        </div>
      </aside>

      {mobileMenu && (
        <button className="mobile-backdrop" onClick={() => setMobileMenu(false)} aria-label="Close navigation" />
      )}

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu-button" onClick={() => setMobileMenu(true)} aria-label="Open menu">
              <Menu size={21} />
            </button>
            <div className="breadcrumb">Workspace <span>/</span> <strong>{activeNav}</strong></div>
          </div>
          <div className="topbar-actions">
            <div className="system-status"><span className="live-dot" /> DEMO ENVIRONMENT</div>
            <button className="icon-button" onClick={() => setNotificationsOpen(!notificationsOpen)} aria-label="Notifications">
              <Bell size={19} />
            </button>
            <div className="top-avatar">RN</div>
            {notificationsOpen && (
              <div className="notification-popover">
                <strong>Demonstration notifications</strong>
                <p>One critical sample road report requires attention.</p>
                <small>Not a live authority alert.</small>
              </div>
            )}
          </div>
        </header>

        <div className="page-content">
          <section className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" /> GLOBAL INFRASTRUCTURE INTELLIGENCE</div>
              <h1>ROADNEX <span>AI</span></h1>
              <p className="page-subtitle">Detect. Predict. Prioritise. Optimise.</p>
            </div>
            <div className="heading-actions">
              <button className="secondary-button" onClick={() => setActiveNav("Global road map")}>
                <Globe2 size={16} /> Global coverage
              </button>
              <button className="primary-button" onClick={() => setActiveNav("Reports & inspections")}>
                <ClipboardList size={16} /> View inspections
              </button>
            </div>
          </section>

          {activeNav === "Overview" && (
            <>
              <div className="dashboard-city-hero">
                <img
                  src="/roadnex-city-hero.jpg"
                  alt="Modern city skyline with illuminated highways and bridge"
                />
              </div>
              <section className="stat-grid">
                {[
                  { label: "Available reports", value: locationReports.length, icon: ClipboardList, color: "blue" },
                  { label: "Critical risk", value: locationReports.filter(r => r.risk === "Critical").length, icon: AlertTriangle, color: "red" },
                  { label: "High risk", value: locationReports.filter(r => r.risk === "High").length, icon: Activity, color: "purple" },
                  { label: "Maintenance scheduled", value: locationReports.filter(r => r.status === "Scheduled").length, icon: Wrench, color: "green" },
                ].map(item => (
                  <article className="stat-card" key={item.label}>
                    <div className="stat-top">{item.label}<span className={`stat-icon ${item.color}`}><item.icon size={17} /></span></div>
                    <div className="stat-value">{item.value}</div>
                    <div className="stat-foot">Current location dataset</div>
                  </article>
                ))}
              </section>
              <section className="panel priority-panel">
                <h2>Location overview</h2>
                <p className="page-subtitle">Select a location to explore its road network and available inspection data.</p>
                <LocationSelector
                  country={selectedCountry}
                  city={selectedCity}
                  onCountryChange={value => {
                    setSelectedCountry(value);
                    setSelectedCity(locationData[value][0]?.name ?? "");
                  }}
                  onCityChange={setSelectedCity}
                />
                <p className="stat-foot">{locationReports.length} demonstration inspection records available for {selectedCity}, {selectedCountry}.</p>
              </section>
            </>
          )}

          {(activeNav === "Overview" || activeNav === "Global road map") && (
            <section className="panel map-panel">
              <div className="panel-heading">
                <div>
                  <h2>Geospatial road intelligence</h2>
                  <p>{selectedCity}, {selectedCountry} · OpenStreetMap geographic reference</p>
                </div>
                <span className="ai-status">MAP VIEW</span>
              </div>
              {activeNav === "Global road map" && (
                <LocationSelector
                  country={selectedCountry}
                  city={selectedCity}
                  onCountryChange={value => {
                    setSelectedCountry(value);
                    setSelectedCity(locationData[value][0]?.name ?? "");
                  }}
                  onCityChange={setSelectedCity}
                />
              )}
              <div className="map-frame">
                {cityLocation && <LiveRoadMap
  country={selectedCountry}
  city={selectedCity}
  center={cityLocation.center}
  onRoadsLoaded={setNetworkRoads}
/>}
              </div>
              <p className="stat-foot">Roads are geographic reference data. Hyderabad defect markers are synthetic demonstration records, not verified reports.</p>
            </section>
          )}

          {activeNav === "Risk intelligence" && (
            <section className="panel priority-panel">
              <div className="panel-heading">
                <div>
                  <h2>Global road risk intelligence</h2>
                  <p>{selectedCity}, {selectedCountry} · Evidence-based assessment</p>
                </div>
                <span className="ai-status">EVIDENCE VIEW</span>
              </div>

              <p className="page-subtitle">
                ROADNEX evaluates available road-network attributes and verified
                inspection evidence. Missing evidence is shown as unknown, not
                assumed to mean a safe road.
              </p>

              <LocationSelector
                country={selectedCountry}
                city={selectedCity}
                onCountryChange={value => {
                  setSelectedCountry(value);
                  setSelectedCity(locationData[value][0]?.name ?? "");
                }}
                onCityChange={setSelectedCity}
              />

              <div className="map-frame" style={{ marginTop: 18, marginBottom: 20 }}>
                {cityLocation ? (
                  <LiveRoadMap
                    country={selectedCountry}
                    city={selectedCity}
                    center={cityLocation.center}
                    onRoadsLoaded={setNetworkRoads}
                  />
                ) : (
                  <p className="empty-state">Road-network coordinates are unavailable for this location.</p>
                )}
              </div>

              <h3>Road network data coverage</h3>
              <div className="stat-grid">
                <div className="stat-card">
                  <span>Mapped road segments</span>
                  <strong>{networkRoads.length}</strong>
                  <div className="stat-foot">OpenStreetMap geometry</div>
                </div>
                <div className="stat-card">
                  <span>Surface information</span>
                  <strong>
                    {networkRoads.length
                      ? `${Math.round(networkRoads.filter(r => r.tags.surface).length / networkRoads.length * 100)}%`
                      : "Awaiting data"}
                  </strong>
                  <div className="stat-foot">Segments with surface tags</div>
                </div>
                <div className="stat-card">
                  <span>Lane information</span>
                  <strong>
                    {networkRoads.length
                      ? `${Math.round(networkRoads.filter(r => r.tags.lanes).length / networkRoads.length * 100)}%`
                      : "Awaiting data"}
                  </strong>
                  <div className="stat-foot">Segments with lane tags</div>
                </div>
              </div>

              <h3 style={{ marginTop: 25 }}>Risk evidence dimensions</h3>

              <div className="stat-grid">
                <div className="stat-card">
                  <span>Traffic conditions</span>
                  <strong>Unknown</strong>
                  <div className="stat-foot">No verified live traffic assessment connected here</div>
                </div>
                <div className="stat-card">
                  <span>Infrastructure condition</span>
                  <strong>
                    {locationInspections.filter(r => r.verified).length > 0
                      ? "Evidence available"
                      : "No verified reports"}
                  </strong>
                  <div className="stat-foot">
                    {locationInspections.filter(r => r.verified).length} verified inspection reports
                  </div>
                </div>
                <div className="stat-card">
                  <span>Climate hazards</span>
                  <strong>Unknown</strong>
                  <div className="stat-foot">No location-linked hazard assessment in this view</div>
                </div>
                <div className="stat-card">
                  <span>Road safety</span>
                  <strong>Unknown</strong>
                  <div className="stat-foot">Crash and safety datasets not connected</div>
                </div>
                <div className="stat-card">
                  <span>Maintenance evidence</span>
                  <strong>
                    {locationInspections.filter(r => r.verified).length} verified
                  </strong>
                  <div className="stat-foot">
                    {locationInspections.filter(r =>
                      !r.verified && r.status.toLowerCase() !== "rejected"
                    ).length} reports awaiting review
                  </div>
                </div>
              </div>

              <h3 style={{ marginTop: 25 }}>Verified inspection evidence</h3>

              {inspectionRecordsLoading && (
                <p className="empty-state">Loading inspection evidence...</p>
              )}

              {inspectionRecordsError && (
                <p className="empty-state">{inspectionRecordsError}</p>
              )}

              {!inspectionRecordsLoading && !inspectionRecordsError && (
                <>
                  {locationInspections.filter(r => r.verified).length > 0 ? (
                    locationInspections
                      .filter(r => r.verified)
                      .map(record => (
                        <div key={record.id} style={{
                          padding: "13px 4px",
                          borderBottom: "1px solid #26364a"
                        }}>
                          <strong>{record.road_name}</strong>
                          <p className="stat-foot">
                            {record.defect_type.replace(/_/g, " ")} ·
                            {record.severity} · Verified ·
                            {new Date(record.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      ))
                  ) : (
                    <p className="empty-state">
                      No authority-verified inspection evidence for this location.
                      This does not mean the roads are defect-free.
                    </p>
                  )}
                </>
              )}

              <p className="stat-foot" style={{ marginTop: 18 }}>
                Data sources: OpenStreetMap road geometry and the ROADNEX
                inspection database. Risk scores are withheld until sufficient,
                validated evidence is available. Road attributes and inspection
                records are not automatically linked to individual segments yet.
              </p>
            </section>
          )}

          {activeNav === "Maintenance" && (
            <section className="panel priority-panel">
              <div className="panel-heading">
                <div>
                  <h2>Maintenance priorities</h2>
                  <p>{selectedCity}, {selectedCountry} · Inspection evidence</p>
                </div>
                <span className="ai-status">DECISION SUPPORT</span>
              </div>

              <p className="page-subtitle">
                Repair priorities are based on authority-verified inspection
                reports. Pending reports are shown separately and are not
                treated as confirmed defects.
              </p>

              {inspectionRecordsLoading && (
                <p className="empty-state">Loading inspection records...</p>
              )}

              {inspectionRecordsError && (
                <p className="empty-state">{inspectionRecordsError}</p>
              )}

              {!inspectionRecordsLoading && !inspectionRecordsError && (
                <>
                  <div className="stat-grid">
                    <div className="stat-card">
                      <span>Verified repair records</span>
                      <strong>
                        {locationInspections.filter(record => record.verified).length}
                      </strong>
                    </div>
                    <div className="stat-card">
                      <span>Pending review</span>
                      <strong>
                        {locationInspections.filter(record =>
                          !record.verified && record.status.toLowerCase() !== "rejected"
                        ).length}
                      </strong>
                    </div>
                    <div className="stat-card">
                      <span>Rejected reports</span>
                      <strong>
                        {locationInspections.filter(record =>
                          record.status.toLowerCase() === "rejected"
                        ).length}
                      </strong>
                    </div>
                  </div>

                  <h3 style={{ marginTop: 25 }}>Verified maintenance priorities</h3>

                  {locationInspections
                    .filter(record => record.verified)
                    .sort((a, b) => {
                      const order: Record<string, number> = {
                        critical: 4,
                        high: 3,
                        moderate: 2,
                        low: 1,
                      };
                      return (order[b.severity.toLowerCase()] ?? 0) -
                        (order[a.severity.toLowerCase()] ?? 0);
                    })
                    .map((record, index) => (
                      <div key={record.id} style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                        flexWrap: "wrap",
                        padding: "15px 4px",
                        borderBottom: "1px solid #26364a"
                      }}>
                        <div>
                          <strong>#{index + 1} · {record.road_name}</strong>
                          <p className="stat-foot">
                            {record.defect_type.replace(/_/g, " ")} ·
                            Verified · {new Date(record.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <span className="status-text">
                          {record.severity.toUpperCase()}
                        </span>
                      </div>
                    ))}

                  {locationInspections.filter(record => record.verified).length === 0 && (
                    <p className="empty-state">
                      No verified maintenance records for this location yet.
                    </p>
                  )}

                  <h3 style={{ marginTop: 25 }}>Awaiting authority review</h3>

                  {locationInspections
                    .filter(record =>
                      !record.verified && record.status.toLowerCase() !== "rejected"
                    )
                    .map(record => (
                      <div key={record.id} style={{
                        padding: "13px 4px",
                        borderBottom: "1px solid #26364a"
                      }}>
                        <strong>{record.road_name}</strong>
                        <p className="stat-foot">
                          {record.defect_type.replace(/_/g, " ")} ·
                          {record.severity} · {record.status}
                        </p>
                      </div>
                    ))}

                  {locationInspections.filter(record =>
                    !record.verified && record.status.toLowerCase() !== "rejected"
                  ).length === 0 && (
                    <p className="empty-state">No reports awaiting review.</p>
                  )}

                  <p className="stat-foot" style={{ marginTop: 18 }}>
                    Source: ROADNEX inspection database. Priority ordering uses
                    reported severity only; repair costs, crew availability and
                    engineering assessments are not yet included.
                  </p>
                </>
              )}
            </section>
          )}

          {activeNav === "Analytics" && (
            <section className="panel priority-panel">
              <div className="panel-heading">
                <div>
                  <h2>Road network analytics</h2>
                  <p>{selectedCity}, {selectedCountry} · OpenStreetMap road geometry</p>
                </div>
                <span className="ai-status">NETWORK DATA</span>
              </div>

              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
                gap: 14,
                margin: "22px 0"
              }}>
                {[
                  { label: "Mapped road segments", value: networkRoads.length },
                  { label: "Road length", value: `${getTotalRoadLengthKm(networkRoads).toFixed(2)} km` },
                  { label: "Surface data coverage", value: `${networkRoads.length ? Math.round(networkRoads.filter(r => r.tags.surface).length / networkRoads.length * 100) : 0}%` },
                  { label: "Lane data coverage", value: `${networkRoads.length ? Math.round(networkRoads.filter(r => r.tags.lanes).length / networkRoads.length * 100) : 0}%` },
                ].map(item => (
                  <div key={item.label} style={{
                    background: "#17283a",
                    border: "1px solid #2b4055",
                    borderRadius: 8,
                    padding: 16
                  }}>
                    <div style={{ color: "#9eb2c6", fontSize: 11 }}>{item.label}</div>
                    <strong style={{ display: "block", fontSize: 23, marginTop: 9 }}>
                      {item.value}
                    </strong>
                  </div>
                ))}
              </div>

              <h3 style={{ marginTop: 28 }}>Road classification</h3>
              {networkRoads.length > 0 ? (
                Object.entries(
                  networkRoads.reduce((counts, road) => {
                    const type = road.tags.highway || "Unclassified";
                    counts[type] = (counts[type] || 0) + 1;
                    return counts;
                  }, {} as Record<string, number>)
                )
                  .sort((a, b) => b[1] - a[1])
                  .map(([type, count]) => (
                    <div key={type} style={{ margin: "17px 0" }}>
                      <div style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: 7
                      }}>
                        <strong>{type.replace(/_/g, " ")}</strong>
                        <span>{count} segments · {Math.round(count / networkRoads.length * 100)}%</span>
                      </div>
                      <div style={{
                        height: 9,
                        background: "#26364a",
                        borderRadius: 8,
                        overflow: "hidden"
                      }}>
                        <div style={{
                          height: "100%",
                          width: `${count / networkRoads.length * 100}%`,
                          background: "#25a9bd",
                          borderRadius: 8
                        }} />
                      </div>
                    </div>
                  ))
              ) : (
                <p className="empty-state">
                  No road-network data loaded yet. Open Overview or Global road map,
                  select a location and wait for the road data to load.
                </p>
              )}

              <div style={{
                marginTop: 25,
                padding: 14,
                background: "#17283a",
                borderRadius: 8,
                border: "1px solid #2b4055"
              }}>
                <strong>Data interpretation</strong>
                <p className="stat-foot" style={{ marginTop: 8 }}>
                  These figures describe the mapped road segments returned by
                  OpenStreetMap around the selected city centre. Road length is
                  calculated from the returned geometries. Surface and lane
                  percentages measure attribute availability, not road quality.
                </p>
                <p className="stat-foot">
                  Risk assessment: UNKNOWN until verified inspection, incident or
                  hazard evidence is connected. Missing attributes are not treated
                  as good road conditions.
                </p>
              </div>

              <h3 style={{ marginTop: 25 }}>Inspection intelligence</h3>

              {analyticsError && (
                <p className="empty-state">{analyticsError}</p>
              )}

              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
                gap: 14,
                margin: "16px 0"
              }}>
                {[
                  {
                    label: "Total inspections",
                    value: inspectionAnalytics?.total_inspections ?? "—"
                  },
                  {
                    label: "Pending review",
                    value: inspectionAnalytics?.pending_review ?? "—"
                  },
                  {
                    label: "Verified reports",
                    value: inspectionAnalytics?.verified_inspections ?? "—"
                  }
                ].map(item => (
                  <div key={item.label} style={{
                    background: "#17283a",
                    border: "1px solid #2b4055",
                    borderRadius: 8,
                    padding: 16
                  }}>
                    <div style={{ color: "#9eb2c6", fontSize: 11 }}>
                      {item.label}
                    </div>
                    <strong style={{
                      display: "block",
                      fontSize: 23,
                      marginTop: 9
                    }}>
                      {analyticsLoading ? "…" : item.value}
                    </strong>
                  </div>
                ))}
              </div>

              <h3 style={{ marginTop: 22 }}>Defect severity breakdown</h3>
              {analyticsLoading ? (
                <p className="stat-foot">Loading inspection statistics…</p>
              ) : inspectionAnalytics &&
                Object.keys(inspectionAnalytics.by_severity).length > 0 ? (
                Object.entries(inspectionAnalytics.by_severity).map(
                  ([severity, count]) => (
                    <div key={severity} style={{
                      display: "flex",
                      justifyContent: "space-between",
                      padding: "12px 4px",
                      borderBottom: "1px solid #26364a"
                    }}>
                      <span style={{ textTransform: "capitalize" }}>
                        {severity}
                      </span>
                      <strong>{count}</strong>
                    </div>
                  )
                )
              ) : (
                <p className="empty-state">
                  No inspection evidence has been submitted for this location yet.
                </p>
              )}

              <p className="stat-foot" style={{ marginTop: 14 }}>
                Source: ROADNEX inspection database. Counts reflect submitted
                records, not citywide defect prevalence. Pending reports are
                unverified and must not be treated as confirmed road conditions.
              </p>
            </section>
          )}


          {activeNav === "Weather & Climate" && (
            <section className="panel priority-panel">
              <div className="panel-heading">
                <div>
                  <h2>Weather & Climate Intelligence</h2>
                  <p>
                    Current conditions and short-term forecasts for
                    {` ${selectedCity}, ${selectedCountry}`}.
                  </p>
                </div>
              </div>

              <LocationSelector
                country={selectedCountry}
                city={selectedCity}
                onCountryChange={value => {
                  setSelectedCountry(value);
                  setSelectedCity(locationData[value][0]?.name ?? "");
                }}
                onCityChange={setSelectedCity}
              />

              {cityLocation ? (
                <WeatherPanel
                  country={selectedCountry}
                  city={selectedCity}
                  center={cityLocation.center}
                />
              ) : (
                <p className="empty-state">
                  Weather location coordinates are not available.
                </p>
              )}
            </section>
          )}

          {activeNav === "Reports & inspections" && (
            <section className="panel priority-panel">
              <div className="panel-heading priority-heading">
                <div>
                  <h2>Reports & inspections</h2>
                  <p>
                    Submit road damage evidence and review inspection records
                    for {selectedCity}, {selectedCountry}.
                  </p>
                </div>
              </div>

              <LocationSelector
                country={selectedCountry}
                city={selectedCity}
                onCountryChange={value => {
                  setSelectedCountry(value);
                  setSelectedCity(locationData[value][0]?.name ?? "");
                }}
                onCityChange={value => {
                  setSelectedCity(value);
                }}
              />

              <InspectionPanel
                country={selectedCountry}
                city={selectedCity}
              />
            </section>
          )}

          {activeNav === "RoadTwin" && (
            <section className="panel priority-panel">
              <div className="panel-heading priority-heading">
                <div>
                  <h2>RoadTwin · Global Network Simulation</h2>
                  <p>
                    Explore hypothetical road disruptions in {selectedCity}, {selectedCountry}.
                  </p>
                </div>
              </div>

              <LocationSelector
                country={selectedCountry}
                city={selectedCity}
                onCountryChange={value => {
                  setSelectedCountry(value);
                  setSelectedCity(locationData[value][0]?.name ?? "");
                }}
                onCityChange={setSelectedCity}
              />

              {cityLocation ? (
                <>
                  <div className="map-frame" style={{ marginBottom: 20 }}>
                    <LiveRoadMap
                      country={selectedCountry}
                      city={selectedCity}
                      center={cityLocation.center}
                      onRoadsLoaded={setNetworkRoads}
                      highlightedRoadIds={roadTwinAffectedIds}
                    />
                  </div>

                  <RoadTwinPanel
                    country={selectedCountry}
                    city={selectedCity}
                    roads={networkRoads}
                    onAffectedRoadsChange={setRoadTwinAffectedIds}
                  />
                </>
              ) : (
                <p className="empty-state">
                  Road-network coordinates are not available for this location.
                </p>
              )}
            </section>
          )}

          {activeNav === "Authority Review" && (
            <section className="panel priority-panel">
              <div className="panel-heading priority-heading">
                <div>
                  <h2>Authority Review</h2>
                  <p>
                    Review submitted road evidence and make verified
                    inspection decisions for {selectedCity}, {selectedCountry}.
                  </p>
                </div>
              </div>

              <LocationSelector
                country={selectedCountry}
                city={selectedCity}
                onCountryChange={value => {
                  setSelectedCountry(value);
                  setSelectedCity(locationData[value][0]?.name ?? "");
                }}
                onCityChange={value => {
                  setSelectedCity(value);
                }}
              />

              <AuthorityReviewPanel
                country={selectedCountry}
                city={selectedCity}
              />
            </section>
          )}

        </div>
      </main>
    </div>
  );
}

export default App;
