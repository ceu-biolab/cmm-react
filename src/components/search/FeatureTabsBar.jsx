import { useEffect, useState } from "react";

const FeatureTabsBar = ({ items = [], activeIndex = 0, onSelect }) => {
  const [onlyMatched, setOnlyMatched] = useState(false);

  const matchedCount = items.filter((item) => (item?.matchCount ?? 0) > 0).length;
  const hasUnmatched = items.length > 1 && matchedCount > 0 && matchedCount < items.length;

  useEffect(() => {
    if (!hasUnmatched && onlyMatched) {
      setOnlyMatched(false);
    }
  }, [hasUnmatched, onlyMatched]);

  useEffect(() => {
    if (!onlyMatched || !items.length) {
      return;
    }
    const activeItem = items[activeIndex];
    if (!activeItem || (activeItem.matchCount ?? 0) === 0) {
      const firstMatchedIndex = items.findIndex(
        (item) => (item?.matchCount ?? 0) > 0
      );
      if (firstMatchedIndex >= 0 && firstMatchedIndex !== activeIndex) {
        onSelect?.(firstMatchedIndex);
      }
    }
  }, [onlyMatched, items, activeIndex, onSelect]);

  if (!items.length) {
    return null;
  }

  const visibleEntries = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !onlyMatched || (item?.matchCount ?? 0) > 0);

  return (
    <div className="feature-tabs-wrapper">
      {hasUnmatched ? (
        <div className="feature-tabs-toolbar">
          <span className="feature-tabs-summary">
            Showing {visibleEntries.length} of {items.length} features (
            {matchedCount} with matches)
          </span>
          <label className="feature-tabs-filter-toggle">
            <input
              type="checkbox"
              checked={onlyMatched}
              onChange={(event) => setOnlyMatched(event.target.checked)}
            />
            <span>Matched features only</span>
          </label>
        </div>
      ) : null}

      <div className="feature-tabs" role="tablist">
        {visibleEntries.map(({ item, index }) => {
          const isActive = index === activeIndex;
          const count = item?.matchCount ?? 0;
          return (
            <button
              key={item?.key ?? `feature-tab-${index}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`feature-tab ${isActive ? "active" : ""} ${
                count === 0 ? "is-empty" : ""
              }`.trim()}
              onClick={() => onSelect?.(index)}
            >
              <span className="feature-tab-label">{item.label}</span>
              <span
                className={`feature-tab-count ${
                  count > 0 ? "has-matches" : "no-matches"
                }`}
                title={`${count} annotation${count !== 1 ? "s" : ""}`}
              >
                {count}
              </span>
              {item.detectedAdduct ? (
                <span className="feature-tab-detected">
                  Detected: {item.detectedAdduct}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default FeatureTabsBar;
