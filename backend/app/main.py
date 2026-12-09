from datetime import datetime, timezone
import os
import json
import time
import urllib.request
import urllib.error
from urllib.parse import urlencode
import secrets
from pathlib import Path
from uuid import uuid4
from io import BytesIO
import sqlite3
import turso_serverless
import cloudinary
import cloudinary.uploader

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel


BASE_DIR = Path(__file__).resolve().parents[1]
UPLOAD_DIR = BASE_DIR / "uploads"
DATABASE = BASE_DIR / "roadnex.db"

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

MAX_IMAGE_SIZE = 10 * 1024 * 1024
ALLOWED_FORMATS = {
    "JPEG": ".jpg",
    "PNG": ".png",
    "WEBP": ".webp",
}

app = FastAPI(
    title="ROADNEX AI API",
    description="Road inspection evidence and transport risk intelligence API",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_connection():
    database_url = os.getenv("TURSO_DATABASE_URL", "").strip()
    auth_token = os.getenv("TURSO_AUTH_TOKEN", "").strip()

    if database_url and auth_token:
        connection = turso_serverless.connect(
            database_url,
            auth_token=auth_token
        )
        connection.row_factory = turso_serverless.Row
        return connection

    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    return connection


def initialise_database():
    with get_connection() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS inspections (
                id TEXT PRIMARY KEY,
                country TEXT NOT NULL,
                city TEXT NOT NULL,
                road_name TEXT NOT NULL,
                defect_type TEXT NOT NULL,
                severity TEXT NOT NULL,
                latitude REAL,
                longitude REAL,
                notes TEXT,
                image_path TEXT NOT NULL,
                image_format TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'Pending review',
                verified INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                evidence_type TEXT NOT NULL DEFAULT 'user_submitted'
            )
        """)

        existing_columns = {
            row["name"]
            for row in connection.execute(
                "PRAGMA table_info(inspections)"
            ).fetchall()
        }

        for column, definition in {
            "review_notes": "TEXT",
            "reviewed_at": "TEXT",
            "reviewed_by": "TEXT",
            "archived_at": "TEXT",
            "archived_by": "TEXT",
            "archived_reason": "TEXT",
        }.items():
            if column not in existing_columns:
                connection.execute(
                    f"ALTER TABLE inspections ADD COLUMN {column} {definition}"
                )

        connection.commit()


initialise_database()


@app.get("/api/roads")
def get_road_network(region: str, lat: float, lon: float):
    allowed_regions = {
        "/api-as", "/api-na", "/api-sa",
        "/api", "/api-af", "/api-oc",
    }

    if region not in allowed_regions:
        raise HTTPException(status_code=400, detail="Invalid map region")

    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise HTTPException(status_code=400, detail="Invalid map coordinates")

    query = (
        f'[out:json][timeout:25];'
        f'way["highway"](around:2200,{lat},{lon});'
        f'out tags geom;'
    )

    url = f"https://ovp.dresel.systems{region}/interpreter"
    body = urlencode({"data": query}).encode("utf-8")

    last_error = "Unknown road-data provider error"

    for attempt in range(3):
        request = urllib.request.Request(
            url,
            data=body,
            headers={
                "Content-Type": "application/x-www-form-urlencoded",
                "User-Agent": "ROADNEX-AI/0.1 (road-network research application)",
                "Accept": "application/json",
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                payload = response.read()

            if not payload or not payload.strip():
                raise ValueError("Road-data provider returned an empty response")

            result = json.loads(payload.decode("utf-8"))

            if not isinstance(result, dict):
                raise ValueError("Provider response was not a JSON object")

            if not isinstance(result.get("elements"), list):
                provider_message = result.get("remark") or result.get("error")
                raise ValueError(
                    str(provider_message or "Response did not contain a valid road list")
                )

            return result

        except urllib.error.HTTPError as exc:
            last_error = f"Provider returned HTTP {exc.code}"
            if exc.code not in (429, 500, 502, 503, 504):
                break

        except (
            urllib.error.URLError,
            TimeoutError,
            UnicodeDecodeError,
            json.JSONDecodeError,
            ValueError,
        ) as exc:
            last_error = str(exc)

        if attempt < 2:
            time.sleep(attempt + 1)

    raise HTTPException(
        status_code=502,
        detail=f"Road-data provider temporarily unavailable after 3 attempts: {last_error}",
    )




@app.get("/")
def root():
    return {
        "name": "ROADNEX AI API",
        "status": "online",
        "version": "0.1.0",
        "documentation": "/docs",
    }


@app.get("/api/health")
def health():
    with get_connection() as connection:
        connection.execute("SELECT 1")

    return {
        "status": "healthy",
        "database": "connected",
        "inspection_storage": "ready",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/api/inspections", status_code=201)
async def create_inspection(
    country: str = Form(...),
    city: str = Form(...),
    road_name: str = Form(...),
    defect_type: str = Form(...),
    severity: str = Form(...),
    latitude: float | None = Form(None),
    longitude: float | None = Form(None),
    notes: str = Form(""),
    image: UploadFile = File(...),
):
    country = country.strip()
    city = city.strip()
    road_name = road_name.strip()
    defect_type = defect_type.strip()
    severity = severity.strip().lower()

    if not all([country, city, road_name, defect_type]):
        raise HTTPException(400, "Country, city, road and defect type are required.")

    if severity not in {"low", "moderate", "high", "critical"}:
        raise HTTPException(
            400,
            "Severity must be low, moderate, high or critical."
        )

    if (latitude is None) != (longitude is None):
        raise HTTPException(400, "Provide both latitude and longitude.")

    if latitude is not None:
        if not -90 <= latitude <= 90 or not -180 <= longitude <= 180:
            raise HTTPException(400, "Coordinates are outside valid ranges.")

    data = await image.read(MAX_IMAGE_SIZE + 1)

    if not data:
        raise HTTPException(400, "The uploaded image is empty.")

    if len(data) > MAX_IMAGE_SIZE:
        raise HTTPException(413, "Image must be 10 MB or smaller.")

    try:
        with Image.open(BytesIO(data)) as picture:
            picture.verify()
            image_format = picture.format
    except (UnidentifiedImageError, OSError):
        raise HTTPException(400, "The uploaded file is not a valid image.")

    if image_format not in ALLOWED_FORMATS:
        raise HTTPException(400, "Only JPEG, PNG and WEBP images are supported.")

    inspection_id = f"RNX-{uuid4().hex[:12].upper()}"

    cloud_name = os.getenv("CLOUDINARY_CLOUD_NAME", "").strip()
    api_key = os.getenv("CLOUDINARY_API_KEY", "").strip()
    api_secret = os.getenv("CLOUDINARY_API_SECRET", "").strip()

    if not all((cloud_name, api_key, api_secret)):
        raise HTTPException(503, "Image storage is not configured.")

    cloudinary.config(
        cloud_name=cloud_name,
        api_key=api_key,
        api_secret=api_secret,
        secure=True,
    )

    try:
        upload_result = cloudinary.uploader.upload(
            BytesIO(data),
            folder="roadnex/inspections",
            public_id=inspection_id,
            resource_type="image",
            overwrite=False,
        )
        image_path = upload_result["secure_url"]
    except Exception:
        raise HTTPException(502, "Could not store the inspection image. Please try again.")

    created_at = datetime.now(timezone.utc).isoformat()

    try:
        with get_connection() as connection:
            connection.execute("""
                INSERT INTO inspections (
                    id, country, city, road_name, defect_type,
                    severity, latitude, longitude, notes,
                    image_path, image_format, status, verified,
                    created_at, evidence_type
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                inspection_id,
                country,
                city,
                road_name,
                defect_type,
                severity,
                latitude,
                longitude,
                notes.strip(),
                image_path,
                image_format,
                "Pending review",
                0,
                created_at,
                "user_submitted",
            ))
            connection.commit()
    except Exception:
        try:
            cloudinary.uploader.destroy(
                f"roadnex/inspections/{inspection_id}",
                resource_type="image",
            )
        except Exception:
            pass
        raise

    return {
        "message": "Inspection evidence submitted successfully.",
        "inspection": {
            "id": inspection_id,
            "country": country,
            "city": city,
            "road_name": road_name,
            "defect_type": defect_type,
            "severity": severity,
            "latitude": latitude,
            "longitude": longitude,
            "notes": notes.strip(),
            "image_url": image_path,
            "status": "Pending review",
            "verified": False,
            "evidence_type": "user_submitted",
            "created_at": created_at,
        },
    }


@app.get("/api/inspections")
def list_inspections(
    country: str | None = None,
    city: str | None = None,
    status: str | None = None,
    limit: int = 100,
):
    limit = max(1, min(limit, 500))

    query = "SELECT * FROM inspections WHERE archived_at IS NULL"
    parameters = []

    if country:
        query += " AND country = ?"
        parameters.append(country)

    if city:
        query += " AND city = ?"
        parameters.append(city)

    if status:
        query += " AND status = ?"
        parameters.append(status)

    query += " ORDER BY created_at DESC LIMIT ?"
    parameters.append(limit)

    with get_connection() as connection:
        rows = connection.execute(query, parameters).fetchall()

    return {
        "count": len(rows),
        "inspections": [
            {
                **dict(row),
                "verified": bool(row["verified"]),
                "image_url": row["image_path"],
            }
            for row in rows
        ],
    }


@app.get("/api/inspections/{inspection_id}")
def get_inspection(inspection_id: str):
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM inspections WHERE id = ?",
            (inspection_id,),
        ).fetchone()

    if row is None:
        raise HTTPException(404, "Inspection not found.")

    result = dict(row)
    result["verified"] = bool(result["verified"])
    result["image_url"] = result["image_path"]
    return result



class ReviewRequest(BaseModel):
    action: str
    notes: str | None = None


@app.post("/api/inspections/{inspection_id}/review")
def review_inspection(
    inspection_id: str,
    payload: ReviewRequest,
    x_admin_token: str | None = Header(default=None, alias="X-Admin-Token"),
):
    expected_token = os.getenv("ROADNEX_ADMIN_TOKEN")

    if not expected_token:
        raise HTTPException(503, "Administrator authentication is not configured.")

    if not x_admin_token or not secrets.compare_digest(
        x_admin_token, expected_token
    ):
        raise HTTPException(401, "Invalid administrator credentials.")

    action = payload.action.strip().lower()
    notes = (payload.notes or "").strip()

    if action not in {"verify", "reject"}:
        raise HTTPException(400, "Action must be verify or reject.")

    if action == "reject" and not notes:
        raise HTTPException(400, "A rejection reason is required.")

    new_status = "Verified" if action == "verify" else "Rejected"
    verified = 1 if action == "verify" else 0
    reviewed_at = datetime.now(timezone.utc).isoformat()

    with get_connection() as connection:
        row = connection.execute(
            "SELECT status FROM inspections WHERE id = ?",
            (inspection_id,),
        ).fetchone()

        if row is None:
            raise HTTPException(404, "Inspection not found.")

        if row["status"] != "Pending review":
            raise HTTPException(409, "This report has already been reviewed.")

        connection.execute(
            """
            UPDATE inspections
            SET status = ?, verified = ?, review_notes = ?,
                reviewed_at = ?, reviewed_by = ?
            WHERE id = ?
            """,
            (
                new_status,
                verified,
                notes or None,
                reviewed_at,
                "ROADNEX Administrator",
                inspection_id,
            ),
        )
        connection.commit()

    return {
        "message": f"Inspection {new_status.lower()} successfully.",
        "inspection_id": inspection_id,
        "status": new_status,
        "verified": bool(verified),
        "review_notes": notes or None,
        "reviewed_at": reviewed_at,
        "reviewed_by": "ROADNEX Administrator",
    }




class ArchiveRequest(BaseModel):
    reason: str


@app.post("/api/inspections/{inspection_id}/archive")
def archive_inspection(
    inspection_id: str,
    payload: ArchiveRequest,
    x_admin_token: str | None = Header(default=None, alias="X-Admin-Token"),
):
    expected_token = os.getenv("ROADNEX_ADMIN_TOKEN")

    if not expected_token:
        raise HTTPException(503, "Administrator authentication is not configured.")

    if not x_admin_token or not secrets.compare_digest(
        x_admin_token, expected_token
    ):
        raise HTTPException(401, "Invalid administrator credentials.")

    reason = payload.reason.strip()
    if not reason:
        raise HTTPException(400, "An archive reason is required.")

    archived_at = datetime.now(timezone.utc).isoformat()

    with get_connection() as connection:
        row = connection.execute(
            "SELECT archived_at FROM inspections WHERE id = ?",
            (inspection_id,),
        ).fetchone()

        if row is None:
            raise HTTPException(404, "Inspection not found.")

        if row["archived_at"] is not None:
            raise HTTPException(409, "This inspection is already archived.")

        connection.execute(
            """
            UPDATE inspections
            SET archived_at = ?, archived_by = ?, archived_reason = ?
            WHERE id = ?
            """,
            (
                archived_at,
                "ROADNEX Administrator",
                reason,
                inspection_id,
            ),
        )
        connection.commit()

    return {
        "message": "Inspection archived successfully.",
        "inspection_id": inspection_id,
        "archived_at": archived_at,
        "archived_by": "ROADNEX Administrator",
        "archived_reason": reason,
    }


@app.get("/api/analytics/inspections")
def inspection_analytics(country: str | None = None, city: str | None = None):
    filters = []
    values = []

    if country:
        filters.append("country = ?")
        values.append(country)

    if city:
        filters.append("city = ?")
        values.append(city)

    where_clause = f" WHERE {' AND '.join(filters)}" if filters else ""

    with get_connection() as connection:
        total = connection.execute(
            f"SELECT COUNT(*) FROM inspections{where_clause}",
            values
        ).fetchone()[0]

        pending = connection.execute(
            f"SELECT COUNT(*) FROM inspections{where_clause}"
            + (" AND " if where_clause else " WHERE ")
            + "verified = 0",
            values
        ).fetchone()[0]

        verified = connection.execute(
            f"SELECT COUNT(*) FROM inspections{where_clause}"
            + (" AND " if where_clause else " WHERE ")
            + "verified = 1",
            values
        ).fetchone()[0]

        severity_rows = connection.execute(
            f"""
            SELECT severity, COUNT(*) AS total
            FROM inspections
            {where_clause}
            GROUP BY severity
            """,
            values
        ).fetchall()

    return {
        "total_inspections": total,
        "pending_review": pending,
        "verified_inspections": verified,
        "by_severity": {
            row["severity"]: row["total"] for row in severity_rows
        },
        "country": country,
        "city": city,
        "source": "ROADNEX inspection database",
    }

app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")
