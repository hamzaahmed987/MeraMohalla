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
  useMapEvents,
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
import { formatTrackingCode, getDaysOpen } from '@/lib/constants/tracking';
import { getCategoryGlyphSvg } from '@/components/icons/civic-glyphs';

interface KarachiLeafletMapProps {
  issues: IssueRow[];
  areaSummaries: AreaSummaryStat[];
  showAreaOverlays: boolean;
  nightMode: boolean;
  hotspotIssueIds: Set<string>;
  hotspotCrimeIds: Set<string>;
  selectedIssueId: string | null;
  focusedArea: string | null;
  resetSignal: number;
  userCoords: [number, number] | null;
  ctrlScrollHint: string;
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

function getPinBackground(
  issue: IssueRow,
  isHotspot: boolean,
  nightMode: boolean
): string {
  if (issue.status === 'fixed') return '#15803D';
  if (
    issue.category === 'snatching' ||
    issue.category === 'theft' ||
    issue.urgency >= 5
  ) {
    return '#C0392B';
  }
  if (issue.category === 'streetlight' && nightMode) return '#F59E0B';
  if (isHotspot || issue.status === 'in_progress') return '#D97706';
  return '#14532D';
}

function createPinIcon(
  issue: IssueRow,
  isHotspot: boolean,
  isSelected: boolean,
  nightMode: boolean,
  staggerIndex: number
): L.DivIcon {
  const fill = getPinBackground(issue, isHotspot, nightMode);
  const size = isSelected ? 38 : isHotspot ? 34 : 30;
  const glyphSvg = getCategoryGlyphSvg(
    issue.category,
    issue.category === 'streetlight' && nightMode ? '#1A1D1A' : '#F6F1E7',
    isSelected ? 18 : 15
  );

  const isUrgency5 = issue.urgency >= 5 && issue.status !== 'fixed';
  const isStreetlightNight =
    nightMode && issue.category === 'streetlight' && issue.status !== 'fixed';

  const glowStyle = isStreetlightNight
    ? 'box-shadow: 0 0 0 6px rgba(245, 158, 11, 0.35), 0 0 18px rgba(245, 158, 11, 0.85);'
    : isSelected
      ? 'box-shadow: 0 0 0 4px rgba(20, 83, 45, 0.35), 2px 3px 0 rgba(26, 29, 26, 0.45);'
      : isHotspot
        ? 'box-shadow: 0 0 0 3px rgba(217, 119, 6, 0.45), 2px 2px 0 rgba(26, 29, 26, 0.35);'
        : 'box-shadow: 2px 2px 0 rgba(26, 29, 26, 0.32);';

  const delayMs = Math.min(staggerIndex * 18, 280);

  const html = `
    <div class="${isUrgency5 ? 'pin-urgency-5' : ''}" style="
      width: ${size}px;
      height: ${size}px;
      border-radius: 9999px;
      background: ${fill};
      border: 2px solid ${nightMode ? '#F6F1E7' : '#1A1D1A'};
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
      animation: pin-drop 260ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms both;
      ${glowStyle}
    ">${glyphSvg}</div>
  `;

  return L.divIcon({
    html,
    className: 'meramohalla-pin',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2 + 4)],
  });
}

function createAreaClusterIcon(
  summary: AreaSummaryStat,
  nightMode: boolean
): L.DivIcon {
  const safeName = escapeHtml(summary.area);
  const bg = nightMode ? '#1A1D1A' : '#FDFBF7';
  const fg = nightMode ? '#F6F1E7' : '#1A1D1A';
  const border =
    summary.openCount >= 3
      ? '#C0392B'
      : summary.openCount > 0
        ? '#14532D'
        : '#15803D';

  const html = `
    <div style="
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      padding: 4px 9px;
      border-radius: 4px;
      background: ${bg};
      border: 1.5px solid ${border};
      box-shadow: 2px 2px 0 rgba(26, 29, 26, 0.25);
      font-family: var(--font-mono), monospace;
      font-size: 11px;
      font-weight: 600;
      color: ${fg};
      transform: translate(-50%, -50%);
    ">
      <span style="font-family: var(--font-sans), sans-serif; font-weight: 700;">${safeName}</span>
      <span style="color: ${summary.openCount > 0 ? '#D97706' : '#15803D'};">${summary.openCount} open</span>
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

function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    html: `<div style="width:16px;height:16px;border-radius:9999px;background:#14532D;border:3px solid #F6F1E7;box-shadow:0 0 0 5px rgba(20,83,45,0.28);"></div>`,
    className: 'meramohalla-pin',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

/**
 * Prevents page scroll-trapping: only zooms map on wheel when Ctrl / Cmd is held.
 */
function MapBehaviorController({
  selectedIssue,
  focusedAreaSummary,
  resetSignal,
  userCoords,
  onZoomChange,
  onWheelWithoutCtrl,
}: {
  selectedIssue: IssueRow | null;
  focusedAreaSummary: AreaSummaryStat | null;
  resetSignal: number;
  userCoords: [number, number] | null;
  onZoomChange: (zoom: number) => void;
  onWheelWithoutCtrl: () => void;
}) {
  const map = useMap();

  // Ensure Leaflet measures its container reliably on mount and resize
  React.useEffect(() => {
    const invalidate = () => {
      try {
        map.invalidateSize({ animate: false });
      } catch {
        // Ignore if unmounted
      }
    };
    const t1 = window.setTimeout(invalidate, 80);
    const t2 = window.setTimeout(invalidate, 350);

    const container = map.getContainer();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => invalidate());
      ro.observe(container);
    }

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro?.disconnect();
    };
  }, [map]);

  useMapEvents({
    zoomend: () => {
      onZoomChange(map.getZoom());
    },
  });

  // Ctrl+scroll wheel zoom handler (prevents scroll-jacking normal page scroll)
  React.useEffect(() => {
    const container = map.getContainer();
    function handleWheel(e: WheelEvent) {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 1 : -1;
        map.setZoom(map.getZoom() + delta);
      } else {
        onWheelWithoutCtrl();
      }
    }
    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, [map, onWheelWithoutCtrl]);

  // Selected issue flyTo (900ms)
  React.useEffect(() => {
    if (!selectedIssue) return;
    map.flyTo(
      [selectedIssue.lat, selectedIssue.lng],
      Math.max(map.getZoom(), 14),
      { duration: 0.9 }
    );
  }, [map, selectedIssue]);

  // Area filter flyTo
  React.useEffect(() => {
    if (!focusedAreaSummary) return;
    map.flyTo(
      [focusedAreaSummary.centerLat, focusedAreaSummary.centerLng],
      13,
      { duration: 0.75 }
    );
  }, [map, focusedAreaSummary]);

  // Reset Karachi view trigger
  React.useEffect(() => {
    if (resetSignal === 0) return;
    map.flyTo(KARACHI_CENTER, KARACHI_DEFAULT_ZOOM, { duration: 0.75 });
  }, [map, resetSignal]);

  // Near-me geolocation flyTo
  React.useEffect(() => {
    if (!userCoords) return;
    map.flyTo(userCoords, 14, { duration: 0.9 });
  }, [map, userCoords]);

  return null;
}

/**
 * Simple spatial collision filter so area plates never overlap each other.
 */
function filterNonOverlappingAreas(
  summaries: AreaSummaryStat[],
  zoom: number
): AreaSummaryStat[] {
  const minDistDeg = zoom <= 11 ? 0.045 : zoom === 12 ? 0.028 : 0.015;
  const accepted: AreaSummaryStat[] = [];

  for (const item of summaries) {
    const collides = accepted.some((other) => {
      const dLat = Math.abs(other.centerLat - item.centerLat);
      const dLng = Math.abs(other.centerLng - item.centerLng);
      return dLat < minDistDeg * 0.7 && dLng < minDistDeg * 1.4;
    });
    if (!collides) {
      accepted.push(item);
    }
  }
  return accepted;
}

export default function KarachiLeafletMap({
  issues,
  areaSummaries,
  showAreaOverlays,
  nightMode,
  hotspotIssueIds,
  hotspotCrimeIds,
  selectedIssueId,
  focusedArea,
  resetSignal,
  userCoords,
  ctrlScrollHint,
  onSelectIssue,
  onFocusArea,
}: KarachiLeafletMapProps) {
  const [zoom, setZoom] = React.useState(KARACHI_DEFAULT_ZOOM);
  const [showScrollHint, setShowScrollHint] = React.useState(false);
  const hintTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleWheelWithoutCtrl = React.useCallback(() => {
    setShowScrollHint(true);
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    hintTimerRef.current = setTimeout(() => setShowScrollHint(false), 1800);
  }, []);

  React.useEffect(() => {
    return () => {
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    };
  }, []);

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

  // Order pins so urgency-5 drops first
  const orderedIssues = React.useMemo(
    () => [...issues].sort((a, b) => b.urgency - a.urgency),
    [issues]
  );

  // Non-overlapping area labels (or cluster plates at zoom <= 11)
  const visibleAreaPlates = React.useMemo(() => {
    if (!showAreaOverlays && zoom > 11) return [];
    return filterNonOverlappingAreas(areaSummaries, zoom);
  }, [areaSummaries, showAreaOverlays, zoom]);

  const tileUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

  const tileAttribution =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

  return (
    <div
      className={`relative h-full w-full ${nightMode ? 'night-map-container' : ''}`}
      style={{ height: '100%', width: '100%', minHeight: '460px' }}
    >
      <MapContainer
        center={KARACHI_CENTER}
        zoom={KARACHI_DEFAULT_ZOOM}
        scrollWheelZoom={false}
        style={{ height: '100%', width: '100%', minHeight: '460px' }}
        className="z-0 h-full w-full"
      >
        <TileLayer attribution={tileAttribution} url={tileUrl} />

        <MapBehaviorController
          selectedIssue={selectedIssue}
          focusedAreaSummary={focusedAreaSummary}
          resetSignal={resetSignal}
          userCoords={userCoords}
          onZoomChange={setZoom}
          onWheelWithoutCtrl={handleWheelWithoutCtrl}
        />

        {/* User geolocation dot */}
        {userCoords && (
          <Marker
            position={userCoords}
            icon={createUserLocationIcon()}
            title="Your current location"
            alt="Your current location"
          />
        )}

        {/* 150 m Police + Power Hotspot circles */}
        {hotspotCrimeIssues.map((crime) => (
          <Circle
            key={`hotspot-zone-${crime.id}`}
            center={[crime.lat, crime.lng]}
            radius={150}
            pathOptions={{
              color: '#D97706',
              weight: 2,
              dashArray: '6 4',
              fillColor: '#D97706',
              fillOpacity: nightMode ? 0.25 : 0.14,
            }}
          />
        ))}

        {/* Non-overlapping Area Summary / Cluster Plates */}
        {visibleAreaPlates.map((summary) => (
          <Marker
            key={`area-plate-${summary.area}`}
            position={[summary.centerLat, summary.centerLng]}
            icon={createAreaClusterIcon(summary, nightMode)}
            title={`${summary.area}: ${summary.openCount} open, ${summary.fixedCount} fixed`}
            alt={`${summary.area}: ${summary.openCount} open`}
            zIndexOffset={400}
          >
            <Popup maxWidth={290} minWidth={230}>
              <div className="space-y-2.5 text-[var(--ink)]">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--hairline)] pb-1.5">
                  <h4 className="font-display text-[15px] font-bold">
                    {summary.area}
                  </h4>
                  <span className="font-mono text-[11px] font-semibold text-[var(--ink-muted)]">
                    {summary.totalCount} total
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[11px]">
                  <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--paper)] py-1">
                    <p className="text-[var(--ink-muted)]">Open</p>
                    <p className="text-[14px] font-bold text-[var(--haldi-amber-dark)]">
                      {summary.openCount}
                    </p>
                  </div>
                  <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--paper)] py-1">
                    <p className="text-[var(--ink-muted)]">Fixed</p>
                    <p className="text-[14px] font-bold text-[var(--fixed-green)]">
                      {summary.fixedCount}
                    </p>
                  </div>
                  <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--paper)] py-1">
                    <p className="text-[var(--ink-muted)]">Rate</p>
                    <p className="text-[14px] font-bold text-[var(--ink)]">
                      {summary.resolutionRate}%
                    </p>
                  </div>
                </div>

                {summary.openDepartments.length > 0 && (
                  <div className="space-y-1 border-t border-[var(--hairline)] pt-2">
                    <p className="text-[11px] font-semibold text-[var(--ink-soft)]">
                      Zimmedar mehkamay (Open):
                    </p>
                    <ul className="space-y-1 text-[11px]">
                      {summary.openDepartments.map((dept) => (
                        <li
                          key={dept.department}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="font-medium">{dept.label}</span>
                          <span className="font-mono font-bold text-[var(--signal-red)]">
                            {dept.openCount}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onFocusArea(summary.area)}
                  className="min-h-[38px] w-full rounded-[4px] bg-[var(--register-green)] px-3 text-[12px] font-bold text-[var(--paper)] hover:bg-[var(--register-green-dark)] cursor-pointer"
                >
                  Filter to {summary.area}
                </button>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Individual Issue Pins (hidden only at very zoomed-out level <= 10) */}
        {zoom >= 11 &&
          orderedIssues.map((issue, idx) => {
            const isHotspot = hotspotIssueIds.has(issue.id);
            const isSelected = issue.id === selectedIssueId;
            const cat = CATEGORY_META[issue.category];
            const status = STATUS_META[issue.status];
            const deptLabel =
              DEPARTMENT_LABELS[issue.department] ?? issue.department;
            const code = formatTrackingCode(issue.id);
            const days = getDaysOpen(issue.created_at, issue.resolved_at);
            const accessibleName = `${cat.label}, ${issue.area}, urgency ${issue.urgency} of 5, ${status.label}`;

            return (
              <Marker
                key={issue.id}
                position={[issue.lat, issue.lng]}
                icon={createPinIcon(
                  issue,
                  isHotspot,
                  isSelected,
                  nightMode,
                  idx
                )}
                title={accessibleName}
                alt={accessibleName}
                zIndexOffset={isSelected ? 700 : issue.urgency * 40}
                eventHandlers={{
                  click: () => onSelectIssue(issue.id),
                }}
              >
                <Popup maxWidth={290} minWidth={230}>
                  <div className="space-y-2 text-[var(--ink)]">
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--hairline)] pb-1.5 font-mono text-[11px]">
                      <span className="font-bold text-[var(--register-green)]">
                        {code}
                      </span>
                      <span className="uppercase text-[var(--ink-muted)]">
                        {status.label} · U{issue.urgency}/5
                      </span>
                    </div>

                    {isHotspot && (
                      <div className="rounded-[4px] border border-[var(--haldi-amber)] bg-[var(--haldi-amber-tint)] px-2 py-1 text-[11px] font-semibold text-[var(--haldi-amber-dark)]">
                        Police + Power dark zone (within 150 m)
                      </div>
                    )}

                    <div>
                      <h4 className="font-display text-[14px] font-bold leading-snug text-[var(--ink)]">
                        {issue.title}
                      </h4>
                      <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-[var(--ink-soft)]">
                        {issue.summary}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1 border-t border-[var(--hairline)] pt-1.5 text-[11px] text-[var(--ink-muted)]">
                      <span>
                        <strong className="text-[var(--ink)]">
                          {issue.area}
                        </strong>{' '}
                        · {deptLabel}
                      </span>
                      <span className="font-mono">
                        {issue.status === 'fixed'
                          ? 'Fixed'
                          : days >= 1
                            ? `${days}d open`
                            : formatRelativeTime(issue.created_at)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-0.5">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                        {issue.is_demo ? 'Sample record' : 'Citizen report'}
                      </span>
                      <Link
                        href={`/issues/${code}`}
                        className="text-[12px] font-bold text-[var(--register-green)] underline-offset-4 hover:underline"
                      >
                        Open slip →
                      </Link>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
      </MapContainer>

      {/* Ctrl + Scroll Hint Toast */}
      {showScrollHint && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute inset-x-0 top-3 z-[400] flex justify-center px-4"
        >
          <div className="rounded-[4px] border border-[var(--ink)] bg-[var(--paper-card)] px-3 py-1.5 font-mono text-[12px] font-semibold text-[var(--ink)] shadow-[2px_2px_0_rgba(26,29,26,0.2)]">
            {ctrlScrollHint}
          </div>
        </div>
      )}
    </div>
  );
}
