import { useEffect, useRef, useState } from "react";

const CompoundViewer3D = ({ mol2Data, sdfData, className = "" }) => {
  const containerRef = useRef(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!mol2Data && !sdfData) {
      return undefined;
    }

    const container = containerRef.current;
    if (!container) {
      return undefined;
    }

    let cancelled = false;
    setLoadError(false);
    container.innerHTML = "";

    const renderStructure = async () => {
      try {
        const module = await import("3dmol");
        if (cancelled || !containerRef.current) {
          return;
        }

        const lib = module?.default || module || window.$3Dmol;
        if (!lib || typeof lib.createViewer !== "function") {
          setLoadError(true);
          return;
        }

        containerRef.current.innerHTML = "";
        const viewer = lib.createViewer(containerRef.current, {
          backgroundColor: "#f1eff8",
        });

        const model = viewer.addModel(
          mol2Data || sdfData,
          mol2Data ? "mol2" : "sdf"
        );
        if (typeof model?.setCoordinates === "function") {
          model.setCoordinates();
        }

        // Default fallback style first so specific element styles take precedence
        viewer.setStyle(
          {},
          {
            stick: { radius: 0.12, color: "lightgrey" },
            sphere: { radius: 0.3, color: "lightgrey" },
          }
        );

        viewer.setStyle(
          { elem: "C" },
          {
            stick: { radius: 0.12, color: "#A6A39E" },
            sphere: { radius: 0.3, color: "#A6A39E" },
          }
        );
        viewer.setStyle(
          { elem: "H" },
          {
            stick: { radius: 0.08, color: "#4fb9af" },
            sphere: { radius: 0.25, color: "#4fb9af" },
          }
        );
        viewer.setStyle(
          { elem: "O" },
          {
            stick: { radius: 0.12, color: "#f01e2c" },
            sphere: { radius: 0.35, color: "#f01e2c" },
          }
        );
        viewer.setStyle(
          { elem: "N" },
          {
            stick: { radius: 0.12, color: "#6395EE" },
            sphere: { radius: 0.35, color: "#6395EE" },
          }
        );
        viewer.setStyle(
          { elem: "P" },
          {
            stick: { radius: 0.15, color: "#FFDE21" },
            sphere: { radius: 0.4, color: "#FFDE21" },
          }
        );
        viewer.setStyle(
          { elem: "O", resn: "PO4" },
          {
            stick: { radius: 0.12, color: "orange" },
            sphere: { radius: 0.35, color: "orange" },
          }
        );

        viewer.setBackgroundColor("#f1eff8");
        viewer.zoomTo();
        viewer.render();
        viewer.zoom(1.1, 500);
      } catch {
        if (!cancelled) {
          setLoadError(true);
        }
      }
    };

    renderStructure();

    return () => {
      cancelled = true;
      if (container) {
        container.innerHTML = "";
      }
    };
  }, [mol2Data, sdfData]);

  if (!mol2Data && !sdfData) {
    return null;
  }

  if (loadError) {
    return (
      <div className="structure-viewer-placeholder">
        3D structure preview could not be loaded.
      </div>
    );
  }

  return <div className={`viewer-wrapper ${className}`} ref={containerRef} />;
};

export default CompoundViewer3D;
