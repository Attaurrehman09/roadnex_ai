import { useEffect, useState, type FormEvent } from "react";

type Inspection = {
  id: string;
  country: string;
  city: string;
  road_name: string;
  defect_type: string;
  severity: string;
  status: string;
  verified: boolean;
  notes: string;
  created_at: string;
  image_url: string;
};

type Props = {
  country: string;
  city: string;
};

const defects = [
  ["pothole", "Pothole"],
  ["road_crack", "Road cracks"],
  ["damaged_surface", "Damaged road surface"],
  ["drainage_blockage", "Drainage blockage"],
  ["waterlogging", "Waterlogging"],
  ["damaged_signage", "Damaged road signage"],
  ["other", "Other damage"],
];

export default function InspectionPanel({ country, city }: Props) {
  const [records, setRecords] = useState<Inspection[]>([]);
  const [road, setRoad] = useState("");
  const [defect, setDefect] = useState("pothole");
  const [severity, setSeverity] = useState("moderate");
  const [notes, setNotes] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadRecords() {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({ country, city, limit: "100" });
      const response = await fetch(`/api/inspections?${params}`);

      if (!response.ok) throw new Error("Could not load inspection records.");

      const data = await response.json();
      setRecords(data.inspections ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load records.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRecords();
  }, [country, city]);

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!image) {
      setError("Please select a road-condition photograph.");
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(image.type)) {
      setError("Use a JPEG, PNG or WEBP image.");
      return;
    }

    if (image.size > 10 * 1024 * 1024) {
      setError("Image must be 10 MB or smaller.");
      return;
    }

    setSubmitting(true);

    try {
      const form = new FormData();
      form.append("country", country);
      form.append("city", city);
      form.append("road_name", road.trim());
      form.append("defect_type", defect);
      form.append("severity", severity);
      form.append("notes", notes);
      form.append("image", image);

      const response = await fetch("/api/inspections", {
        method: "POST",
        body: form,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Inspection submission failed.");
      }

      setMessage(`Report ${data.inspection.id} submitted successfully.`);
      setRoad("");
      setNotes("");
      setImage(null);

      const fileInput = document.getElementById(
        "road-inspection-image"
      ) as HTMLInputElement | null;

      if (fileInput) fileInput.value = "";

      await loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  const panelStyle = {
    background: "#111e2c",
    border: "1px solid #26394d",
    borderRadius: 10,
    padding: 18,
    marginTop: 18,
  } as const;

  const inputStyle = {
    width: "100%",
    padding: 11,
    marginTop: 6,
    background: "#0b1724",
    border: "1px solid #34485c",
    borderRadius: 6,
    color: "#e5edf5",
    boxSizing: "border-box" as const,
  };

  return (
    <div>
      <section style={panelStyle}>
        <h2 style={{ marginTop: 0 }}>Global road damage reporting</h2>
        <p style={{ color: "#9eb4c7", fontSize: 13 }}>
          Submit road-condition evidence for {city}, {country}.
          Reports are stored in the shared ROADNEX inspection database.
        </p>

        <form onSubmit={submitReport}>
          <label>
            Road name *
            <input
              style={inputStyle}
              value={road}
              onChange={e => setRoad(e.target.value)}
              placeholder="Enter road or street name"
              required
            />
          </label>

          <label style={{ display: "block", marginTop: 14 }}>
            Defect type
            <select
              style={inputStyle}
              value={defect}
              onChange={e => setDefect(e.target.value)}
            >
              {defects.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>

          <label style={{ display: "block", marginTop: 14 }}>
            Severity
            <select
              style={inputStyle}
              value={severity}
              onChange={e => setSeverity(e.target.value)}
            >
              <option value="low">Low</option>
              <option value="moderate">Moderate</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </label>

          <label style={{ display: "block", marginTop: 14 }}>
            Road-condition photograph *
            <input
              id="road-inspection-image"
              style={inputStyle}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={e => setImage(e.target.files?.[0] ?? null)}
              required
            />
          </label>

          <label style={{ display: "block", marginTop: 14 }}>
            Additional observations
            <textarea
              style={{ ...inputStyle, minHeight: 80 }}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Describe the damage, location or safety concern"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            style={{
              marginTop: 16,
              padding: "11px 18px",
              background: "#087f9f",
              color: "white",
              border: 0,
              borderRadius: 6,
              cursor: submitting ? "wait" : "pointer",
              opacity: submitting ? 0.6 : 1,
            }}
          >
            {submitting ? "Submitting..." : "Submit inspection report"}
          </button>
        </form>

        {message && <p style={{ color: "#62d6a0" }}>{message}</p>}
        {error && <p style={{ color: "#ff8585" }}>{error}</p>}
      </section>

      <section style={panelStyle}>
        <h2 style={{ marginTop: 0 }}>Inspection records</h2>
        <p style={{ color: "#9eb4c7", fontSize: 13 }}>
          {records.length} submitted records · {city}, {country}
        </p>

        {loading && <p>Loading inspection records...</p>}

        {!loading && records.length === 0 && (
          <p style={{ color: "#9eb4c7" }}>
            No inspection reports have been submitted for this location yet.
            You can submit the first report above.
          </p>
        )}

        {records.map(record => (
          <article
            key={record.id}
            style={{
              padding: "14px 0",
              borderTop: "1px solid #26394d",
              display: "flex",
              gap: 14,
              flexWrap: "wrap",
            }}
          >
            <div style={{ flex: "1 1 220px" }}>
              <strong>{record.road_name}</strong>
              <p style={{ color: "#9eb4c7", fontSize: 12 }}>
                {record.id} · {record.defect_type.replaceAll("_", " ")}
              </p>
              <p style={{ fontSize: 12 }}>
                Severity: <strong>{record.severity.toUpperCase()}</strong>
              </p>
              <p style={{ color: "#9eb4c7", fontSize: 12 }}>
                Status: {record.status} ·{" "}
                {record.verified ? "Verified" : "Not verified"}
              </p>
              <p style={{ color: "#829bb1", fontSize: 11 }}>
                {new Date(record.created_at).toLocaleString()}
              </p>
            </div>

            {record.image_url && (
              <a
                href={record.image_url}
                target="_blank"
                rel="noreferrer"
                style={{ color: "#72d7e8", fontSize: 12 }}
              >
                View photograph
              </a>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
