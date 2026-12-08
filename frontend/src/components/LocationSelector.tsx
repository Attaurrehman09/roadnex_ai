type City = { name: string; center: [number, number] };

export const locationData: Record<string, City[]> = {
  Pakistan: [
    { name: "Hyderabad", center: [25.396, 68.3578] },
    { name: "Karachi", center: [24.8607, 67.0011] },
    { name: "Lahore", center: [31.5204, 74.3587] },
    { name: "Islamabad", center: [33.6844, 73.0479] },
    { name: "Peshawar", center: [34.0151, 71.5249] },
    { name: "Quetta", center: [30.1798, 66.975] },
  ],
  "United States": [
    { name: "New York", center: [40.7128, -74.006] },
    { name: "Los Angeles", center: [34.0522, -118.2437] },
    { name: "Chicago", center: [41.8781, -87.6298] },
    { name: "Houston", center: [29.7604, -95.3698] },
    { name: "Dallas", center: [32.7767, -96.797] },
    { name: "San Francisco", center: [37.7749, -122.4194] },
    { name: "Washington DC", center: [38.9072, -77.0369] },
    { name: "Boston", center: [42.3601, -71.0589] },
  ],
  Canada: [
    { name: "Toronto", center: [43.6532, -79.3832] },
    { name: "Vancouver", center: [49.2827, -123.1207] },
    { name: "Montreal", center: [45.5019, -73.5674] },
  ],
  Mexico: [
    { name: "Mexico City", center: [19.4326, -99.1332] },
  ],
  Brazil: [
    { name: "Sao Paulo", center: [-23.5505, -46.6333] },
    { name: "Rio de Janeiro", center: [-22.9068, -43.1729] },
  ],
  Argentina: [{ name: "Buenos Aires", center: [-34.6037, -58.3816] }],
  Chile: [{ name: "Santiago", center: [-33.4489, -70.6693] }],
  Colombia: [{ name: "Bogota", center: [4.711, -74.0721] }],
  "United Kingdom": [
    { name: "London", center: [51.5072, -0.1276] },
    { name: "Manchester", center: [53.4808, -2.2426] },
    { name: "Birmingham", center: [52.4862, -1.8904] },
  ],
  Germany: [
    { name: "Berlin", center: [52.52, 13.405] },
    { name: "Munich", center: [48.1351, 11.582] },
    { name: "Hamburg", center: [53.5511, 9.9937] },
  ],
  France: [{ name: "Paris", center: [48.8566, 2.3522] }],
  Italy: [{ name: "Rome", center: [41.9028, 12.4964] }],
  Spain: [{ name: "Madrid", center: [40.4168, -3.7038] }],
  Netherlands: [{ name: "Amsterdam", center: [52.3676, 4.9041] }],
  UAE: [
    { name: "Dubai", center: [25.2048, 55.2708] },
    { name: "Abu Dhabi", center: [24.4539, 54.3773] },
    { name: "Sharjah", center: [25.3463, 55.4209] },
  ],
  "Saudi Arabia": [
    { name: "Riyadh", center: [24.7136, 46.6753] },
    { name: "Jeddah", center: [21.4858, 39.1925] },
  ],
  Qatar: [{ name: "Doha", center: [25.2854, 51.531] }],
  Oman: [{ name: "Muscat", center: [23.588, 58.3829] }],
  India: [
    { name: "Mumbai", center: [19.076, 72.8777] },
    { name: "Delhi", center: [28.6139, 77.209] },
    { name: "Bengaluru", center: [12.9716, 77.5946] },
  ],
  China: [
    { name: "Beijing", center: [39.9042, 116.4074] },
    { name: "Shanghai", center: [31.2304, 121.4737] },
  ],
  Japan: [{ name: "Tokyo", center: [35.6762, 139.6503] }],
  Singapore: [{ name: "Singapore", center: [1.3521, 103.8198] }],
  Malaysia: [{ name: "Kuala Lumpur", center: [3.139, 101.6869] }],
  Indonesia: [{ name: "Jakarta", center: [-6.2088, 106.8456] }],
  "South Korea": [{ name: "Seoul", center: [37.5665, 126.978] }],
  "South Africa": [
    { name: "Johannesburg", center: [-26.2041, 28.0473] },
    { name: "Cape Town", center: [-33.9249, 18.4241] },
    { name: "Durban", center: [-29.8587, 31.0218] },
    { name: "Pretoria", center: [-25.7479, 28.2293] },
  ],
  Egypt: [{ name: "Cairo", center: [30.0444, 31.2357] }],
  Nigeria: [{ name: "Lagos", center: [6.5244, 3.3792] }],
  Kenya: [{ name: "Nairobi", center: [-1.2921, 36.8219] }],
  Morocco: [{ name: "Casablanca", center: [33.5731, -7.5898] }],
  Australia: [
    { name: "Sydney", center: [-33.8688, 151.2093] },
    { name: "Melbourne", center: [-37.8136, 144.9631] },
    { name: "Brisbane", center: [-27.4698, 153.0251] },
  ],
  "New Zealand": [{ name: "Auckland", center: [-36.8509, 174.7645] }],
};

type Props = {
  country: string;
  city: string;
  onCountryChange: (value: string) => void;
  onCityChange: (value: string) => void;
};

export default function LocationSelector({
  country, city, onCountryChange, onCityChange,
}: Props) {
  const cities = locationData[country] || [];

  return (
    <div className="location-selector">
      <label>
        <span>COUNTRY</span>
        <select value={country} onChange={(e) => onCountryChange(e.target.value)}>
          {Object.keys(locationData).sort().map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </select>
      </label>
      <label>
        <span>CITY</span>
        <select value={city} onChange={(e) => onCityChange(e.target.value)}>
          {cities.map((item) => (
            <option key={item.name} value={item.name}>{item.name}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
