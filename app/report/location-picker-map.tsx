'use client';

import * as React from 'react';
import L from 'leaflet';
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

interface LocationPickerMapProps {
  lat: number;
  lng: number;
  onChange: (coords: { lat: number; lng: number }) => void;
}

const pickerIcon = L.divIcon({
  html: `
    <div style="
      width: 28px;
      height: 28px;
      border-radius: 9999px;
      background: #047857;
      border: 3px solid #ffffff;
      box-shadow: 0 0 0 4px rgba(4, 120, 87, 0.28), 0 4px 10px rgba(15, 23, 42, 0.35);
      display: flex;
      align-items: center;
      justify-content: center;
    ">
      <div style="width: 8px; height: 8px; border-radius: 9999px; background: #ffffff;"></div>
    </div>
  `,
  className: 'meramohalla-pin',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function ClickAndRecenter({
  lat,
  lng,
  onChange,
}: {
  lat: number;
  lng: number;
  onChange: (coords: { lat: number; lng: number }) => void;
}) {
  const map = useMap();

  useMapEvents({
    click(event) {
      onChange({
        lat: Number(event.latlng.lat.toFixed(5)),
        lng: Number(event.latlng.lng.toFixed(5)),
      });
    },
  });

  React.useEffect(() => {
    map.panTo([lat, lng], { animate: true, duration: 0.4 });
  }, [map, lat, lng]);

  return null;
}

export default function LocationPickerMap({
  lat,
  lng,
  onChange,
}: LocationPickerMapProps) {
  return (
    <MapContainer
      center={[lat, lng]}
      zoom={14}
      scrollWheelZoom
      className="h-full w-full z-0"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickAndRecenter lat={lat} lng={lng} onChange={onChange} />
      <Marker
        position={[lat, lng]}
        icon={pickerIcon}
        draggable
        eventHandlers={{
          dragend(event) {
            const marker = event.target as L.Marker;
            const pos = marker.getLatLng();
            onChange({
              lat: Number(pos.lat.toFixed(5)),
              lng: Number(pos.lng.toFixed(5)),
            });
          },
        }}
      />
    </MapContainer>
  );
}
