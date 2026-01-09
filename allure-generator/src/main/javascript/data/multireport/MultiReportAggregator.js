/**
 * Base class for aggregating data from multiple reports
 */
class MultiReportAggregator {
  constructor(loader) {
    this.loader = loader;
  }

  /**
   * Aggregate widget data from all reports
   * @param {string} widgetName - name of the widget
   * @returns {Promise<Object>} - aggregated data
   */
  async aggregate(widgetName) {
    const reportsData = await this.loader.loadWidgetData(widgetName);
    if (reportsData.length === 0) {
      throw new Error(`No data found for widget: ${widgetName}`);
    }
    return this.mergeData(reportsData.map((r) => r.data));
  }

  /**
   * Merge data from multiple reports
   * Must be implemented by subclasses
   * @param {Array<Object>} dataArray - array of data objects from different reports
   * @returns {Object} - merged data
   */
  mergeData(dataArray) {
    throw new Error("mergeData must be implemented by subclass");
  }

  /**
   * Merge statistics from multiple reports
   * @param {Array<Object>} statistics - array of statistic objects
   * @returns {Object} - merged statistic
   */
  mergeStatistics(statistics) {
    return statistics.reduce(
      (acc, stat) => {
        if (!stat) return acc;
        return {
          failed: (acc.failed || 0) + (stat.failed || 0),
          broken: (acc.broken || 0) + (stat.broken || 0),
          skipped: (acc.skipped || 0) + (stat.skipped || 0),
          passed: (acc.passed || 0) + (stat.passed || 0),
          unknown: (acc.unknown || 0) + (stat.unknown || 0),
          total:
            (acc.total || 0) +
            (stat.total ||
              (stat.failed || 0) +
                (stat.broken || 0) +
                (stat.skipped || 0) +
                (stat.passed || 0) +
                (stat.unknown || 0)),
        };
      },
      { failed: 0, broken: 0, skipped: 0, passed: 0, unknown: 0, total: 0 },
    );
  }

  /**
   * Merge time data from multiple reports
   * @param {Array<Object>} timeData - array of time objects
   * @returns {Object} - merged time data
   */
  mergeTime(timeData) {
    return timeData.reduce(
      (acc, time) => {
        if (!time) return acc;
        return {
          duration: (acc.duration || 0) + (time.duration || 0),
          minDuration: Math.min(
            acc.minDuration !== undefined ? acc.minDuration : Infinity,
            time.minDuration !== undefined ? time.minDuration : Infinity,
          ),
          maxDuration: Math.max(
            acc.maxDuration !== undefined ? acc.maxDuration : 0,
            time.maxDuration !== undefined ? time.maxDuration : 0,
          ),
          sumDuration: (acc.sumDuration || 0) + (time.sumDuration || time.duration || 0),
        };
      },
      { duration: 0, sumDuration: 0 },
    );
  }
}

export default MultiReportAggregator;

