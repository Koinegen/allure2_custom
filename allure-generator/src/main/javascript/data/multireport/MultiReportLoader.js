/**
 * MultiReportLoader - loads JSON data from multiple Allure reports
 */
class MultiReportLoader {
  constructor(config) {
    this.config = config;
    this.loadedReports = new Map();
    this.loadingPromises = new Map();
  }

  /**
   * Load widget data from all reports
   * @param {string} widgetName - name of the widget (e.g., 'summary', 'categories')
   * @returns {Promise<Array>} - array of widget data from all reports
   */
  async loadWidgetData(widgetName) {
    const widgetPath = `widgets/${widgetName}.json`;
    const loadPromises = this.config.reports.map((report) =>
      this.loadFromReport(report, widgetPath),
    );

    const results = await Promise.allSettled(loadPromises);
    const loadedData = [];

    results.forEach((result, index) => {
      if (result.status === "fulfilled" && result.value) {
        loadedData.push({
          report: this.config.reports[index],
          data: result.value,
        });
      }
    });

    return loadedData;
  }

  /**
   * Load data file from a specific report
   * @param {Object} report - report info object
   * @param {string} filePath - relative path to the file (e.g., 'widgets/summary.json')
   * @returns {Promise<Object>} - parsed JSON data
   */
  async loadFromReport(report, filePath) {
    const cacheKey = `${report.path}/${filePath}`;

    if (this.loadedReports.has(cacheKey)) {
      return this.loadedReports.get(cacheKey);
    }

    if (this.loadingPromises.has(cacheKey)) {
      return this.loadingPromises.get(cacheKey);
    }

    const loadPromise = this.fetchReportFile(report, filePath)
      .then((data) => {
        this.loadedReports.set(cacheKey, data);
        this.loadingPromises.delete(cacheKey);
        return data;
      })
      .catch((error) => {
        this.loadingPromises.delete(cacheKey);
        throw error;
      });

    this.loadingPromises.set(cacheKey, loadPromise);
    return loadPromise;
  }

  /**
   * Fetch a file from a report directory
   * @param {Object} report - report info object
   * @param {string} filePath - relative path to the file
   * @returns {Promise<Object>} - parsed JSON data
   */
  async fetchReportFile(report, filePath) {
    const baseUrl = this.getBaseUrl();
    const reportUrl = this.buildReportUrl(baseUrl, report.path, filePath);

    try {
      const response = await fetch(reportUrl);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      const data = await response.json();
      return data;
    } catch (error) {
      throw new Error(`Failed to load ${filePath} from ${report.name}: ${error.message}`);
    }
  }

  /**
   * Get base URL of current page (origin only, without path)
   * @returns {string} - base URL (origin only)
   */
  getBaseUrl() {
    if (typeof window !== "undefined" && window.location) {
      const url = new URL(window.location.href);
      return url.origin;
    }
    return "";
  }

  /**
   * Build URL to a file in a report directory
   * @param {string} baseUrl - base URL (origin only)
   * @param {string} reportPath - relative path to report directory (from reportsBaseDir)
   * @param {string} filePath - relative path to file within report
   * @returns {string} - full URL
   */
  buildReportUrl(baseUrl, reportPath, filePath) {
    let normalizedReportPath = String(reportPath || "").replace(/\\/g, "/");
    let normalizedFilePath = String(filePath || "").replace(/\\/g, "/");
    let reportsBaseDir = String(this.config.reportsBaseDir || "").replace(/\\/g, "/");

    normalizedReportPath = normalizedReportPath.replace(/^\/+|\/+$/g, "");
    normalizedFilePath = normalizedFilePath.replace(/^\/+|\/+$/g, "");
    reportsBaseDir = reportsBaseDir.replace(/^\/+|\/+$/g, "");

    const pathParts = [];
    if (reportsBaseDir) {
      pathParts.push(reportsBaseDir);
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
  }

  /**
   * Clear cache
   */
  clearCache() {
    this.loadedReports.clear();
    this.loadingPromises.clear();
  }
}

export default MultiReportLoader;

