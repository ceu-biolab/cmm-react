import {
  buildCsvContent,
  buildExcelContent,
  buildJsonContent,
  normalizeExportGroups,
} from "../../utils/fileDownloadExport";

const replaceExtension = (filename, nextExtension) => {
  const base = String(filename || "results.csv");
  if (/\.(csv|json|xls|xlsx)$/i.test(base)) {
    return base.replace(/\.(csv|json|xls|xlsx)$/i, nextExtension);
  }
  return `${base}${nextExtension}`;
};

const FileDownload = ({
  data,
  headers,
  keys,
  filename = "results.csv",
  groups,
}) => {
  const normalizedGroups = normalizeExportGroups(groups);
  const exportGroups = normalizedGroups.length ? normalizedGroups : null;

  const triggerDownload = (blob, name) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", name);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const downloadCSV = () => {
    const csvContent = buildCsvContent({
      data,
      headers,
      keys,
      groups: exportGroups,
    });
    const blob = new Blob(["\uFEFF", csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    triggerDownload(blob, replaceExtension(filename, ".csv"));
  };

  const downloadJSON = () => {
    const jsonContent = buildJsonContent({
      data,
      keys,
      groups: exportGroups,
    });
    const blob = new Blob([jsonContent], {
      type: "application/json;charset=utf-8;",
    });
    triggerDownload(blob, replaceExtension(filename, ".json"));
  };

  const downloadExcel = () => {
    const excelBytes = buildExcelContent({
      data,
      headers,
      keys,
      groups: exportGroups,
    });
    const blob = new Blob([excelBytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    triggerDownload(blob, replaceExtension(filename, ".xlsx"));
  };

  return (
    <div className="download-buttons">
      <button
        type="button"
        onClick={downloadCSV}
        className="button-download"
        title="Download UTF-8 CSV"
      >
        Download Compounds CSV
      </button>

      <button
        type="button"
        onClick={downloadExcel}
        className="button-download"
        title="Download Excel (.xlsx)"
      >
        Download Compounds Excel (.xlsx)
      </button>

      <button
        type="button"
        onClick={downloadJSON}
        className="button-download"
        title="Download JSON"
      >
        Download Compounds JSON
      </button>
    </div>
  );
};

export default FileDownload;
