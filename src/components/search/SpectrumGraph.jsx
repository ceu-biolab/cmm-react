import { useMemo, useState } from "react";
import {
  computeMzDomain,
  formatMzTickLabel,
  generateNiceTicks,
  normalizeSpectrumPeaks,
} from "../../utils/spectrumPlotUtils";

const WIDTH = 1100;
const HEIGHT = 340;
const PADDING_LEFT = 70;
const PADDING_RIGHT = 32;
const PADDING_TOP = 28;
const PADDING_BOTTOM = 56;
const TOOLTIP_WIDTH = 170;
const TOOLTIP_HEIGHT = 56;

const SpectrumGraph = ({
  peaks = [],
  precursorMz = null,
  title = "",
  peakColor = "#0066CC",
}) => {
  const [tooltip, setTooltip] = useState(null);

  const normalizedPeaks = useMemo(
    () => normalizeSpectrumPeaks(peaks),
    [peaks]
  );

  if (!normalizedPeaks.length) {
    return <div className="spectrum-empty-state">No spectrum peaks to display.</div>;
  }

  const plotLeft = PADDING_LEFT;
  const plotRight = WIDTH - PADDING_RIGHT;
  const plotWidth = plotRight - plotLeft;
  const plotTop = PADDING_TOP;
  const plotBottom = HEIGHT - PADDING_BOTTOM;
  const plotHeight = plotBottom - plotTop;

  const parsedPrecursor = Number(precursorMz);
  const validPrecursor =
    precursorMz !== null &&
    precursorMz !== undefined &&
    precursorMz !== "" &&
    Number.isFinite(parsedPrecursor) &&
    parsedPrecursor > 0
      ? parsedPrecursor
      : null;

  const { minDomain, maxDomain } = computeMzDomain(
    normalizedPeaks.map((peak) => peak.mz),
    validPrecursor
  );
  const span = Math.max(maxDomain - minDomain, 1e-6);

  const scaleX = (mz) => plotLeft + ((mz - minDomain) / span) * plotWidth;
  const scaleY = (intensity) => plotBottom - (intensity / 100) * plotHeight;

  const xTicks = generateNiceTicks(minDomain, maxDomain, 9);
  const yTicks = [0, 20, 40, 60, 80, 100];

  const clampTooltipPosition = (tip) => {
    const preferredX =
      tip.x + 14 + TOOLTIP_WIDTH <= plotRight
        ? tip.x + 14
        : tip.x - TOOLTIP_WIDTH - 14;
    const x = Math.max(
      plotLeft + 4,
      Math.min(preferredX, plotRight - TOOLTIP_WIDTH - 4)
    );
    const preferredY = tip.y - TOOLTIP_HEIGHT - 8;
    const y =
      preferredY >= plotTop + 4
        ? preferredY
        : Math.min(tip.y + 12, plotBottom - TOOLTIP_HEIGHT - 4);
    return { x, y };
  };

  const tooltipPos = tooltip ? clampTooltipPosition(tooltip) : null;

  return (
    <div className="spectrum-plot-card">
      {title ? <h4 className="spectrum-card-subtitle">{title}</h4> : null}
      <div className="spectrum-legend" aria-label="Spectrum legend">
        <span className="spectrum-legend-item">
          <span
            className="spectrum-swatch"
            style={{ backgroundColor: peakColor }}
          />
          Experimental Fragment Spectrum
        </span>
        {validPrecursor !== null ? (
          <span className="spectrum-legend-item">
            <span className="spectrum-swatch spectrum-swatch-precursor" />
            Precursor m/z: {validPrecursor.toFixed(4)}
          </span>
        ) : null}
      </div>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        width="100%"
        className="spectrum-svg"
        role="img"
        aria-label={title || "Experimental mass spectrum"}
        onMouseLeave={() => setTooltip(null)}
      >
        {xTicks.map((tick) => {
          const x = scaleX(tick);
          if (x < plotLeft - 1 || x > plotRight + 1) return null;
          return (
            <g key={`xtick-${tick}`}>
              <line
                x1={x}
                x2={x}
                y1={plotTop}
                y2={plotBottom}
                stroke="#ececf4"
              />
              <line
                x1={x}
                x2={x}
                y1={plotBottom}
                y2={plotBottom + 6}
                stroke="#6b7280"
              />
              <text
                x={x}
                y={plotBottom + 20}
                textAnchor="middle"
                fontSize="11"
                fill="#4b5563"
              >
                {formatMzTickLabel(tick, span)}
              </text>
            </g>
          );
        })}

        {yTicks.map((tick) => {
          const y = scaleY(tick);
          return (
            <g key={`ytick-${tick}`}>
              {tick > 0 && (
                <line
                  x1={plotLeft}
                  x2={plotRight}
                  y1={y}
                  y2={y}
                  stroke="#e5e7eb"
                  strokeDasharray="3,3"
                />
              )}
              <text
                x={plotLeft - 10}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="#4b5563"
              >
                {tick}
              </text>
            </g>
          );
        })}

        <line
          x1={plotLeft}
          x2={plotLeft}
          y1={plotTop}
          y2={plotBottom}
          stroke="#6b7280"
        />
        <line
          x1={plotLeft}
          x2={plotRight}
          y1={plotBottom}
          y2={plotBottom}
          stroke="#1f2937"
          strokeWidth={1.25}
        />

        {validPrecursor !== null ? (() => {
          const px = scaleX(validPrecursor);
          return (
            <g className="precursor-marker">
              <line
                x1={px}
                x2={px}
                y1={plotTop}
                y2={plotBottom}
                stroke="#7c3aed"
                strokeWidth={1.2}
                strokeDasharray="4,4"
                opacity={0.7}
              />
              <polygon
                points={`${px},${plotBottom - 7} ${px + 5},${plotBottom} ${px},${plotBottom + 7} ${px - 5},${plotBottom}`}
                fill="#7c3aed"
              />
            </g>
          );
        })() : null}

        {normalizedPeaks.map((peak, index) => {
          const x = scaleX(peak.mz);
          const y = scaleY(peak.intensity);
          const showTip = () =>
            setTooltip({
              mz: peak.mz,
              intensity: peak.intensity,
              x,
              y,
            });
          return (
            <g key={`peak-${index}`}>
              <line
                x1={x}
                x2={x}
                y1={plotBottom}
                y2={y}
                stroke={peakColor}
                strokeWidth={2.2}
              />
              <line
                x1={x}
                x2={x}
                y1={plotBottom}
                y2={Math.min(y, plotBottom - 8)}
                stroke="transparent"
                strokeWidth={12}
                style={{ cursor: "pointer" }}
                onMouseEnter={showTip}
                onFocus={showTip}
              />
            </g>
          );
        })}

        {tooltip && tooltipPos ? (
          <g pointerEvents="none">
            <rect
              x={tooltipPos.x}
              y={tooltipPos.y}
              width={TOOLTIP_WIDTH}
              height={TOOLTIP_HEIGHT}
              fill="#ffffff"
              stroke="#4b5563"
              rx={6}
            />
            <text
              x={tooltipPos.x + 10}
              y={tooltipPos.y + 22}
              fill="#1f2937"
              fontSize="12"
              fontWeight="600"
            >
              m/z: {tooltip.mz.toFixed(4)}
            </text>
            <text
              x={tooltipPos.x + 10}
              y={tooltipPos.y + 42}
              fill="#374151"
              fontSize="12"
            >
              Rel. Int.: {tooltip.intensity.toFixed(2)}%
            </text>
          </g>
        ) : null}

        <text
          x={plotLeft + plotWidth / 2}
          y={HEIGHT - 12}
          textAnchor="middle"
          fontSize="13"
          fontWeight="600"
          fill="#1f2937"
        >
          m/z
        </text>
        <text
          x={18}
          y={plotTop + plotHeight / 2}
          textAnchor="middle"
          transform={`rotate(-90 18 ${plotTop + plotHeight / 2})`}
          fontSize="13"
          fontWeight="600"
          fill="#1f2937"
        >
          Relative Intensity (%)
        </text>
      </svg>
    </div>
  );
};

export default SpectrumGraph;
