'use client';

import * as React from 'react';
import Link from 'next/link';
import L from 'leaflet';
import {
  Circle,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import type { IssueRow } from '@/lib/types/database';
import type { AreaSummaryStat } from '@/lib/constants/area-analytics';
import {
  CATEGORY_META,
  DEPARTMENT_LABELS,
  KARACHI_CENTER,
  KARACHI_DEFAULT_ZOOM,
  STATUS_META,
  formatRelativeTime,
} from '@/lib/constants/issues';

interface KarachiLeafletMapProps {
  issues: IssueRow[];
  areaSummaries: AreaSummaryStat[];
  showAreaOverlays: boolean;
  hotspotIssueIds: Set<string>;
  hotspotCrimeIds: Set<string>;
  selectedIssueId: string | null;
  focusedArea: string | null;
  onSelectIssue: (issueId: string) => void;
  onFocusArea: (area: string) => void;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function createPinIcon(
  issue: IssueRow,
  isHotspot: boolean,
  isSelected: boolean
): L.DivIcon {
  const meta = CATEGORY_META[issue.category];
  const isFixed = issue.status === 'fixed';
  const fill = isFixed ? '#059669' : meta.color;
  const size = isSelected ? 34 : isHotspot ? 30 : 26;
  const ring = isHotspot
    ? 'box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.45), 0 3px 10px rgba(15, 23, 42, 0.35);'
    : isSelected
      ? 'box-shadow: 0 0 0 4px rgba(4, 120, 87, 0.35), 0 4px 12px rgba(15, 23, 42, 0.35);'
      : 'box-shadow: 0 2px 6px rgba(15, 23, 42, 0.3);';

  const symbol = isFixed ? '✓' : isHotspot ? '!' : String(issue.urgency);

  const html = `
    <div style="
      width: ${size}px;
      height: ${size}px;
      border-radius: 9999px;
      background: ${fill};
      border: 2.5px solid #ffffff;
      color: #ffffff;
      font-size: ${isSelected ? 13 : 11}px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
      transition: transform 150ms ease;
      ${ring}
    ">${symbol}</div>
  `;

  return L.divIcon({
    html,
    className: 'meramohalla-pin',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2 + 4)],
  });
}

function createAreaSummaryIcon(summary: AreaSummaryStat): L.DivIcon {
  const hasOpen = summary.openCount > 0;
  const borderColor = summary.openCount >= 3 ? '#d97706' : hasOpen ? '#0f172a' : '#059669';
  const safeName = escapeHtml(summary.area);

  const html = `
    <div style="
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      padding: 4px 9px;
      border-radius: 9999px;
      background: rgba(255, 255, 255, 0.96);
      border: 2px solid ${borderColor};
      box-shadow: 0 4px 12px rgba(15, 23, 42, 0.22);
      font-size: 11px;
      font-weight: 700;
      color: #0f172a;
      transform: translate(-50%, -50%);
    ">
      <span>${safeName}</span>
      <span style="color: #b45309;">${summary.openCount} open</span>
      <span style="color: #cbd5e1;">·</span>
      <span style="color: #047857;">${summary.fixedCount} fixed</span>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'meramohalla-pin',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -14],
  });
}

function MapCameraController({
  selectedIssue,
  focusedAreaSummary,
}: {
  selectedIssue: IssueRow | null;
  focusedAreaSummary: AreaSummaryStat | null;
}) {
  const map = useMap();

  React.useEffect(() => {
    if (!selectedIssue) return;
    map.flyTo(
      [selectedIssue.lat, selectedIssue.lng],
      Math.max(map.getZoom(), 14),
      { duration: 0.55 }
    );
  }, [map, selectedIssue]);

  React.useEffect(() => {
    if (!focusedAreaSummary) return;
    map.flyTo(
      [focusedAreaSummary.centerLat, focusedAreaSummary.centerLng],
      13,
      { duration: 0.6 }
    );
  }, [map, focusedAreaSummary]);

  return null;
}

export default function KarachiLeafletMap({
  issues,
  areaSummaries,
  showAreaOverlays,
  hotspotIssueIds,
  hotspotCrimeIds,
  selectedIssueId,
  focusedArea,
  onSelectIssue,
  onFocusArea,
}: KarachiLeafletMapProps) {
  const selectedIssue = React.useMemo(
    () => issues.find((item) => item.id === selectedIssueId) ?? null,
    [issues, selectedIssueId]
  );

  const focusedAreaSummary = React.useMemo(
    () =>
      focusedArea && focusedArea !== 'all'
        ? areaSummaries.find((a) => a.area === focusedArea) ?? null
        : null,
    [areaSummaries, focusedArea]
  );

  const hotspotCrimeIssues = React.useMemo(
    () => issues.filter((item) => hotspotCrimeIds.has(item.id)),
    [issues, hotspotCrimeIds]
  );

  return (
    <MapContainer
      center={KARACHI_CENTER}
      zoom={KARACHI_DEFAULT_ZOOM}
      scrollWheelZoom
      className="h-full w-full z-0"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <MapCameraController
        selectedIssue={selectedIssue}
        focusedAreaSummary={focusedAreaSummary}
      />

      {/* 150 m SQL Hotspot highlights (Priority: police + power) */}
      {hotspotCrimeIssues.map((crime) => (
        <Circle
          key={`hotspot-zone-${crime.id}`}
          center={[crime.lat, crime.lng]}
          radius={150}
          pathOptions={{
            color: '#d97706',
            weight: 2,
            dashArray: '6 4',
            fillColor: '#f59e0b',
            fillOpacity: 0.18,
          }}
        />
      ))}

      {/* Optional Area Summary Pills showing Open/Fixed & Responsible Departments directly on Map */}
      {showAreaOverlays &&
        areaSummaries.map((summary) => (
          <Marker
            key={`area-summary-${summary.area}`}
            position={[summary.centerLat, summary.centerLng]}
            icon={createAreaSummaryIcon(summary)}
            zIndexOffset={500}
          >
            <Popup maxWidth={310} minWidth={250}>
              <div className="space-y-2.5 py-0.5 text-slate-900">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900">
                    {summary.area}
                  </h4>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    {summary.totalCount} total
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                  <div className="rounded-md border border-amber-200 bg-amber-50 py-1">
                    <p className="text-amber-800">Open</p>
                    <p className="text-sm font-bold text-amber-950">
                      {summary.openCount}
                    </p>
                  </div>
                  <div className="rounded-md border border-emerald-200 bg-emerald-50 py-1">
                    <p className="text-emerald-800">Resolved</p>
                    <p className="text-sm font-bold text-emerald-950">
                      {summary.fixedCount}
                    </p>
                  </div>
                  <div className="rounded-md border border-slate-200 bg-slate-50 py-1">
                    <p className="text-slate-600">Solved %</p>
                    <p className="text-sm font-bold text-slate-900">
                      {summary.resolutionRate}%
                    </p>
                  </div>
                </div>

                {summary.openDepartments.length > 0 ? (
                  <div className="space-y-1 border-t border-slate-100 pt-2">
                    <p className="text-[11px] font-semibold text-slate-700">
                      Departments responsible for unresolved issues:
                    </p>
                    <ul className="space-y-1 text-[11px]">
                      {summary.openDepartments.map((dept) => (
                        <li
                          key={dept.department}
                          className="flex items-center justify-between gap-2 rounded bg-slate-50 px-2 py-1"
                        >
                          <span className="font-medium text-slate-800">
                            {dept.label}
                          </span>
                          <span className="font-bold text-amber-800">
                            {dept.openCount} open
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-[11px] font-medium text-emerald-900">
                    All reported issues in {summary.area} are currently resolved.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => onFocusArea(summary.area)}
                  className="w-full rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  Filter map to {summary.area}
                </button>
              </div>
            </Popup>
          </Marker>
        ))}

      {/* Issue Pins */}
      {issues.map((issue) => {
        const isHotspot = hotspotIssueIds.has(issue.id);
        const isSelected = issue.id === selectedIssueId;
        const cat = CATEGORY_META[issue.category];
        const status = STATUS_META[issue.status];
        const deptLabel = DEPARTMENT_LABELS[issue.department] ?? issue.department;

        return (
          <Marker
            key={issue.id}
            position={[issue.lat, issue.lng]}
            icon={createPinIcon(issue, isHotspot, isSelected)}
            eventHandlers={{
              click: () => onSelectIssue(issue.id),
            }}
          >
            <Popup maxWidth={300} minWidth={240}>
              <div className="space-y-2 py-0.5 text-slate-900">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${cat.bgClass} ${cat.textClass} ${cat.borderClass}`}
                  >
                    {cat.label}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${status.bgClass} ${status.textClass} ${status.borderClass}`}
                  >
                    {status.label}
                  </span>
                  <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    Urgency {issue.urgency}/5
                  </span>
                </div>

                {isHotspot && (
                  <div className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-950">
                    Priority: police + power (within 150 m)
                  </div>
                )}

                <div>
                  <h4 className="text-sm font-bold leading-snug text-slate-900">
                    {issue.title}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {issue.summary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                  <span>
                    <strong className="text-slate-700">{issue.area}</strong> ·{' '}
                    {deptLabel}
                  </span>
                  <span>
                    {issue.report_count}{' '}
                    {issue.report_count === 1 ? 'report' : 'reports'} ·{' '}
                    {formatRelativeTime(issue.created_at)}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-0.5">
                  {issue.is_demo ? (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Demo data
                    </span>
                  ) : (
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                      Live report
                    </span>
                  )}
                  <Link
                    href={`/issues/${issue.id}`}
                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
                  >
                    View details →
                  </Link>
                </div>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
