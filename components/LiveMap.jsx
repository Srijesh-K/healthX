'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import 'leaflet/dist/leaflet.css';
import { Bed, HeartPulse, Activity, Ambulance, Navigation, Phone, ExternalLink, Send } from 'lucide-react';

export default function LiveMap({ hospitals = [], selectedHospital = null, onSelectHospital, userRole = '' }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef({});
  const [L, setL] = useState(null);

  // Load Leaflet on client side
  useEffect(() => {
    import('leaflet').then((leaflet) => {
      setL(leaflet.default);
    });
  }, []);

  // Initialize Map
  useEffect(() => {
    if (!L || !mapContainerRef.current || mapInstanceRef.current) return;

    // Center on Bangalore or centroid of hospitals
    const defaultCenter = [12.9716, 77.5946];
    const map = L.map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: 12,
      zoomControl: true,
    });

    // Dark styled tile layer (CartoDB Dark Matter)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://carto.com/">CARTO</a>, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [L]);

  // Update Markers whenever hospitals list changes
  useEffect(() => {
    if (!L || !mapInstanceRef.current || !hospitals) return;

    const map = mapInstanceRef.current;
    const currentMarkers = markersRef.current;

    // Remove obsolete markers
    Object.keys(currentMarkers).forEach((id) => {
      if (!hospitals.find((h) => h.id === parseInt(id, 10))) {
        currentMarkers[id].remove();
        delete currentMarkers[id];
      }
    });

    // Add or update markers
    hospitals.forEach((h) => {
      const color = h.stats?.statusColor || 'green';
      const availRate = h.stats?.availabilityRate ?? 50;

      const markerColorHex =
        color === 'green' ? '#10b981' : color === 'amber' ? '#f59e0b' : '#ef4444';

      const customHtml = `
        <div style="position: relative; display: flex; align-items: center; justify-content: center; cursor: pointer;">
          <div style="
            width: 38px;
            height: 38px;
            border-radius: 50%;
            background-color: #0f172a;
            border: 3px solid ${markerColorHex};
            box-shadow: 0 0 15px ${markerColorHex}88;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #ffffff;
            font-weight: 800;
            font-size: 11px;
            transition: transform 0.2s;
          ">
            ${Math.round(availRate)}%
          </div>
          <div style="
            position: absolute;
            bottom: -6px;
            width: 0; 
            height: 0; 
            border-left: 6px solid transparent;
            border-right: 6px solid transparent;
            border-top: 6px solid ${markerColorHex};
          "></div>
        </div>
      `;

      const customIcon = L.divIcon({
        html: customHtml,
        className: 'custom-hospital-marker',
        iconSize: [38, 44],
        iconAnchor: [19, 44],
        popupAnchor: [0, -42],
      });

      const popupHtml = `
        <div style="font-family: ui-sans-serif, system-ui, sans-serif; color: #0f172a; width: 260px; padding: 4px;">
          <div style="border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 8px;">
            <h4 style="font-weight: 700; font-size: 14px; margin: 0 0 4px 0; color: #0f172a;">${h.name}</h4>
            <p style="font-size: 11px; color: #64748b; margin: 0;">${h.address || ''}</p>
            ${h.phone ? `<p style="font-size: 11px; color: #0d9488; margin: 2px 0 0 0; font-weight: 600;">📞 ${h.phone}</p>` : ''}
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; font-size: 12px; margin-bottom: 10px;">
            <div style="background: #f1f5f9; padding: 6px 8px; border-radius: 6px;">
              <span style="font-size: 10px; color: #64748b; display: block; text-transform: uppercase;">General Beds</span>
              <strong style="color: #0f172a;">${h.resources?.general_bed?.available ?? 0}</strong> <span style="font-size: 10px; color: #94a3b8;">/ ${h.resources?.general_bed?.total ?? 0}</span>
            </div>
            <div style="background: #f1f5f9; padding: 6px 8px; border-radius: 6px;">
              <span style="font-size: 10px; color: #64748b; display: block; text-transform: uppercase;">ICU Beds</span>
              <strong style="color: #0f172a;">${h.resources?.icu_bed?.available ?? 0}</strong> <span style="font-size: 10px; color: #94a3b8;">/ ${h.resources?.icu_bed?.total ?? 0}</span>
            </div>
            <div style="background: #f1f5f9; padding: 6px 8px; border-radius: 6px;">
              <span style="font-size: 10px; color: #64748b; display: block; text-transform: uppercase;">Ventilators</span>
              <strong style="color: #0f172a;">${h.resources?.ventilator?.available ?? 0}</strong> <span style="font-size: 10px; color: #94a3b8;">/ ${h.resources?.ventilator?.total ?? 0}</span>
            </div>
            <div style="background: #f1f5f9; padding: 6px 8px; border-radius: 6px;">
              <span style="font-size: 10px; color: #64748b; display: block; text-transform: uppercase;">Ambulances</span>
              <strong style="color: #0f172a;">${h.resources?.ambulance?.available ?? 0}</strong> <span style="font-size: 10px; color: #94a3b8;">/ ${h.resources?.ambulance?.total ?? 0}</span>
            </div>
          </div>

          <a href="/search?target=${h.id}" style="
            display: block;
            text-align: center;
            background: #0d9488;
            color: #ffffff;
            font-size: 12px;
            font-weight: 600;
            padding: 6px 10px;
            border-radius: 6px;
            text-decoration: none;
          ">
            Dispatch Referral Here ➔
          </a>
        </div>
      `;

      if (currentMarkers[h.id]) {
        currentMarkers[h.id].setLatLng([h.latitude, h.longitude]);
        currentMarkers[h.id].setIcon(customIcon);
        currentMarkers[h.id].setPopupContent(popupHtml);
      } else {
        const marker = L.marker([h.latitude, h.longitude], { icon: customIcon })
          .addTo(map)
          .bindPopup(popupHtml);

        marker.on('click', () => {
          if (onSelectHospital) {
            onSelectHospital(h);
          }
        });

        currentMarkers[h.id] = marker;
      }
    });

    // If selectedHospital provided, pan to it
    if (selectedHospital && currentMarkers[selectedHospital.id]) {
      map.flyTo([selectedHospital.latitude, selectedHospital.longitude], 14, { duration: 1.2 });
      currentMarkers[selectedHospital.id].openPopup();
    }
  }, [L, hospitals, selectedHospital, onSelectHospital]);

  return (
    <div className="relative w-full h-full min-h-[500px] rounded-2xl overflow-hidden shadow-2xl border border-slate-800">
      <div ref={mapContainerRef} className="w-full h-full min-h-[500px] z-10" />

      {/* Map Legend */}
      <div className="absolute top-4 right-4 z-20 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 p-3 rounded-xl shadow-xl text-xs space-y-2 text-slate-200">
        <span className="font-bold text-[11px] uppercase tracking-wider text-slate-400 block mb-1">
          Bed Availability
        </span>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50" />
          <span>&gt; 30% Available (Optimal)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-amber-500 shadow-sm shadow-amber-500/50" />
          <span>10% – 30% (Constrained)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-red-500 shadow-sm shadow-red-500/50" />
          <span>&lt; 10% (Critical Depletion)</span>
        </div>
      </div>
    </div>
  );
}
