import { useEffect, useId, useRef, useState } from "react";
import SmilesDrawer from "smiles-drawer";

const CompoundViewer2D = ({ smiles }) => {
  const canvasRef = useRef(null);
  const rawId = useId();
  const canvasId = `smiles-canvas-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [renderError, setRenderError] = useState(false);

  const normalizedSmiles =
    typeof smiles === "string" &&
    smiles.trim() &&
    !["n/a", "null", "undefined"].includes(smiles.trim().toLowerCase())
      ? smiles.trim()
      : null;

  useEffect(() => {
    setRenderError(false);

    if (!normalizedSmiles || !canvasRef.current) {
      return;
    }

    const moleculeOptions = {
      width: 450,
      height: 450,
      padding: 40,
      bondThickness: 2,
      bondLength: 20,
      shortBondLength: 0.85,
      bondSpacing: 4,
      atomVisualization: "default",
      isomeric: true,
      explicitHydrogens: false,
      overlapSensitivity: 0.5,
      overlapResolutionIterations: 2,
      fontSizeLarge: 12,
      fontSizeSmall: 10,
      themes: {
        light: {
          C: "#003754",
          O: "#c0392b",
          N: "#2980b9",
          F: "#1e8449",
          CL: "#117864",
          BR: "#af601a",
          I: "#6c3483",
          P: "#b7950b",
          S: "#b9770e",
          B: "#a04000",
          SI: "#a04000",
          H: "#4fb9af",
        },
      },
    };

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    canvas.style.backgroundColor = "#f1eff8";

    try {
      const sd = new SmilesDrawer.SmiDrawer(moleculeOptions, {});
      sd.draw(
        normalizedSmiles,
        `#${canvasId}`,
        "light",
        undefined,
        () => {
          setRenderError(true);
        }
      );
    } catch {
      setRenderError(true);
    }
  }, [canvasId, normalizedSmiles]);

  if (!normalizedSmiles) {
    return (
      <div className="structure-viewer-placeholder">
        2D structure not available (missing SMILES).
      </div>
    );
  }

  if (renderError) {
    return (
      <div className="structure-viewer-placeholder">
        Unable to render 2D structure from SMILES.
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      id={canvasId}
      className="canvas-style"
      width="450"
      height="450"
    />
  );
};

export default CompoundViewer2D;
