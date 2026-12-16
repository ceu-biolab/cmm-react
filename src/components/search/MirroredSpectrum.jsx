import { useMemo, useState } from "react";
import {
  computeMatchedPeakIndices,
  computeMzDomain,
  formatMzTickLabel,
  generateNiceTicks,
  normalizeSpectrumPeaks,
} from "../../utils/spectrumPlotUtils";

const WIDTH = 1100;
const HEIGHT = 480;
const PADDING_LEFT = 70;
const PADDING_RIGHT = 32;
const PADDING_TOP = 36;
const PADDING_BOTTOM = 58;
const TOOLTIP_WIDTH = 178;
const TOOLTIP_HEIGHT = 68;

const MirroredSpectrum = ({
  title,
  experimentalPeaks = [],
  compoundPeaks = [],
  selectorOptions = [],
  selectedOptionIndex = 0,
  onSelectOption,
  selectorAriaLabel = "Select compound for comparison",
  precursorMz = null,
  mzTolerance = null,
  mzToleranceMode = "PPM",
  experimentalLabel = "Experimental",
  libraryLabel = "Library",
}) => {
  const [tooltip, setTooltip] = useState(null);

  const normalizedExperimental = useMemo(
    () => normalizeSpectrumPeaks(experimentalPeaks),
    [experimentalPeaks]
  );
  const normalizedCompound = useMemo(
    () => normalizeSpectrumPeaks(compoundPeaks),
    [compoundPeaks]
  );

  const matchInfo = useMemo(
    () =>
      computeMatchedPeakIndices(
        normalizedExperimental,
        normalizedCompound,
        mzTolerance,
        mzToleranceMode
      ),
    [normalizedExperimental, normalizedCompound, mzTolerance, mzToleranceMode]
  );

  if (!normalizedExperimental.length && !normalizedCompound.length) {
    return <div className="spectrum-empty-state">No spectrum data available.</div>;
  }

  const plotLeft = PADDING_LEFT;
  const plotRight = WIDTH - PADDING_RIGHT;
  const plotWidth = plotRight - plotLeft;
  const plotTop = PADDING_TOP;
  const plotBottom = HEIGHT - PADDING_BOTTOM;
  const plotHeight = plotBottom - plotTop;
  const yCenter = plotTop + plotHeight / 2;
  const halfHeight = plotHeight / 2;

  const allMz = [
    ...normalizedExperimental.map((peak) => peak.mz),
    ...normalizedCompound.map((peak) => peak.mz),
  ];

  const parsedPrecursor = Number(precursorMz);
  const validPrecursor =
    precursorMz !== null &&
    precursorMz !== undefined &&
    precursorMz !== "" &&
    Number.isFinite(parsedPrecursor) &&
    parsedPrecursor > 0
      ? parsedPrecursor
      : null;

  const { minDomain, maxDomain } = computeMzDomain(allMz, validPrecursor);
  const span = Math.max(maxDomain - minDomain, 1e-6);

  const scaleX = (mz) => plotLeft + ((mz - minDomain) / span) * plotWidth;
  const scaleY = (intensity) => (intensity / 100) * halfHeight;

  const xTicks = generateNiceTicks(minDomain, maxDomain, 9);
  const yTicks = [0, 20, 40, 60, 80, 100];

  const hasSelector = Array.isArray(selectorOptions) && selectorOptions.length > 0;
  const selectedIndex = Math.max(
    0,
    Math.min(selectedOptionIndex, Math.max(selectorOptions.length - 1, 0))
  );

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
    <div className="graph-div spectrum-card-wrapper">
      {title && <h3 className="spectrum-card-title">{title}</h3>}

      {hasSelector && (
        <label className="compound-select-label">
          <select
            className="compound-select"
            aria-label={selectorAriaLabel}
            value={selectedIndex}
            onChange={(event) => onSelectOption?.(Number(event.target.value))}
          >
            {selectorOptions.map((option, index) => (
              <option
                key={option?.value ?? option?.label ?? index}
                value={index}
              >
                {option?.label ?? `Option ${index + 1}`}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="spectrum-plot-card">
        <div className="spectrum-legend" aria-label="Spectrum legend">
          <span className="spectrum-legend-item">
            <span className="spectrum-swatch spectrum-swatch-exp" />
            {experimentalLabel} (top)
          </span>
          <span className="spectrum-legend-item">
            <span className="spectrum-swatch spectrum-swatch-lib" />
            {libraryLabel} (bottom)
          </span>
          {matchInfo.enabled ? (
            <span className="spectrum-legend-item spectrum-legend-note">
              Bold peaks matched within {mzTolerance}{" "}
              {String(mzToleranceMode || "PPM").toLowerCase() === "mda"
                ? "mDa"
                : String(mzToleranceMode || "PPM").toLowerCase()}
            </span>
          ) : null}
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
          aria-label={title || "Mirrored mass spectrum comparison"}
          onMouseLeave={() => setTooltip(null)}
        >
          {/* Vertical m/z gridlines & X-axis tick labels */}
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
                  strokeWidth={1}
                />
                <line
                  x1={x}
                  x2={x}
                  y1={plotBottom}
                  y2={plotBottom + 6}
                  stroke="#6b7280"
                  strokeWidth={1}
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

          {/* Horizontal Y-axis gridlines & labels */}
          {yTicks.map((tick) => {
            const yTop = yCenter - scaleY(tick);
            const yBottom = yCenter + scaleY(tick);
            return (
              <g key={`ytick-${tick}`}>
                {tick > 0 && (
                  <>
                    <line
                      x1={plotLeft}
                      x2={plotRight}
                      y1={yTop}
                      y2={yTop}
                      stroke="#e5e7eb"
                      strokeDasharray="3,3"
                    />
                    <line
                      x1={plotLeft}
                      x2={plotRight}
                      y1={yBottom}
                      y2={yBottom}
                      stroke="#e5e7eb"
                      strokeDasharray="3,3"
                    />
                  </>
                )}
                <text
                  x={plotLeft - 10}
                  y={yTop + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#4b5563"
                >
                  {tick}
                </text>
                {tick > 0 && (
                  <text
                    x={plotLeft - 10}
                    y={yBottom + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="#4b5563"
                  >
                    {tick}
                  </text>
                )}
              </g>
            );
          })}

          {/* Axes frame */}
          <line
            x1={plotLeft}
            x2={plotLeft}
            y1={plotTop}
            y2={plotBottom}
            stroke="#6b7280"
            strokeWidth={1}
          />
          <line
            x1={plotLeft}
            x2={plotRight}
            y1={plotBottom}
            y2={plotBottom}
            stroke="#6b7280"
            strokeWidth={1}
          />
          <line
            x1={plotLeft}
            x2={plotRight}
            y1={yCenter}
            y2={yCenter}
            stroke="#1f2937"
            strokeWidth={1.25}
          />

          {/* Precursor m/z indicator */}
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
                  opacity={0.65}
                />
                <polygon
                  points={`${px},${yCenter - 6} ${px + 5},${yCenter} ${px},${yCenter + 6} ${px - 5},${yCenter}`}
                  fill="#7c3aed"
                />
              </g>
            );
          })() : null}

          {/* Experimental peaks (top) */}
          {normalizedExperimental.map((peak, index) => {
            const x = scaleX(peak.mz);
            const y = yCenter - scaleY(peak.intensity);
            const isMatched = !matchInfo.enabled || matchInfo.matchedExp.has(index);
            const strokeColor = isMatched ? "#0066CC" : "#89B4DF";
            const strokeWidth = isMatched ? 2.4 : 1.6;
            const showPeakTip = () =>
              setTooltip({
                mz: peak.mz,
                intensity: peak.intensity,
                type: experimentalLabel,
                matched: matchInfo.enabled ? matchInfo.matchedExp.has(index) : null,
                x,
                y,
              });

            return (
              <g key={`exp-${index}`}>
                <line
                  x1={x}
                  x2={x}
                  y1={yCenter}
                  y2={y}
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                />
                <line
                  x1={x}
                  x2={x}
                  y1={yCenter}
                  y2={Math.min(y, yCenter - 8)}
                  stroke="transparent"
                  strokeWidth={12}
                  style={{ cursor: "pointer" }}
                  onMouseEnter={showPeakTip}
                  onFocus={showPeakTip}
                />
              </g>
            );
          })}

          {/* Library peaks (bottom) */}
          {normalizedCompound.map((peak, index) => {
            const x = scaleX(peak.mz);
            const y = yCenter + scaleY(peak.intensity);
            const isMatched = !matchInfo.enabled || matchInfo.matchedLib.has(index);
            const strokeColor = isMatched ? "#D93025" : "#E89993";
            const strokeWidth = isMatched ? 2.4 : 1.6;
            const showPeakTip = () =>
              setTooltip({
                mz: peak.mz,
                intensity: peak.intensity,
                type: libraryLabel,
                matched: matchInfo.enabled ? matchInfo.matchedLib.has(index) : null,
                x,
                y,
              });

            return (
              <g key={`cmp-${index}`}>
                <line
                  x1={x}
                  x2={x}
                  y1={yCenter}
                  y2={y}
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                />
                <line
                  x1={x}
                  x2={x}
                  y1={yCenter}
                  y2={Math.max(y, yCenter + 8)}
                  stroke="transparent"
                  strokeWidth={12}
                  style={{ cursor: "pointer" }}
                  onMouseEnter={showPeakTip}
                  onFocus={showPeakTip}
                />
              </g>
            );
          })}

          {/* Clamped tooltip */}
          {tooltip && tooltipPos ? (
            <g pointerEvents="none">
              <rect
                x={tooltipPos.x}
                y={tooltipPos.y}
                width={TOOLTIP_WIDTH}
                height={TOOLTIP_HEIGHT}
                fill="#ffffff"
                stroke="#4b5563"
                strokeWidth={1}
                rx={6}
              />
              <text
                x={tooltipPos.x + 10}
                y={tooltipPos.y + 20}
                fill="#1f2937"
                fontSize="12"
                fontWeight="600"
              >
                {tooltip.type}
                {tooltip.matched === true ? " (Matched)" : ""}
              </text>
              <text
                x={tooltipPos.x + 10}
                y={tooltipPos.y + 39}
                fill="#374151"
                fontSize="12"
              >
                m/z: {tooltip.mz.toFixed(4)}
              </text>
              <text
                x={tooltipPos.x + 10}
                y={tooltipPos.y + 56}
                fill="#374151"
                fontSize="12"
              >
                Rel. Int.: {tooltip.intensity.toFixed(2)}%
              </text>
            </g>
          ) : null}

          {/* Axis labels */}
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
    </div>
  );
};

export default MirroredSpectrum;
