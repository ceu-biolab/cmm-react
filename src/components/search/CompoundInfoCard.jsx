import React from "react";
import searchIcon from "../../assets/svgs/search-svg.svg";
import clickIcon from "../../assets/svgs/click-drag.svg";
import databaseIcon from "../../assets/svgs/database.svg";
import CompoundViewer3D from "./CompoundViewer3D";
import CompoundViewer2D from "./CompoundViewer2D";
import { useLocation } from "react-router-dom";
import { extractPathwayEntries } from "../../utils/resultNormalization";

const isMeaningfulValue = (value) => {
  if (value === null || value === undefined) {
    return false;
  }
  const normalized = String(value).trim();
  if (!normalized || normalized === "0") {
    return false;
  }
  const lower = normalized.toLowerCase();
  return lower !== "null" && lower !== "undefined" && lower !== "n/a";
};

const toCleanText = (value) => {
  if (!isMeaningfulValue(value)) {
    return null;
  }
  return String(value).trim();
};

const toSafeHttpUrl = (value) => {
  const cleaned = toCleanText(value);
  if (!cleaned) {
    return null;
  }
  return /^https?:\/\//i.test(cleaned) ? cleaned : null;
};

const normalizeEntityLinks = (raw) => {
  const items = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const seen = new Set();
  const normalized = [];

  items.forEach((entry) => {
    if (entry === null || entry === undefined) {
      return;
    }

    let id = null;
    let name = null;
    let uri = null;

    if (typeof entry === "string") {
      const cleaned = toCleanText(entry);
      if (!cleaned) {
        return;
      }
      id = cleaned;
      name = cleaned;
    } else if (typeof entry === "object") {
      id = toCleanText(entry.id);
      name = toCleanText(entry.name);
      uri = toSafeHttpUrl(entry.uri);
      if (!id && !name && !uri) {
        return;
      }
    } else {
      return;
    }

    const dedupeKey = `${id || ""}|${name || ""}|${uri || ""}`;
    if (seen.has(dedupeKey)) {
      return;
    }
    seen.add(dedupeKey);
    normalized.push({
      id,
      name: name || id || uri,
      uri,
    });
  });

  return normalized;
};

const KEGG_REACTION_ID_PATTERN = /^R\d{5}$/i;

const getReactionUrl = (entry) => {
  if (entry.uri) {
    return entry.uri;
  }
  const candidate = entry.id || entry.name || "";
  if (KEGG_REACTION_ID_PATTERN.test(candidate)) {
    return `https://www.kegg.jp/entry/${candidate.toUpperCase()}`;
  }
  return null;
};

const displayValue = (value) =>
  !isMeaningfulValue(value) && value !== 0 && value !== "0" ? "N/A" : value;

const CompoundInfoCard = ({ compound }) => {
  const { search } = useLocation();
  const queryParams = new URLSearchParams(search);

  const getParam = (paramName, defaultValue = "N/A") => {
    return queryParams.get(paramName) || defaultValue;
  };

  const compoundName =
    compound?.compoundName ?? compound?.compound_name ?? getParam("compound_name");

  const compoundFormula = compound?.formula ?? getParam("formula");
  const massValue = compound?.mass ?? queryParams.get("mass");
  const mass = Number(massValue);
  const chargeType = compound?.chargeType ?? getParam("chargeType");
  const chargeNumber = compound?.chargeNumber ?? getParam("chargeNumber");
  const numCarbons = compound?.numCarbons ?? getParam("numCarbons");
  const doubleBonds = compound?.doubleBonds ?? getParam("doubleBonds");
  const numChains = compound?.numChains ?? getParam("numChains");

  const inchi = compound?.inchi ?? getParam("inchi");
  const inchiKey = compound?.inchiKey ?? getParam("inchiKey");
  const smiles = compound?.smiles ?? getParam("smiles");

  const casID = toCleanText(
    compound?.casID ?? compound?.casId ?? getParam("casID", null)
  );
  const keggID = toCleanText(
    compound?.keggID ?? compound?.keggId ?? getParam("keggID", null)
  );
  const chebiID = toCleanText(
    compound?.chebiID ?? compound?.chebiId ?? getParam("chebiID", null)
  );
  const hmdbID = toCleanText(
    compound?.hmdbID ?? compound?.hmdbId ?? getParam("hmdbID", null)
  );
  const lmID = toCleanText(
    compound?.lmID ?? compound?.lmId ?? getParam("lmID", null)
  );
  const pcID = toCleanText(
    compound?.pcID ?? compound?.pcId ?? getParam("pcID", null)
  );
  const knapsackID = toCleanText(
    compound?.knapsackID ?? compound?.knapsackId ?? getParam("knapsackID", null)
  );
  const npatlasID = toCleanText(
    compound?.npatlasID ?? compound?.npatlasId ?? getParam("npatlasID", null)
  );

  const mol2 = compound?.mol2 ?? queryParams.get("mol2");
  const sdf = compound?.sdf ?? queryParams.get("sdf");
  const queryPathways = queryParams.get("pathways");
  const pathways = extractPathwayEntries(
    compound?.pathwayEntries ??
      compound?.pathways ??
      compound?.pathway ??
      queryPathways
  );
  const has3DViewer =
    (mol2 && mol2 !== "undefined" && mol2 !== "null") ||
    (sdf && sdf !== "undefined" && sdf !== "null");

  const classifications = Array.isArray(compound?.lipidMapsClassifications)
    ? compound.lipidMapsClassifications
    : [];
  const classyfireEntries = normalizeEntityLinks(
    compound?.classyfireClassification
  );
  const ontologyEntries = normalizeEntityLinks(compound?.ontologyTerms);
  const reactionEntries = normalizeEntityLinks(compound?.reactions);
  const organisms = normalizeEntityLinks(
    compound?.organisms ?? compound?.organism
  );
  const references = normalizeEntityLinks(
    compound?.references ?? compound?.reference
  );
  const databaseReferences = [
    {
      label: "CAS",
      value: casID,
      url: `https://commonchemistry.cas.org/detail?cas_rn=${casID}`,
    },
    {
      label: "KEGG",
      value: keggID,
      url: `https://www.kegg.jp/dbget-bin/www_bget?cpd:${keggID}`,
    },
    {
      label: "CHEBI",
      value: chebiID,
      url: `https://www.ebi.ac.uk/chebi/searchId.do?chebiId=CHEBI:${chebiID}`,
    },
    {
      label: "HMDB",
      value: hmdbID,
      url: `https://hmdb.ca/metabolites/${hmdbID}`,
    },
    {
      label: "Lipid Maps",
      value: lmID,
      url: `https://www.lipidmaps.org/data/LMSDRecord.php?LMID=${lmID}`,
    },
    {
      label: "PubChem",
      value: pcID,
      url: `https://pubchem.ncbi.nlm.nih.gov/compound/${pcID}`,
    },
    {
      label: "Knapsack",
      value: knapsackID,
      url: `https://www.knapsackfamily.com/knapsack_core/information.php?word=${knapsackID}`,
    },
    {
      label: "NP Atlas",
      value: npatlasID,
      url: `https://www.npatlas.org/explore/compounds/${npatlasID}`,
    },
  ].filter((item) => isMeaningfulValue(item.value));

  return (
    <div className="page">
      <div className="compound-layout-grid page">
        <section className="compound-layout-card compound-layout-overview">
          <div className="compound-layout-header">
            <div className="compound-layout-icon">
              <img src={searchIcon} alt="Overview Icon" className="compounds-search-icon" />
            </div>
            <strong>Compound Overview</strong>
          </div>
          <div className="compound-name-info-card">{compoundName || "N/A"}</div>
          <ul className="compound-overview-list">
            <li>
              <strong>Formula:</strong> {displayValue(compoundFormula)}
            </li>
            <li>
              <strong>Mass:</strong> {Number.isFinite(mass) ? mass.toFixed(4) : "N/A"}
            </li>
            <li>
              <strong>Charge Type:</strong> {displayValue(chargeType)}
            </li>
            <li>
              <strong>Charge Number:</strong> {displayValue(chargeNumber)}
            </li>
            <li>
              <strong>Number of Carbons:</strong> {displayValue(numCarbons)}
            </li>
            <li>
              <strong>Double Bonds:</strong> {displayValue(doubleBonds)}
            </li>
            <li>
              <strong>Number of Chains:</strong> {displayValue(numChains)}
            </li>
          </ul>
        </section>

        <section className="compound-layout-card compound-layout-visual">
          <div className="compound-layout-header">
            <div className="compound-layout-icon">
              <img src={clickIcon} alt="Viewer Icon" className="compounds-search-icon" />
            </div>
            <strong>Structure Viewers</strong>
          </div>
          <div
            className={`compound-viewers-grid ${
              has3DViewer ? "compound-viewers-grid--dual" : "compound-viewers-grid--single"
            }`}
          >
            {has3DViewer && (
              <div className="compound-viewer-block">
                <CompoundViewer3D
                  mol2Data={mol2}
                  sdfData={sdf}
                  className="custom-molecule-viewer"
                />
                <div className="click-and-drag">
                  <img
                    src={clickIcon}
                    alt="Click and Drag Icon"
                    className="click-icon"
                  />
                  Click and drag to move
                </div>
              </div>
            )}
            <div className="compound-viewer-block">
              <CompoundViewer2D smiles={smiles} />
            </div>
          </div>
        </section>

        <section className="compound-layout-card compound-layout-identifiers">
          <div className="compound-layout-header">
            <div className="compound-layout-icon">
              <img
                src={databaseIcon}
                alt="Identifiers Icon"
                className="compounds-search-icon"
              />
            </div>
            <strong>Identifiers</strong>
          </div>
          <div className="compound-identifiers-grid">
            <div className="identifiers-box">
              <strong>Structural Identifiers</strong>
              <ul>
                <li>
                  <i>InChI</i>
                  <div>{inchi || "N/A"}</div>
                </li>
                <li>
                  <i>InChIKey</i>
                  <div>{inchiKey || "N/A"}</div>
                </li>
                <li>
                  <i>SMILES</i>
                  <div>{smiles || "N/A"}</div>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section className="compound-layout-card compound-layout-context">
          <div className="compound-layout-header">
            <strong>Database & References</strong>
          </div>
          <div className="identifiers-box">
            <strong>Database References</strong>
            <ul>
              {databaseReferences.length > 0 ? (
                databaseReferences.map((item) => (
                  <li key={item.label}>
                    {item.label}:{" "}
                    <a href={item.url} target="_blank" rel="noopener noreferrer">
                      {item.value}
                    </a>
                  </li>
                ))
              ) : (
                <li>No database references available.</li>
              )}
            </ul>
          </div>
          <div className="identifiers-box">
            <strong>Classification & Context</strong>
            <ul>
              {classifications.length > 0 ? (
                classifications.map((entry, index) => (
                  <li key={`class-${index}`}>
                    {[
                      entry.category,
                      entry.mainClass,
                      entry.subClass,
                      entry.classLevel4,
                    ]
                      .filter(Boolean)
                      .join(" / ")}
                  </li>
                ))
              ) : (
                <li>Classification: N/A</li>
              )}
              {classyfireEntries.length > 0 && (
                <li className="compound-context-group">
                  <span className="compound-context-label">ClassyFire:</span>
                  <div className="compound-tag-list">
                    {classyfireEntries.map((entry, index) => (
                      <span
                        key={`classyfire-${entry.id || entry.name}-${index}`}
                        className="compound-tag"
                        title={
                          entry.id && entry.id !== entry.name
                            ? entry.id
                            : undefined
                        }
                      >
                        {entry.name}
                      </span>
                    ))}
                  </div>
                </li>
              )}
              {ontologyEntries.length > 0 && (
                <li className="compound-context-group">
                  <span className="compound-context-label">
                    Ontology Terms:
                  </span>
                  <div className="compound-tag-list">
                    {ontologyEntries.map((entry, index) => (
                      <span
                        key={`ontology-${entry.id || entry.name}-${index}`}
                        className="compound-tag"
                      >
                        {entry.name}
                      </span>
                    ))}
                  </div>
                </li>
              )}
              {reactionEntries.length > 0 && (
                <li className="compound-context-group">
                  <span className="compound-context-label">
                    KEGG Reactions:
                  </span>
                  <div className="compound-tag-list">
                    {reactionEntries.map((entry, index) => {
                      const reactionUrl = getReactionUrl(entry);
                      const key = `reaction-${entry.id || entry.name}-${index}`;
                      return reactionUrl ? (
                        <a
                          key={key}
                          href={reactionUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="compound-tag compound-tag--link"
                        >
                          {entry.name}
                        </a>
                      ) : (
                        <span key={key} className="compound-tag">
                          {entry.name}
                        </span>
                      );
                    })}
                  </div>
                </li>
              )}
              {organisms.length > 0 ? (
                <li>
                  Organisms:{" "}
                  {organisms.map((entry, index) => (
                    <React.Fragment
                      key={`organism-${entry.id || entry.name}-${index}`}
                    >
                      {entry.uri ? (
                        <a
                          href={entry.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {entry.name}
                        </a>
                      ) : (
                        entry.name
                      )}
                      {index < organisms.length - 1 ? ", " : ""}
                    </React.Fragment>
                  ))}
                </li>
              ) : (
                <li>Organisms: N/A</li>
              )}
              {pathways.length > 0 ? (
                <li>
                  Pathways:{" "}
                  {pathways.map((pathway, index) => (
                    <React.Fragment
                      key={`${pathway.name}-${pathway.keggPathwayId || index}`}
                    >
                      {pathway.keggPathwayUrl ? (
                        <a
                          href={pathway.keggPathwayUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {pathway.name}
                        </a>
                      ) : (
                        pathway.name
                      )}
                      {index < pathways.length - 1 ? ", " : ""}
                    </React.Fragment>
                  ))}
                </li>
              ) : (
                <li>Pathways: N/A</li>
              )}
              {references.length > 0 ? (
                <li className="compound-context-group">
                  <span className="compound-context-label">References:</span>
                  <ul className="compound-reference-list">
                    {references.map((entry, index) => (
                      <li key={`ref-${entry.id || entry.name}-${index}`}>
                        {entry.uri ? (
                          <a
                            href={entry.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {entry.name}
                          </a>
                        ) : (
                          entry.name
                        )}
                      </li>
                    ))}
                  </ul>
                </li>
              ) : (
                <li>References: N/A</li>
              )}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
};

export default CompoundInfoCard;
