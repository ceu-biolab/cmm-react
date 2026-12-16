import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Link, useLocation, useParams } from "react-router-dom";
import CompoundInfoCard from "../components/search/CompoundInfoCard.jsx";
import FormErrorBanner from "../components/search/FormErrorBanner.jsx";
import { parseApiError } from "../utils/apiError.js";

const hasMeaningfulCompoundData = (candidate) => {
  if (!candidate || typeof candidate !== "object") {
    return false;
  }

  const keys = [
    "compoundName",
    "compound_name",
    "formula",
    "smiles",
    "inchi",
    "inchiKey",
    "hmdbID",
    "keggID",
    "casID",
    "casId",
  ];

  return keys.some((key) => {
    const val = candidate[key];
    if (val === null || val === undefined) return false;
    const str = String(val).trim().toLowerCase();
    return Boolean(str) && str !== "null" && str !== "undefined" && str !== "n/a";
  });
};

const CompoundPage = () => {
  const { id } = useParams();
  const location = useLocation();
  const [compound, setCompound] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [usingFallback, setUsingFallback] = useState(false);

  const fallbackCompound = useMemo(() => {
    const queryParams = new URLSearchParams(location.search);

    let storedCompound = null;
    if (id) {
      try {
        const raw = localStorage.getItem(`compound:${id}`);
        storedCompound = raw ? JSON.parse(raw) : null;
      } catch {
        // no-op
      }
    }

    if (hasMeaningfulCompoundData(storedCompound)) {
      return storedCompound;
    }

    const fromQuery = {
      compoundId: id,
      compoundName: queryParams.get("compound_name"),
      formula: queryParams.get("formula"),
      mass: queryParams.get("mass"),
      chargeType: queryParams.get("chargeType"),
      chargeNumber: queryParams.get("chargeNumber"),
      numCarbons: queryParams.get("numCarbons"),
      doubleBonds: queryParams.get("doubleBonds"),
      numChains: queryParams.get("numChains"),
      inchi: queryParams.get("inchi"),
      inchiKey: queryParams.get("inchiKey"),
      smiles: queryParams.get("smiles"),
      casID: queryParams.get("casID"),
      keggID: queryParams.get("keggID"),
      chebiID: queryParams.get("chebiID"),
      hmdbID: queryParams.get("hmdbID"),
      lmID: queryParams.get("lmID"),
      pcID: queryParams.get("pcID"),
      knapsackID: queryParams.get("knapsackID"),
      npatlasID: queryParams.get("npatlasID"),
      mol2: queryParams.get("mol2"),
      sdf: queryParams.get("sdf"),
    };

    return hasMeaningfulCompoundData(fromQuery) ? fromQuery : null;
  }, [id, location.search]);

  useEffect(() => {
    let mounted = true;
    setLoadError(null);
    setUsingFallback(false);

    if (!id) {
      setCompound(fallbackCompound);
      if (!fallbackCompound) {
        setLoadError({
          summary: "No compound ID was provided.",
          details: [],
          supportLines: [],
        });
      }
      setLoading(false);
      return () => {
        mounted = false;
      };
    }

    setLoading(true);

    axios
      .get(`${import.meta.env.VITE_API_URL}compounds/${encodeURIComponent(id)}`)
      .then((response) => {
        if (!mounted) return;
        const backendCompound = response.data;
        if (backendCompound && typeof backendCompound === "object") {
          setCompound(backendCompound);
          try {
            localStorage.setItem(
              `compound:${id}`,
              JSON.stringify(backendCompound)
            );
          } catch {
            // no-op
          }
        } else if (fallbackCompound) {
          setCompound(fallbackCompound);
          setUsingFallback(true);
        } else {
          setCompound(null);
          setLoadError({
            summary: `Compound ${id} was not found.`,
            details: [],
            supportLines: [],
          });
        }
      })
      .catch((error) => {
        if (!mounted) return;
        const parsedError = parseApiError(error, {
          action: `load compound ${id}`,
        });
        if (fallbackCompound) {
          setCompound(fallbackCompound);
          setUsingFallback(true);
          setLoadError({
            ...parsedError,
            summary: `${parsedError.summary} Showing cached summary data.`,
          });
        } else {
          setCompound(null);
          setLoadError(parsedError);
        }
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [id, fallbackCompound]);

  return (
    <div className="compound-page-wrapper">
      {loading ? (
        <div className="compound-page-status" role="status" aria-live="polite">
          Loading compound details...
        </div>
      ) : null}

      {!loading && loadError ? (
        <div className="compound-page-error-wrap">
          <FormErrorBanner error={loadError} />
          {!usingFallback ? (
            <div className="compound-page-back">
              <Link to="/" className="button">
                Return to Home
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      {!loading && compound ? (
        <section>
          <CompoundInfoCard compound={compound} />
        </section>
      ) : null}
    </div>
  );
};

export default CompoundPage;
