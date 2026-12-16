const isNil = (value) => value === null || value === undefined;
const KEGG_PATHWAY_ID_PATTERN = /\b(?:path:)?((?:map|ko|nt|[a-z]{2,4})\d{5})\b/i;
const KEGG_NETWORK_ID_PATTERN = /^nt\d{5}$/i;

const toMaybeNumber = (value) => {
  if (isNil(value) || value === "") {
    return null;
  }
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : null;
};

const toRelativeErrorPercent = (absoluteError, referenceValue) => {
  const normalizedAbsoluteError = toMaybeNumber(absoluteError);
  const normalizedReferenceValue = toMaybeNumber(referenceValue);

  if (
    normalizedAbsoluteError === null ||
    normalizedReferenceValue === null ||
    normalizedReferenceValue === 0
  ) {
    return null;
  }

  return (normalizedAbsoluteError / normalizedReferenceValue) * 100;
};

export const normalizeIdentifier = (value) => {
  if (isNil(value)) {
    return null;
  }
  const normalized = String(value).trim();
  if (!normalized) {
    return null;
  }
  const lower = normalized.toLowerCase();
  if (
    lower === "null" ||
    lower === "undefined" ||
    lower === "n/a" ||
    normalized === "0"
  ) {
    return null;
  }
  return normalized;
};

export const formatNpAtlasId = (value) => {
  const cleaned = normalizeIdentifier(value);
  if (!cleaned) {
    return null;
  }
  if (/^NPA\d+$/i.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  if (/^\d+$/.test(cleaned)) {
    return `NPA${cleaned.padStart(6, "0")}`;
  }
  return cleaned;
};

export const EXTERNAL_IDENTIFIER_CONFIG = [
  {
    key: "casID",
    aliases: ["casID", "casId", "CAS"],
    label: "CAS",
    buildUrl: (id) =>
      `https://commonchemistry.cas.org/detail?cas_rn=${encodeURIComponent(id)}`,
  },
  {
    key: "keggID",
    aliases: ["keggID", "keggId"],
    label: "KEGG",
    buildUrl: (id) =>
      `https://www.kegg.jp/dbget-bin/www_bget?cpd:${encodeURIComponent(id)}`,
  },
  {
    key: "chebiID",
    aliases: ["chebiID", "chebiId"],
    label: "CHEBI",
    buildUrl: (id) => {
      const bareId = id.replace(/^CHEBI:/i, "");
      return `https://www.ebi.ac.uk/chebi/searchId.do?chebiId=CHEBI:${encodeURIComponent(
        bareId
      )}`;
    },
  },
  {
    key: "hmdbID",
    aliases: ["hmdbID", "hmdbId"],
    label: "HMDB",
    buildUrl: (id) =>
      `https://hmdb.ca/metabolites/${encodeURIComponent(id)}`,
  },
  {
    key: "lmID",
    aliases: ["lmID", "lmId"],
    label: "LipidMaps",
    buildUrl: (id) =>
      `https://www.lipidmaps.org/data/LMSDRecord.php?LMID=${encodeURIComponent(
        id
      )}`,
  },
  {
    key: "pcID",
    aliases: ["pcID", "pcId"],
    label: "PubChem",
    buildUrl: (id) =>
      `https://pubchem.ncbi.nlm.nih.gov/compound/${encodeURIComponent(id)}`,
  },
  {
    key: "knapsackID",
    aliases: ["knapsackID", "knapsackId"],
    label: "KNApSAcK",
    buildUrl: (id) =>
      `https://www.knapsackfamily.com/knapsack_core/information.php?word=${encodeURIComponent(
        id
      )}`,
  },
  {
    key: "npatlasID",
    aliases: ["npatlasID", "npatlasId"],
    label: "NP Atlas",
    formatValue: formatNpAtlasId,
    buildUrl: (id) =>
      `https://www.npatlas.org/explore/compounds/${encodeURIComponent(
        formatNpAtlasId(id)
      )}`,
  },
  {
    key: "agilentID",
    aliases: ["agilentID", "agilentId"],
    label: "Agilent",
    buildUrl: null,
  },
  {
    key: "inHouseID",
    aliases: ["inHouseID", "inHouseId"],
    label: "InHouse",
    buildUrl: null,
  },
  {
    key: "aspergillusID",
    aliases: ["aspergillusID", "aspergillusId"],
    label: "Aspergillus",
    buildUrl: null,
  },
  {
    key: "fahfaID",
    aliases: ["fahfaID", "fahfaId"],
    label: "FAHFA",
    buildUrl: null,
  },
  {
    key: "ohPositionID",
    aliases: ["ohPositionID", "ohPositionId"],
    label: "OH Position",
    buildUrl: null,
  },
];

const firstMeaningfulValue = (source, keys) => {
  if (!source || typeof source !== "object") {
    return null;
  }
  for (const key of keys) {
    if (Object.hasOwn(source, key) && !isNil(source[key])) {
      return source[key];
    }
  }
  return null;
};

export const getExternalIdentifierEntries = (compound = {}) =>
  EXTERNAL_IDENTIFIER_CONFIG.map((config) => {
    const rawValue = firstMeaningfulValue(compound, config.aliases);
    const cleaned = normalizeIdentifier(rawValue);
    if (!cleaned) {
      return null;
    }
    const displayValue = config.formatValue
      ? config.formatValue(cleaned)
      : cleaned;
    return {
      key: config.key,
      label: config.label,
      value: cleaned,
      displayValue,
      url: config.buildUrl ? config.buildUrl(cleaned) : null,
    };
  }).filter(Boolean);

const buildExternalIds = (compound = {}) =>
  getExternalIdentifierEntries(compound)
    .map((entry) => `${entry.label}: ${entry.displayValue}`)
    .join("; ");

const buildKeggPathwayUrl = (keggId) => {
  if (!keggId) {
    return null;
  }
  if (KEGG_NETWORK_ID_PATTERN.test(keggId)) {
    return `https://www.kegg.jp/entry/${keggId}`;
  }
  return `https://www.kegg.jp/kegg-bin/show_pathway?${keggId}`;
};

const pickScoreValues = (scoreEntry = {}) => {
  const nestedScores =
    scoreEntry && typeof scoreEntry.scores === "object" ? scoreEntry.scores : {};

  const finalScore = toMaybeNumber(
    firstMeaningfulValue(scoreEntry, ["finalScore"]) ??
      firstMeaningfulValue(nestedScores, ["finalScore", "final"])
  );

  const score = toMaybeNumber(
    firstMeaningfulValue(scoreEntry, [
      "score",
      "totalScore",
      "globalScore",
      "matchingScore",
      "cosineScore",
    ]) ?? firstMeaningfulValue(nestedScores, ["score", "total", "global"])
  );

  const rtScore = toMaybeNumber(
    firstMeaningfulValue(scoreEntry, ["rtScore"]) ??
      firstMeaningfulValue(nestedScores, ["rt", "retentionTime", "rtScore"])
  );

  const adductScore = toMaybeNumber(
    firstMeaningfulValue(scoreEntry, ["adductScore", "adductRelationScore"]) ??
      firstMeaningfulValue(nestedScores, [
        "adduct",
        "adductScore",
        "adductRelationScore",
      ])
  );

  const ionizationScore = toMaybeNumber(
    firstMeaningfulValue(scoreEntry, ["ionizationScore"]) ??
      firstMeaningfulValue(nestedScores, ["ionization", "ionizationScore"])
  );

  return {
    finalScore,
    score,
    rtScore,
    adductScore,
    ionizationScore,
  };
};

const mergeScores = (raw = {}) => {
  const directScore = toMaybeNumber(
    firstMeaningfulValue(raw, [
      "score",
      "cosineScore",
      "msmsCosineScore",
      "gcmsCosineScore",
    ])
  );
  const directRtScore = toMaybeNumber(
    firstMeaningfulValue(raw, ["rtScore", "retentionTimeScore"])
  );
  const directAdductScore = toMaybeNumber(
    firstMeaningfulValue(raw, ["adductScore", "adductRelationScore"])
  );
  const directIonizationScore = toMaybeNumber(
    firstMeaningfulValue(raw, ["ionizationScore"])
  );
  const directFinalScore = toMaybeNumber(
    firstMeaningfulValue(raw, ["finalScore"])
  );

  const scoreEntries = Array.isArray(raw.scores) ? raw.scores : [];
  const fromEntries = scoreEntries
    .map((entry) => pickScoreValues(entry))
    .reduce(
      (acc, values) => ({
        finalScore: acc.finalScore ?? values.finalScore,
        score: acc.score ?? values.score,
        rtScore: acc.rtScore ?? values.rtScore,
        adductScore: acc.adductScore ?? values.adductScore,
        ionizationScore: acc.ionizationScore ?? values.ionizationScore,
      }),
      {
        finalScore: null,
        score: null,
        rtScore: null,
        adductScore: null,
        ionizationScore: null,
      }
    );

  return {
    finalScore: directFinalScore ?? fromEntries.finalScore,
    score: directScore ?? fromEntries.score,
    rtScore: directRtScore ?? fromEntries.rtScore,
    adductScore: directAdductScore ?? fromEntries.adductScore,
    ionizationScore: directIonizationScore ?? fromEntries.ionizationScore,
  };
};

export const extractPathwayNames = (pathwaysValue) => {
  return extractPathwayEntries(pathwaysValue).map((entry) => entry.name);
};

const extractKeggPathwayId = (value) => {
  if (isNil(value)) {
    return null;
  }

  const normalized = String(value).trim();
  if (!normalized) {
    return null;
  }

  const match = normalized.match(KEGG_PATHWAY_ID_PATTERN);
  if (!match) {
    return null;
  }

  return match[1].toLowerCase();
};

const normalizePathwayEntry = (entry) => {
  if (isNil(entry)) {
    return null;
  }

  if (typeof entry === "string") {
    const raw = entry.trim();
    if (!raw) {
      return null;
    }
    const keggPathwayId = extractKeggPathwayId(raw);
    const cleanName = keggPathwayId
      ? raw.replace(KEGG_PATHWAY_ID_PATTERN, "").replace(/^[-:]\s*/, "").trim()
      : raw;
    const name = cleanName || raw;

    return {
      name,
      pathwayMap: keggPathwayId,
      keggPathwayId,
      keggPathwayUrl: buildKeggPathwayUrl(keggPathwayId),
    };
  }

  if (typeof entry === "object") {
    const rawName = firstMeaningfulValue(entry, [
      "pathwayName",
      "name",
      "pathway",
      "label",
      "title",
      "keggPathwayName",
      "description",
    ]);
    const rawMap = firstMeaningfulValue(entry, [
      "pathwayMap",
      "pathwayCode",
      "keggPathwayMap",
      "keggPathwayId",
      "keggPathway",
      "keggMap",
      "map",
      "code",
      "id",
    ]);
    const rawUrl = firstMeaningfulValue(entry, [
      "keggPathwayUrl",
      "pathwayUrl",
      "url",
      "href",
      "link",
    ]);

    const name = !isNil(rawName) ? String(rawName).trim() : "";
    const mapCandidate = !isNil(rawMap) ? String(rawMap).trim() : "";
    const urlCandidate = !isNil(rawUrl) ? String(rawUrl).trim() : "";
    const keggPathwayId =
      extractKeggPathwayId(mapCandidate) ||
      extractKeggPathwayId(name) ||
      extractKeggPathwayId(urlCandidate);
    const keggPathwayUrl = keggPathwayId
      ? buildKeggPathwayUrl(keggPathwayId)
      : urlCandidate || null;

    if (!name && !mapCandidate && !urlCandidate) {
      return null;
    }

    return {
      name: name || mapCandidate,
      pathwayMap: mapCandidate || keggPathwayId,
      keggPathwayId,
      keggPathwayUrl,
    };
  }

  return null;
};

export const extractPathwayEntries = (pathwaysValue) => {
  if (isNil(pathwaysValue) || pathwaysValue === "") {
    return [];
  }

  const sourceEntries = Array.isArray(pathwaysValue)
    ? pathwaysValue
    : typeof pathwaysValue === "string"
    ? pathwaysValue.split(/[\n;]+/).map((entry) => entry.trim())
    : [pathwaysValue];

  const seen = new Set();
  const normalized = [];

  sourceEntries.forEach((entry) => {
    const normalizedEntry = normalizePathwayEntry(entry);
    if (!normalizedEntry) {
      return;
    }

    const dedupeKey = `${normalizedEntry.name}|${
      normalizedEntry.keggPathwayId || ""
    }`;
    if (seen.has(dedupeKey)) {
      return;
    }

    seen.add(dedupeKey);
    normalized.push(normalizedEntry);
  });

  return normalized;
};

export const normalizeCompound = (rawCompound = {}) => {
  const pathwayEntries = extractPathwayEntries(
    firstMeaningfulValue(rawCompound, [
      "pathwayEntries",
      "pathways",
      "pathway",
      "pathwayNames",
    ])
  );
  const pathways = pathwayEntries.map((entry) => entry.name);

  const { finalScore, score, rtScore, adductScore, ionizationScore } =
    mergeScores(rawCompound);

  const riError = toMaybeNumber(
    firstMeaningfulValue(rawCompound, ["deltaRI", "riError"])
  );
  const experimentalRI = toMaybeNumber(
    firstMeaningfulValue(rawCompound, ["experimentalRI", "experimentalRi"])
  );
  const dbRI = toMaybeNumber(
    firstMeaningfulValue(rawCompound, ["dbRI", "dbRi", "referenceRI", "referenceRi"])
  );

  const normalizedCompound = {
    ...rawCompound,
    compoundId: firstMeaningfulValue(rawCompound, ["compoundId", "id"]),
    compoundName: firstMeaningfulValue(rawCompound, [
      "compoundName",
      "name",
      "compound_name",
    ]),
    mass: toMaybeNumber(firstMeaningfulValue(rawCompound, ["mass"])),
    mzCalc: toMaybeNumber(
      firstMeaningfulValue(rawCompound, ["mzCalc", "theoreticalMz"])
    ),
    neutralMassCalc: toMaybeNumber(
      firstMeaningfulValue(rawCompound, ["neutralMassCalc"])
    ),
    rank: toMaybeNumber(firstMeaningfulValue(rawCompound, ["rank"])),
    adduct: firstMeaningfulValue(rawCompound, ["adduct"]),
    detected:
      typeof rawCompound.detected === "boolean" ? rawCompound.detected : null,
    matchedSpectrumId: toMaybeNumber(
      firstMeaningfulValue(rawCompound, ["matchedSpectrumId"])
    ),
    massErrorPpm: toMaybeNumber(
      firstMeaningfulValue(rawCompound, [
        "massErrorPpm",
        "ppmError",
        "ppmDifference",
        "errorPpm",
        "massPpmError",
        "massDifferencePpm",
        "deltaPPM",
        "deltaPpm",
        "error",
        "massError",
        "deltaMassPpm",
        "massErrorPpmPrecursorIon",
        "gcmsMassError",
        "deltaMass",
        "deltaPpmPrecursorIon",
      ])
    ),
    casID: normalizeIdentifier(
      firstMeaningfulValue(rawCompound, ["casID", "casId", "CAS"])
    ),
    keggID: normalizeIdentifier(
      firstMeaningfulValue(rawCompound, ["keggID", "keggId"])
    ),
    chebiID: normalizeIdentifier(
      firstMeaningfulValue(rawCompound, ["chebiID", "chebiId"])
    ),
    hmdbID: normalizeIdentifier(
      firstMeaningfulValue(rawCompound, ["hmdbID", "hmdbId"])
    ),
    lmID: normalizeIdentifier(firstMeaningfulValue(rawCompound, ["lmID", "lmId"])),
    pcID: normalizeIdentifier(firstMeaningfulValue(rawCompound, ["pcID", "pcId"])),
    knapsackID: normalizeIdentifier(
      firstMeaningfulValue(rawCompound, ["knapsackID", "knapsackId"])
    ),
    npatlasID: formatNpAtlasId(
      firstMeaningfulValue(rawCompound, ["npatlasID", "npatlasId"])
    ),
    agilentID: normalizeIdentifier(
      firstMeaningfulValue(rawCompound, ["agilentID", "agilentId"])
    ),
    inHouseID: normalizeIdentifier(
      firstMeaningfulValue(rawCompound, ["inHouseID", "inHouseId"])
    ),
    aspergillusID: normalizeIdentifier(
      firstMeaningfulValue(rawCompound, ["aspergillusID", "aspergillusId"])
    ),
    fahfaID: normalizeIdentifier(
      firstMeaningfulValue(rawCompound, ["fahfaID", "fahfaId"])
    ),
    ohPositionID: normalizeIdentifier(
      firstMeaningfulValue(rawCompound, ["ohPositionID", "ohPositionId"])
    ),
    pathways,
    pathwayEntries,
    pathway: pathways.join("; "),
    finalScore,
    score,
    rtScore,
    adductScore,
    ionizationScore,
    gcmsCosineScore: toMaybeNumber(
      firstMeaningfulValue(rawCompound, ["gcmsCosineScore"])
    ),
    matchedPeaks: toMaybeNumber(
      firstMeaningfulValue(rawCompound, ["matchedPeaks"])
    ),
    queryPeakCount: toMaybeNumber(
      firstMeaningfulValue(rawCompound, ["queryPeakCount"])
    ),
    libraryPeakCount: toMaybeNumber(
      firstMeaningfulValue(rawCompound, ["libraryPeakCount"])
    ),
    dbRI,
    riError,
    riErrorPct:
      toMaybeNumber(firstMeaningfulValue(rawCompound, ["riErrorPct"])) ??
      toRelativeErrorPercent(riError, dbRI),
    experimentalRI,
    dbEffectiveMobility: toMaybeNumber(
      firstMeaningfulValue(rawCompound, ["dbEffectiveMobility"])
    ),
    mobilityErrorPct: toMaybeNumber(
      firstMeaningfulValue(rawCompound, [
        "mobilityErrorPct",
        "effectiveMobilityErrorPct",
      ])
    ),
    rmtErrorPct: toMaybeNumber(
      firstMeaningfulValue(rawCompound, ["rmtErrorPct"])
    ),
    relativeMt: toMaybeNumber(
      firstMeaningfulValue(rawCompound, ["relativeMt"])
    ),
    absoluteMt: toMaybeNumber(
      firstMeaningfulValue(rawCompound, ["absoluteMt"])
    ),
    ccsError: toMaybeNumber(
      firstMeaningfulValue(rawCompound, ["ccsError", "deltaCcs", "ccsDifference"])
    ),
    ccsErrorPct: toMaybeNumber(
      firstMeaningfulValue(rawCompound, ["ccsErrorPct", "deltaCcsPct"])
    ),
    dbCcs: toMaybeNumber(
      firstMeaningfulValue(rawCompound, [
        "dbCcs",
        "dbCCS",
        "referenceCcs",
        "databaseCcs",
      ])
    ),
    msmsCosineScore: toMaybeNumber(
      firstMeaningfulValue(rawCompound, ["msmsCosineScore", "cosineScore"])
    ),
    collisionEnergy: toMaybeNumber(
      firstMeaningfulValue(rawCompound, ["collisionEnergy"])
    ),
    spectrumSource: firstMeaningfulValue(rawCompound, [
      "spectrumSource",
      "spectraSource",
      "librarySpectrumSource",
      "sourceType",
    ]),
  };

  return {
    ...normalizedCompound,
    externalIds: buildExternalIds(normalizedCompound),
  };
};

export const normalizeAnnotation = (annotation = {}, fallbackId = null) => {
  const compoundLike = annotation.compound || annotation.gcmsCompound || annotation;

  const normalizedCompound = normalizeCompound(compoundLike);
  const normalizedAnnotation = normalizeCompound(annotation);

  const dbRI = normalizedAnnotation.dbRI ?? normalizedCompound.dbRI;
  const riError = normalizedAnnotation.riError ?? normalizedCompound.riError;
  const explicitRiErrorPct =
    toMaybeNumber(firstMeaningfulValue(annotation, ["riErrorPct"])) ??
    toMaybeNumber(firstMeaningfulValue(compoundLike, ["riErrorPct"]));
  const riErrorPct =
    explicitRiErrorPct ?? toRelativeErrorPercent(riError, dbRI);

  return {
    ...normalizedCompound,
    compoundId: normalizedCompound.compoundId ?? fallbackId,
    mzCalc: normalizedAnnotation.mzCalc ?? normalizedCompound.mzCalc,
    neutralMassCalc:
      normalizedAnnotation.neutralMassCalc ?? normalizedCompound.neutralMassCalc,
    rank: normalizedAnnotation.rank ?? normalizedCompound.rank,
    adduct: normalizedAnnotation.adduct ?? normalizedCompound.adduct,
    detected: normalizedAnnotation.detected ?? normalizedCompound.detected,
    matchedSpectrumId:
      normalizedAnnotation.matchedSpectrumId ??
      normalizedCompound.matchedSpectrumId,
    massErrorPpm:
      normalizedAnnotation.massErrorPpm ?? normalizedCompound.massErrorPpm,
    finalScore:
      normalizedAnnotation.finalScore ?? normalizedCompound.finalScore,
    score: normalizedAnnotation.score ?? normalizedCompound.score,
    rtScore: normalizedAnnotation.rtScore ?? normalizedCompound.rtScore,
    adductScore: normalizedAnnotation.adductScore ?? normalizedCompound.adductScore,
    ionizationScore:
      normalizedAnnotation.ionizationScore ?? normalizedCompound.ionizationScore,
    gcmsCosineScore:
      normalizedAnnotation.gcmsCosineScore ?? normalizedCompound.gcmsCosineScore,
    matchedPeaks:
      normalizedAnnotation.matchedPeaks ?? normalizedCompound.matchedPeaks,
    queryPeakCount:
      normalizedAnnotation.queryPeakCount ?? normalizedCompound.queryPeakCount,
    libraryPeakCount:
      normalizedAnnotation.libraryPeakCount ?? normalizedCompound.libraryPeakCount,
    dbRI,
    riError,
    riErrorPct,
    experimentalRI:
      normalizedAnnotation.experimentalRI ?? normalizedCompound.experimentalRI,
    dbEffectiveMobility:
      normalizedAnnotation.dbEffectiveMobility ??
      normalizedCompound.dbEffectiveMobility,
    mobilityErrorPct:
      normalizedAnnotation.mobilityErrorPct ?? normalizedCompound.mobilityErrorPct,
    rmtErrorPct: normalizedAnnotation.rmtErrorPct ?? normalizedCompound.rmtErrorPct,
    relativeMt: normalizedAnnotation.relativeMt ?? normalizedCompound.relativeMt,
    absoluteMt: normalizedAnnotation.absoluteMt ?? normalizedCompound.absoluteMt,
    ccsError: normalizedAnnotation.ccsError ?? normalizedCompound.ccsError,
    ccsErrorPct:
      normalizedAnnotation.ccsErrorPct ?? normalizedCompound.ccsErrorPct,
    dbCcs: normalizedAnnotation.dbCcs ?? normalizedCompound.dbCcs,
    msmsCosineScore:
      normalizedAnnotation.msmsCosineScore ?? normalizedCompound.msmsCosineScore,
    collisionEnergy:
      normalizedAnnotation.collisionEnergy ?? normalizedCompound.collisionEnergy,
    spectrumSource:
      normalizedAnnotation.spectrumSource ?? normalizedCompound.spectrumSource,
  };
};
