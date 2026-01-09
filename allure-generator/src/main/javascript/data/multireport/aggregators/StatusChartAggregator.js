import MultiReportAggregator from "../MultiReportAggregator";

/**
 * Aggregator for Status Chart widget data
 */
class StatusChartAggregator extends MultiReportAggregator {
  mergeData(dataArray) {
    if (dataArray.length === 0) {
      return [];
    }

    // Merge chart data by time
    const timeMap = new Map();

    dataArray.forEach((data) => {
      const items = Array.isArray(data) ? data : data.items || [];
      items.forEach((item) => {
        const timeKey = item.time || item.date || item.timestamp;
        if (timeKey) {
          if (!timeMap.has(timeKey)) {
            timeMap.set(timeKey, {
              time: timeKey,
              statistic: { failed: 0, broken: 0, skipped: 0, passed: 0, unknown: 0, total: 0 },
            });
          }
          const existing = timeMap.get(timeKey);
          if (item.statistic) {
            const merged = this.mergeStatistics([existing.statistic, item.statistic]);
            existing.statistic = merged;
          }
        }
      });
    });

    // Sort by time
    return Array.from(timeMap.values()).sort((a, b) => {
      const timeA = a.time || 0;
      const timeB = b.time || 0;
      return timeA - timeB;
    });
  }
}

export default StatusChartAggregator;

