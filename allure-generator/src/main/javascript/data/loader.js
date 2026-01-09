const ensureReportDataReady = () =>
  new Promise(function (resolve) {
    (function waitForReady() {
      if (window.reportDataReady !== false) {
        return resolve(true);
      }
      setTimeout(waitForReady, 30);
    })();
  });

const loadReportData = (name) => {
  return ensureReportDataReady().then(function () {
    return new Promise(function (resolve, reject) {
      if (window.reportData[name]) {
        resolve(window.reportData[name]);
      } else {
        reject("not found");
      }
    });
  });
};

const buildMultiReportUrl = (url, sourceReport) => {
  if (!window.multiReportConfig || !sourceReport) {
    return null;
  }

  const baseUrl = typeof window !== "undefined" && window.location
    ? new URL(window.location.href).origin
    : "";
  const reportsBaseDir = window.multiReportConfig.reportsBaseDir || "";
  const reportPath = sourceReport.path || "";
  const filePath = url;

  let normalizedReportPath = String(reportPath || "").replace(/\\/g, "/");
  let normalizedFilePath = String(filePath || "").replace(/\\/g, "/");
  let normalizedReportsBaseDir = String(reportsBaseDir || "").replace(/\\/g, "/");

  normalizedReportPath = normalizedReportPath.replace(/^\/+|\/+$/g, "");
  normalizedFilePath = normalizedFilePath.replace(/^\/+|\/+$/g, "");
  normalizedReportsBaseDir = normalizedReportsBaseDir.replace(/^\/+|\/+$/g, "");

  const pathParts = [];
  if (normalizedReportsBaseDir) {
    pathParts.push(normalizedReportsBaseDir);
  }
  if (normalizedReportPath) {
    pathParts.push(normalizedReportPath);
  }
  if (normalizedFilePath) {
    pathParts.push(normalizedFilePath);
  }

  if (pathParts.length === 0) {
    return baseUrl + "/";
  }

  let fullPath = "/" + pathParts.join("/");
  fullPath = fullPath.replace(/\/{2,}/g, "/");

  return baseUrl + fullPath;
};

export const reportDataUrl = async (url, contentType = "application/octet-stream", sourceReport = null) => {
  if (window.multiReportMode && window.multiReportConfig) {
    if (sourceReport) {
      const multiReportUrl = buildMultiReportUrl(url, sourceReport);
      if (multiReportUrl) {
        return multiReportUrl;
      }
    }
    return url;
  }

  if (window.reportData) {
    const value = await loadReportData(url);
    return `data:${contentType};base64,${value}`;
  }
  return url;
};
