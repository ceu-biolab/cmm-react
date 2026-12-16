import React from "react";
import searchIcon from "../../assets/svgs/search-svg.svg";
import clickIcon from "../../assets/svgs/click-drag.svg";
import databaseIcon from "../../assets/svgs/database.svg";
import CompoundViewer3D from "./CompoundViewer3D";
import CompoundViewer2D from "./CompoundViewer2D";
import { useLocation } from "react-router-dom";
import {
  extractPathwayEntries,
  getExternalIdentifierEntries,
} from "../../utils/resultNormalization";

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
  if (value === null || value === undefined) {
    return null;
  }
  const normalized = String(value).trim();
  if (!normalized) {
    return null;
  }
  const lower = normalized.toLowerCase();
  if (lower === "null" || lower === "undefined" || lower === "n/a") {
    return null;
  }
  return normalized;
};

const toSafeHttpUrl = (value) => {
  const cleaned = toCleanText(value);
  if (!cleaned) {
    return null;
  }
  if (/^https?:\/\//i.test(cleaned)) {
    return cleaned;
  }
  if (/^www\./i.test(cleaned)) {
    return `https://${cleaned}`;
  }
  if (/^10\.\d{4,9}\/\S+$/i.test(cleaned)) {
    return `https://doi.org/${cleaned}`;
  }
  return null;
};

const toFiniteNumber = (value) => {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const cleaned = toCleanText(value);
  if (cleaned === null) {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
};

const formatChargeState = (chargeType, chargeNumber) => {
  const typeNum = toFiniteNumber(chargeType);
  const countNum = toFiniteNumber(chargeNumber);

  if (typeNum === null && countNum === null) {
    return "N/A";
  }

  if (typeNum === 0) {
    return "Neutral (0)";
  }

  if (typeNum === 1) {
    const magnitude = countNum && countNum > 0 ? countNum : 1;
    return `Positive (+${magnitude})`;
  }

  if (typeNum === -1) {
    const magnitude = countNum ? Math.abs(countNum) : 1;
    return `Negative (-${magnitude})`;
  }

  if (typeNum !== null) {
    return countNum !== null ? `Code ${typeNum} (charge ${countNum})` : `Code ${typeNum}`;
  }

  return countNum === 0 ? "Neutral (0)" : String(countNum);
};

const formatCompoundType = (value) => {
  const cleaned = toCleanText(value);
  if (!cleaned) return null;
  if (cleaned.toUpperCase() === "LIPID") return "Lipid";
  if (cleaned.toUpperCase() === "NON_LIPID") return "Non-lipid";
  return cleaned;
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
      uri = toSafeHttpUrl(entry.uri ?? entry.link);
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

const CompoundInfoCard = ({ compound }) => {
  const { search } = useLocation();
  const queryParams = new URLSearchParams(search);

  const getParam = (paramName) => toCleanText(queryParams.get(paramName));

  const compoundName =
    toCleanText(compound?.compoundName) ??
    toCleanText(compound?.compound_name) ??
    getParam("compound_name");

  const compoundFormula = toCleanText(compound?.formula) ?? getParam("formula");
  const mass = toFiniteNumber(compound?.mass ?? queryParams.get("mass"));
  const chargeType = compound?.chargeType ?? getParam("chargeType");
  const chargeNumber = compound?.chargeNumber ?? getParam("chargeNumber");
  const chargeLabel = formatChargeState(chargeType, chargeNumber);

  const compoundTypeLabel = formatCompoundType(compound?.compoundType);
  const lipidType = toCleanText(compound?.lipidType);
  const numCarbons = toFiniteNumber(compound?.numCarbons ?? getParam("numCarbons"));
  const doubleBonds = toFiniteNumber(compound?.doubleBonds ?? getParam("doubleBonds"));
  const numChains = toFiniteNumber(compound?.numChains ?? getParam("numChains"));

  const isLipidDescriptorRelevant =
    String(compound?.compoundType || "").toUpperCase() === "LIPID" ||
    Boolean(lipidType) ||
    (numChains !== null && numChains > 0) ||
    (numCarbons !== null && numCarbons > 0) ||
    (doubleBonds !== null && doubleBonds > 0);

  const logP = toFiniteNumber(compound?.logP);
  const rtPred = toFiniteNumber(compound?.rtPred);
  const iupacClassification = toCleanText(compound?.iupacClassification);
  const meshNomenclature = toCleanText(compound?.meshNomenclature);
  const biologicalActivity = toCleanText(compound?.biologicalActivity);

  const inchi = toCleanText(compound?.inchi) ?? getParam("inchi");
  const inchiKey = toCleanText(compound?.inchiKey) ?? getParam("inchiKey");
  const smiles = toCleanText(compound?.smiles) ?? getParam("smiles");

  const mol2 = toCleanText(compound?.mol2) ?? getParam("mol2");
  const sdf = toCleanText(compound?.sdf) ?? getParam("sdf");
  const has3DViewer = Boolean(mol2 || sdf);

  const queryPathways = queryParams.get("pathways") || queryParams.get("pathway");
  const pathways = extractPathwayEntries(
    compound?.pathwayEntries ??
      compound?.pathways ??
      compound?.pathway ??
      queryPathways
  );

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

  const mergedIdentifierSource = {
    casID: compound?.casID ?? compound?.casId ?? getParam("casID"),
    keggID: compound?.keggID ?? compound?.keggId ?? getParam("keggID"),
    chebiID: compound?.chebiID ?? compound?.chebiId ?? getParam("chebiID"),
    hmdbID: compound?.hmdbID ?? compound?.hmdbId ?? getParam("hmdbID"),
    lmID: compound?.lmID ?? compound?.lmId ?? getParam("lmID"),
    pcID: compound?.pcID ?? compound?.pcId ?? getParam("pcID"),
    knapsackID:
      compound?.knapsackID ?? compound?.knapsackId ?? getParam("knapsackID"),
    npatlasID:
      compound?.npatlasID ?? compound?.npatlasId ?? getParam("npatlasID"),
    agilentID: compound?.agilentID ?? compound?.agilentId,
    inHouseID: compound?.inHouseID ?? compound?.inHouseId,
    aspergillusID: compound?.aspergillusID ?? compound?.aspergillusId,
    fahfaID: compound?.fahfaID ?? compound?.fahfaId,
    ohPositionID: compound?.ohPositionID ?? compound?.ohPositionId,
  };

  const databaseReferences = getExternalIdentifierEntries(
    mergedIdentifierSource
  ).filter((item) => isMeaningfulValue(item.value));

  return (
    <div className="page">
      <div className="compound-layout-grid page">
        <section className="compound-layout-card compound-layout-overview">
          <div className="compound-layout-header">
            <div className="compound-layout-icon">
              <img
                src={searchIcon}
                alt="Overview Icon"
                className="compounds-search-icon"
              />
            </div>
            <strong>Compound Overview</strong>
          </div>
          <div className="compound-name-info-card">{compoundName || "N/A"}</div>
          <ul className="compound-overview-list">
            <li>
              <strong>Formula:</strong> {compoundFormula || "N/A"}
            </li>
            <li>
              <strong>Neutral Monoisotopic Mass (Da):</strong>{" "}
              {mass !== null ? mass.toFixed(4) : "N/A"}
            </li>
            <li>
              <strong>Formal Charge:</strong> {chargeLabel}
            </li>
            {compoundTypeLabel ? (
              <li>
                <strong>Compound Type:</strong> {compoundTypeLabel}
              </li>
            ) : null}
            {logP !== null ? (
              <li>
                <strong>LogP:</strong> {logP.toFixed(2)}
              </li>
            ) : null}
            {rtPred !== null ? (
              <li>
                <strong>Predicted RT:</strong> {rtPred.toFixed(3)}
              </li>
            ) : null}
            {isLipidDescriptorRelevant ? (
              <>
                {lipidType ? (
                  <li>
                    <strong>Lipid Subtype:</strong> {lipidType}
                  </li>
                ) : null}
                {numChains !== null ? (
                  <li>
                    <strong>Lipid Chains:</strong> {numChains}
                  </li>
                ) : null}
                {numCarbons !== null ? (
                  <li>
                    <strong>Lipid Chain Carbons:</strong> {numCarbons}
                  </li>
                ) : null}
                {doubleBonds !== null ? (
                  <li>
                    <strong>Lipid Double Bonds:</strong> {doubleBonds}
                  </li>
                ) : null}
              </>
            ) : null}
            {iupacClassification ? (
              <li>
                <strong>IUPAC Classification:</strong> {iupacClassification}
              </li>
            ) : null}
            {meshNomenclature ? (
              <li>
                <strong>MeSH Nomenclature:</strong> {meshNomenclature}
              </li>
            ) : null}
            {biologicalActivity ? (
              <li>
                <strong>Biological Activity:</strong> {biologicalActivity}
              </li>
            ) : null}
          </ul>
        </section>

        <section className="compound-layout-card compound-layout-visual">
          <div className="compound-layout-header">
            <div className="compound-layout-icon">
              <img
                src={clickIcon}
                alt="Viewer Icon"
                className="compounds-search-icon"
              />
            </div>
            <strong>Structure Viewers</strong>
          </div>
          <div
            className={`compound-viewers-grid ${
              has3DViewer
                ? "compound-viewers-grid--dual"
                : "compound-viewers-grid--single"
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
            <strong>Database &amp; References</strong>
          </div>
          <div className="identifiers-box">
            <strong>Database References</strong>
            <ul>
              {databaseReferences.length > 0 ? (
                databaseReferences.map((item) => (
                  <li key={item.key}>
                    {item.label}:{" "}
                    {item.url ? (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {item.displayValue}
                      </a>
                    ) : (
                      <span>{item.displayValue}</span>
                    )}
                  </li>
                ))
              ) : (
                <li>No database references available.</li>
              )}
            </ul>
          </div>
          <div className="identifiers-box">
            <strong>Classification &amp; Context</strong>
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
