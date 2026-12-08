import { useCallback, useEffect, useState } from "react";

type Inspection = {
  id: string;
  country: string;
  city: string;
  road_name: string;
  defect_type: string;
  severity: string;
  notes?: string | null;
  status: string;
  created_at: string;
  image_url?: string | null;
};

type Props = {
  country: string;
  city: string;
};

export default function AuthorityReviewPanel({ country, city }: Props) {
  const [token, setToken] = useState("");
  const [records, setRecords] = useState<Inspection[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        country,
        city,
        status: "Pending review",
        limit: "100",
      });
      const response = await fetch(`/api/inspections?${params}`);
      if (!response.ok) throw new Error("Could not load inspection records.");
      const data = await response.json();
      setRecords(data.inspections ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load records.");
    } finally {
      setLoading(false);
    }
  }, [country, city]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  async function review(id: string, action: "verify" | "reject") {
    if (!token.trim()) {
      setError("Enter the administrator token first.");
      return;
    }

    const notes = (reasons[id] ?? "").trim();
    if (action === "reject" && !notes) {
      setError("Enter a reason before rejecting this report.");
      return;
    }

    setBusyId(id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/inspections/${id}/review`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Admin-Token": token,
        },
        body: JSON.stringify({
          action,
          notes,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail ?? "Review action failed.");
      }

      setMessage(data.message);
      setReasons(previous => {
        const next = { ...previous };
        delete next[id];
        return next;
      });
      await loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Review action failed.");
    } finally {
      setBusyId("");
    }
  }


  async function archiveInspection(id: string) {
    if (!token.trim()) {
      setError("Enter the administrator token first.");
      return;
    }

    const reason = (reasons[id] ?? "").trim();
    if (!reason) {
      setError("Enter a reason before archiving this report.");
      return;
    }

    if (!window.confirm("Archive this inspection? It will disappear from normal inspection lists but remain stored.")) {
      return;
    }

    setBusyId(id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/inspections/${id}/archive`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Admin-Token": token,
        },
        body: JSON.stringify({ reason }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail ?? "Archive action failed.");
      }

      setMessage(data.message);
      setReasons(previous => {
        const next = { ...previous };
        delete next[id];
        return next;
      });
      await loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Archive action failed.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="authority-review">
      <div className="authority-security">
        <div>
          <h3>Administrator access</h3>
          <p>Enter your private review token to authorise inspection decisions.</p>
        </div>
        <input
          type="password"
          value={token}
          onChange={event => setToken(event.target.value)}
          placeholder="Administrator token"
          autoComplete="off"
        />
      </div>

      {message && <p className="authority-success">{message}</p>}
      {error && <p className="authority-error">{error}</p>}

      <div className="authority-list-heading">
        <div>
          <h3>Pending inspection reports</h3>
          <p>{city}, {country} · {records.length} awaiting review</p>
        </div>
        <button
          type="button"
          className="authority-refresh"
          onClick={() => void loadRecords()}
          disabled={loading}
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {loading && <p>Loading inspection reports...</p>}

      {!loading && records.length === 0 && (
        <div className="authority-empty">
          No pending reports for this location.
        </div>
      )}

      {records.map(record => (
        <article className="authority-record" key={record.id}>
          <div className="authority-record-top">
            <div>
              <h4>{record.road_name}</h4>
              <p>{record.defect_type.replaceAll("_", " ")} · {record.severity} severity</p>
              <small>Submitted: {new Date(record.created_at).toLocaleString()}</small>
            </div>
            <span className="authority-pending">{record.status}</span>
          </div>

          {record.notes && <p className="authority-notes">{record.notes}</p>}

          {record.image_url && (
            <a href={record.image_url} target="_blank" rel="noreferrer">
              <img
                className="authority-photo"
                src={record.image_url}
                alt={`Submitted evidence for ${record.road_name}`}
              />
            </a>
          )}

          <textarea
            value={reasons[record.id] ?? ""}
            onChange={event =>
              setReasons(previous => ({
                ...previous,
                [record.id]: event.target.value,
              }))
            }
            placeholder="Review notes, or reason for rejection..."
            rows={2}
          />

          <div className="authority-actions">
            <button
              type="button"
              className="authority-verify"
              disabled={busyId === record.id}
              onClick={() => void review(record.id, "verify")}
            >
              {busyId === record.id ? "Processing..." : "Verify report"}
            </button>
            <button
              type="button"
              className="authority-reject"
              disabled={busyId === record.id}
              onClick={() => void review(record.id, "reject")}
            >
              Reject report
            </button>
            <button
              type="button"
              className="authority-archive"
              disabled={busyId === record.id}
              onClick={() => void archiveInspection(record.id)}
            >
              Archive report
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
