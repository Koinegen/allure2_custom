/**
 * Utility for discovering Allure reports in a directory
 */

/**
 * Discover reports by checking for widgets/ or data/ directories
 * @param {string} baseDir - base directory to scan
 * @returns {Promise<Array>} - array of discovered report info objects
 */
export async function discoverReports(baseDir) {
  // In browser environment, we can't directly scan directories
  // This function will be used if we implement server-side discovery
  // For now, reports should be configured via window.multiReportConfig
  return [];
}

/**
 * Validate that a report directory contains valid Allure report structure
 * @param {string} reportPath - path to report directory
 * @returns {Promise<boolean>} - true if valid report
 */
export async function validateReport(reportPath) {
  try {
    // Check for widgets or data directory
    const widgetsUrl = `${reportPath}/widgets/summary.json`;
    const dataUrl = `${reportPath}/data/test-cases.json`;

    const widgetsCheck = fetch(widgetsUrl, { method: "HEAD" }).then((r) => r.ok);
    const dataCheck = fetch(dataUrl, { method: "HEAD" }).then((r) => r.ok);

    const results = await Promise.allSettled([widgetsCheck, dataCheck]);
    return results.some((r) => r.status === "fulfilled" && r.value === true);
  } catch (error) {
    return false;
  }
}

/**
 * Get report name from path
 * @param {string} reportPath - path to report
 * @returns {string} - report name
 */
export function getReportName(reportPath) {
  const parts = reportPath.split(/[/\\]/);
  return parts[parts.length - 1] || "report";
}

