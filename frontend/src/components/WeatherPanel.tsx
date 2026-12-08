import { useEffect, useState } from "react";

type WeatherData = {
  current: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    precipitation: number;
    rain: number;
    wind_speed_10m: number;
    weather_code: number;
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
  };
};

type Props = {
  country: string;
  city: string;
  center: [number, number];
};

function weatherDescription(code: number) {
  if (code === 0) return "Clear sky";
  if ([1, 2].includes(code)) return "Mainly clear / partly cloudy";
  if (code === 3) return "Overcast";
  if ([45, 48].includes(code)) return "Fog";
  if ([51, 53, 55, 56, 57].includes(code)) return "Drizzle";
  if ([61, 63, 65, 66, 67].includes(code)) return "Rain";
  if ([71, 73, 75, 77].includes(code)) return "Snow";
  if ([80, 81, 82].includes(code)) return "Rain showers";
  if ([85, 86].includes(code)) return "Snow showers";
  if ([95, 96, 99].includes(code)) return "Thunderstorm";
  return "Conditions unavailable";
}

export default function WeatherPanel({ country, city, center }: Props) {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadWeather() {
      setLoading(true);
      setError("");
      setWeather(null);

      const params = new URLSearchParams({
        latitude: String(center[0]),
        longitude: String(center[1]),
        current: "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,wind_speed_10m,weather_code",
        daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
        timezone: "auto",
        forecast_days: "3",
      });

      try {
        const response = await fetch(
          `https://api.open-meteo.com/v1/forecast?${params}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error(`Weather service returned HTTP ${response.status}`);
        }

        const data: WeatherData = await response.json();
        setWeather(data);
      } catch (err) {
        if (err instanceof Error && err.name !== "AbortError") {
          setError(err.message || "Unable to load weather.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadWeather();
    return () => controller.abort();
  }, [center[0], center[1]]);

  return (
    <section className="panel priority-panel" style={{ marginTop: 18 }}>
      <div className="panel-heading">
        <div>
          <h2>Weather & climate conditions</h2>
          <p>{city}, {country} · City-centre forecast</p>
        </div>
        <span className="ai-status">LIVE WEATHER</span>
      </div>

      {loading && <p className="empty-state">Loading current weather and forecast…</p>}

      {error && (
        <p className="empty-state">
          Weather could not be loaded: {error}. Check your internet connection and try again.
        </p>
      )}

      {weather && (
        <>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))",
            gap: 12,
            margin: "18px 0"
          }}>
            {[
              { label: "Temperature", value: `${Math.round(weather.current.temperature_2m)}°C` },
              { label: "Feels like", value: `${Math.round(weather.current.apparent_temperature)}°C` },
              { label: "Humidity", value: `${weather.current.relative_humidity_2m}%` },
              { label: "Wind speed", value: `${weather.current.wind_speed_10m} km/h` },
              { label: "Precipitation", value: `${weather.current.precipitation} mm` },
              { label: "Rain", value: `${weather.current.rain} mm` },
            ].map(item => (
              <div key={item.label} style={{
                background: "#17283a",
                border: "1px solid #2b4055",
                borderRadius: 8,
                padding: 15
              }}>
                <div style={{ color: "#9eb2c6", fontSize: 11 }}>{item.label}</div>
                <strong style={{ display: "block", fontSize: 23, marginTop: 8 }}>
                  {item.value}
                </strong>
              </div>
            ))}
          </div>

          <h3 style={{ marginTop: 24 }}>Three-day forecast</h3>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
            gap: 12
          }}>
            {weather.daily.time.map((date, index) => (
              <div key={date} style={{
                background: "#17283a",
                border: "1px solid #2b4055",
                borderRadius: 8,
                padding: 15
              }}>
                <strong>{new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
                  weekday: "short",
                  day: "numeric",
                  month: "short"
                })}</strong>
                <p style={{ color: "#9eb2c6", margin: "10px 0" }}>
                  {weatherDescription(weather.daily.weather_code[index])}
                </p>
                <strong>
                  {Math.round(weather.daily.temperature_2m_max[index])}° / {Math.round(weather.daily.temperature_2m_min[index])}°
                </strong>
                <p className="stat-foot">
                  Rain probability: {weather.daily.precipitation_probability_max[index] ?? "—"}%
                </p>
              </div>
            ))}
          </div>

          <p className="stat-foot" style={{ marginTop: 15 }}>
            Weather source: Open-Meteo · Current observation time: {weather.current.time}.
            Forecast conditions are environmental indicators, not measured road-flood reports.
          </p>
        </>
      )}
    </section>
  );
}
