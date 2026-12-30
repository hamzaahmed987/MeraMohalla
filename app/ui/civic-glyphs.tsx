import * as React from 'react';
import type { IssueCategory } from '@/lib/types/database';

interface GlyphProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

const baseProps = (size: number): React.SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'square',
  strokeLinejoin: 'miter',
});

/** Open manhole: iron rim + open grate bars */
export function OpenManholeGlyph({ size = 20, ...props }: GlyphProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" strokeDasharray="3 2" />
      <line x1="7.5" y1="12" x2="16.5" y2="12" />
      <line x1="12" y1="7.5" x2="12" y2="16.5" />
    </svg>
  );
}

/** Streetlight: tall pole + overhang arm + lamp hood */
export function StreetlightGlyph({ size = 20, ...props }: GlyphProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <path d="M6 21V5a2 2 0 0 1 2-2h7" />
      <path d="M13 3h5l1 3h-7l1-3Z" />
      <line x1="15.5" y1="9" x2="15.5" y2="11" />
      <line x1="12.5" y1="9" x2="11.5" y2="10.5" />
      <line x1="18.5" y1="9" x2="19.5" y2="10.5" />
      <line x1="3.5" y1="21" x2="9.5" y2="21" />
    </svg>
  );
}

/** Garbage bin: municipal container with lid and vertical ribs */
export function GarbageGlyph({ size = 20, ...props }: GlyphProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <line x1="4" y1="6" x2="20" y2="6" />
      <path d="M9 6V3.5h6V6" />
      <path d="M6 6l1 15h10l1-15" />
      <line x1="10" y1="10" x2="10" y2="17" />
      <line x1="14" y1="10" x2="14" y2="17" />
    </svg>
  );
}

/** Water & sewage: pipe collar + falling drop */
export function WaterSewageGlyph({ size = 20, ...props }: GlyphProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <path d="M3 8h10a3 3 0 0 1 3 3v2" />
      <line x1="3" y1="5" x2="3" y2="11" />
      <path d="M16 15.5c0 0-3.5 3.1-3.5 4.8a3.5 3.5 0 0 0 7 0c0-1.7-3.5-4.8-3.5-4.8Z" />
    </svg>
  );
}

/** Broken road: perspective roadway with jagged pothole crack */
export function BrokenRoadGlyph({ size = 20, ...props }: GlyphProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <line x1="6" y1="3" x2="3" y2="21" />
      <line x1="18" y1="3" x2="21" y2="21" />
      <path d="M12 4v4l-2.5 2.5L14 14l-2 2.5V20" />
    </svg>
  );
}

/** Snatching / safety alert: civic warning triangle + exclamation (never weapons) */
export function SnatchingAlertGlyph({ size = 20, ...props }: GlyphProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <path d="M12 3.5 21 19.5H3L12 3.5Z" />
      <line x1="12" y1="9.5" x2="12" y2="14" />
      <line x1="12" y1="16.8" x2="12.01" y2="16.8" />
    </svg>
  );
}

/** Theft alert: civic lock-box with alert mark */
export function TheftAlertGlyph({ size = 20, ...props }: GlyphProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <rect x="4.5" y="10" width="15" height="10.5" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      <line x1="12" y1="13.5" x2="12" y2="16.5" />
    </svg>
  );
}

/** Other civic issue: municipal noticeboard pin */
export function OtherCivicGlyph({ size = 20, ...props }: GlyphProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <rect x="4" y="4" width="16" height="16" />
      <line x1="8" y1="9" x2="16" y2="9" />
      <line x1="8" y1="13" x2="14" y2="13" />
      <line x1="8" y1="17" x2="12" y2="17" />
    </svg>
  );
}

/** Double-ring stamp checkmark */
export function StampCheckGlyph({ size = 20, ...props }: GlyphProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <rect x="3" y="3" width="18" height="18" />
      <path d="m7.5 12.5 3 3 6-6.5" />
    </svg>
  );
}

export function CategoryGlyph({
  category,
  size = 18,
  ...props
}: GlyphProps & { category: IssueCategory }) {
  switch (category) {
    case 'open_manhole':
      return <OpenManholeGlyph size={size} {...props} />;
    case 'streetlight':
      return <StreetlightGlyph size={size} {...props} />;
    case 'garbage':
      return <GarbageGlyph size={size} {...props} />;
    case 'water_sewage':
      return <WaterSewageGlyph size={size} {...props} />;
    case 'broken_road':
      return <BrokenRoadGlyph size={size} {...props} />;
    case 'snatching':
      return <SnatchingAlertGlyph size={size} {...props} />;
    case 'theft':
      return <TheftAlertGlyph size={size} {...props} />;
    default:
      return <OtherCivicGlyph size={size} {...props} />;
  }
}

/**
 * Raw SVG string for Leaflet DivIcon map pins so pins share the exact same
 * custom hand-drawn glyph set as chips, slips, and report tiles.
 */
export function getCategoryGlyphSvg(
  category: IssueCategory,
  stroke = '#FFFFFF',
  size = 14
): string {
  const common = `width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="square" stroke-linejoin="miter"`;
  switch (category) {
    case 'open_manhole':
      return `<svg ${common}><circle cx="12" cy="12" r="8"/><line x1="7.5" y1="12" x2="16.5" y2="12"/><line x1="12" y1="7.5" x2="12" y2="16.5"/></svg>`;
    case 'streetlight':
      return `<svg ${common}><path d="M6 20V5a2 2 0 0 1 2-2h7"/><path d="M13 3h5l1 3h-7l1-3Z"/><line x1="15.5" y1="9.5" x2="15.5" y2="12"/></svg>`;
    case 'garbage':
      return `<svg ${common}><line x1="4" y1="6" x2="20" y2="6"/><path d="M6 6l1 15h10l1-15"/><line x1="10" y1="10" x2="10" y2="17"/><line x1="14" y1="10" x2="14" y2="17"/></svg>`;
    case 'water_sewage':
      return `<svg ${common}><path d="M4 8h9a3 3 0 0 1 3 3v1"/><path d="M16 14.5c0 0-3.5 3-3.5 4.8a3.5 3.5 0 0 0 7 0c0-1.8-3.5-4.8-3.5-4.8Z"/></svg>`;
    case 'broken_road':
      return `<svg ${common}><line x1="6" y1="3" x2="3" y2="21"/><line x1="18" y1="3" x2="21" y2="21"/><path d="M12 4v4l-2.5 2.5L14 14l-2 2.5V20"/></svg>`;
    case 'snatching':
      return `<svg ${common}><path d="M12 3.5 21 19.5H3L12 3.5Z"/><line x1="12" y1="9.5" x2="12" y2="14"/><line x1="12" y1="16.8" x2="12.01" y2="16.8"/></svg>`;
    case 'theft':
      return `<svg ${common}><rect x="4.5" y="10" width="15" height="10"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>`;
    default:
      return `<svg ${common}><rect x="4" y="4" width="16" height="16"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="14" x2="13" y2="14"/></svg>`;
  }
}
