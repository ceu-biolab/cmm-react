import { describe, expect, it } from "vitest";
import {
  buildCsvContent,
  buildExcelContent,
  buildJsonContent,
} from "../../utils/fileDownloadExport";

const decodeStoredZipEntries = (bytes) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder();
  const entries = {};
  let offset = 0;

  while (offset + 30 <= bytes.length) {
    const signature = view.getUint32(offset, true);
    if (signature !== 0x04034b50) {
      break;
    }
    const compression = view.getUint16(offset + 8, true);
    const compressedSize = view.getUint32(offset + 18, true);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const name = decoder.decode(bytes.subarray(nameStart, nameStart + nameLength));

    expect(compression).toBe(0);
    entries[name] = decoder.decode(
      bytes.subarray(dataStart, dataStart + compressedSize)
    );
    offset = dataStart + compressedSize;
  }

  return entries;
};

const headers = ["ID", "Name", "CCS Error (Å²)"];
const keys = ["compoundId", "compoundName", "ccsError"];
const groups = [
  {
    label: "Feature 1",
    featureMeta: {
      experimentalMz: 400.3432,
      experimentalRt: 18.84,
      detectedAdduct: "[M+H]+",
    },
    compounds: [{ compoundId: 1, compoundName: "Compound A", ccsError: -0.5 }],
  },
  {
    label: "Feature 2",
    featureMeta: {
      experimentalMz: 422.3234,
      experimentalRt: 18.84,
    },
    compounds: [{ compoundId: 2, compoundName: "Compound B", ccsError: 0.4 }],
  },
];

describe("FileDownload grouped exports", () => {
  it("adds feature columns and feature metadata to grouped CSV exports", () => {
    const csv = buildCsvContent({ headers, keys, groups });

    expect(csv.split("\n")[0]).toBe(
      '"Feature Index","Feature","Experimental m/z","Experimental RT (min)","Detected Adduct","ID","Name","CCS Error (Å²)"'
    );
    expect(csv).toContain(
      '"1","Feature 1","400.3432","18.84","[M+H]+","1","Compound A","-0.5"'
    );
    expect(csv).toContain(
      '"2","Feature 2","422.3234","18.84","","2","Compound B","0.4"'
    );
  });

  it("adds a features level with feature metadata to grouped JSON exports", () => {
    const parsed = JSON.parse(buildJsonContent({ keys, groups }));

    expect(parsed.features).toHaveLength(2);
    expect(parsed.features[0]).toMatchObject({
      featureIndex: 1,
      featureLabel: "Feature 1",
      experimentalMz: 400.3432,
      experimentalRt: 18.84,
      detectedAdduct: "[M+H]+",
      compounds: [{ compoundId: 1, compoundName: "Compound A", ccsError: -0.5 }],
    });
  });

  it("creates a valid OOXML .xlsx workbook with one worksheet per feature for grouped exports", () => {
    const xlsxBytes = buildExcelContent({ headers, keys, groups });

    expect(xlsxBytes).toBeInstanceOf(Uint8Array);
    expect(xlsxBytes[0]).toBe(0x50); // 'P'
    expect(xlsxBytes[1]).toBe(0x4b); // 'K'

    const entries = decodeStoredZipEntries(xlsxBytes);
    expect(entries["[Content_Types].xml"]).toContain("sheet1.xml");
    expect(entries["[Content_Types].xml"]).toContain("sheet2.xml");
    expect(entries["xl/workbook.xml"]).toContain('name="Feature 1"');
    expect(entries["xl/workbook.xml"]).toContain('name="Feature 2"');
    expect(entries["xl/worksheets/sheet1.xml"]).toContain("Compound A");
    expect(entries["xl/worksheets/sheet1.xml"]).toContain("CCS Error (Å²)");
    expect(entries["xl/worksheets/sheet1.xml"]).toContain("<v>400.3432</v>");
    expect(entries["xl/worksheets/sheet2.xml"]).toContain("Compound B");
  });

  it("creates a valid OOXML .xlsx workbook for flat exports", () => {
    const xlsxBytes = buildExcelContent({
      headers,
      keys,
      data: [{ compoundId: 1, compoundName: "Compound A", ccsError: -0.5 }],
    });

    const entries = decodeStoredZipEntries(xlsxBytes);
    expect(entries["xl/workbook.xml"]).toContain('name="Results"');
    expect(entries["xl/worksheets/sheet1.xml"]).toContain('t="n"><v>1</v>');
    expect(entries["xl/worksheets/sheet1.xml"]).toContain('t="n"><v>-0.5</v>');
    expect(entries["xl/worksheets/sheet1.xml"]).toContain("Compound A");
  });
});
