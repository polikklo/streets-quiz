import { useState } from 'react';
import { MapContainer, TileLayer, Polyline, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import './QuizMap.css';

delete L.Icon.Default.prototype._getIconUrl;

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export default function QuizMap({ coords }) {
  const [error, setError] = useState(false);

  function MapErrorHandler() {
    useMapEvents({ tileloaderror: () => setError(true) });
    return null;
  }

  // coords is now array of arrays: [[lat, lng], ...] per fragment
  const center = getCenter(coords);

  return (
    <div className="quiz-map">
      {error && <div className="quiz-map__notice">Нет сети</div>}
      <MapContainer center={center} zoom={15} minZoom={13} maxZoom={19} className="quiz-map__map" zoomControl={false} attributionControl={false}>
        <MapErrorHandler />
        <TileLayer url={TILE_URL} attribution={ATTRIBUTION} />
        {coords.length > 0 && coords.map((line, i) => (
          <Polyline key={i} positions={line} color="#D9652B" weight={6} opacity={1} />
        ))}
      </MapContainer>
    </div>
  );
}

function getCenter(coords) {
  if (!coords || coords.length === 0) return [59.96, 30.32];
  // coords is now array of arrays (fragments)
  const allPoints = coords.flat();
  if (allPoints.length === 0) return [59.96, 30.32];
  const latSum = allPoints.reduce((s, c) => s + c[0], 0);
  const lngSum = allPoints.reduce((s, c) => s + c[1], 0);
  return [latSum / allPoints.length, lngSum / allPoints.length];
}
