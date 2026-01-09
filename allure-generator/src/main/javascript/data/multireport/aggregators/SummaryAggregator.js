import MultiReportAggregator from "../MultiReportAggregator";

/**
 * Aggregator for Summary widget data
 */
class SummaryAggregator extends MultiReportAggregator {
  mergeData(dataArray) {
    if (dataArray.length === 0) {
      return null;
    }

    // Merge statistics
    const statistics = dataArray.map((d) => d.statistic).filter(Boolean);
    const mergedStatistic = this.mergeStatistics(statistics);

    // Merge time
    const timeData = dataArray.map((d) => d.time).filter(Boolean);
    const mergedTime = this.mergeTime(timeData);

    // Collect all test runs
    const testRuns = dataArray
      .map((d) => d.testRuns || [])
      .flat()
      .filter((run, index, self) => self.indexOf(run) === index); // unique

    // Use report name from first report or default
    const reportName =
      dataArray.find((d) => d.reportName)?.reportName || "Multi-Report";

    return {
      reportName,
      testRuns,
      statistic: mergedStatistic,
      time: mergedTime,
    };
  }
}

export default SummaryAggregator;

