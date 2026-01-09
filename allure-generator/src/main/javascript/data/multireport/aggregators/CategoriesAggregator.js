import MultiReportAggregator from "../MultiReportAggregator";

/**
 * Aggregator for Categories widget data
 */
class CategoriesAggregator extends MultiReportAggregator {
  mergeData(dataArray) {
    if (dataArray.length === 0) {
      return { items: [] };
    }

    // Merge categories by name
    const categoryMap = new Map();

    dataArray.forEach((data) => {
      const items = data.items || data;
      if (Array.isArray(items)) {
        items.forEach((item) => {
          const categoryName = item.name || item.categoryName;
          if (categoryName) {
            if (!categoryMap.has(categoryName)) {
              categoryMap.set(categoryName, {
                name: categoryName,
                statistic: { failed: 0, broken: 0, skipped: 0, passed: 0, unknown: 0, total: 0 },
              });
            }
            const existing = categoryMap.get(categoryName);
            if (item.statistic) {
              const merged = this.mergeStatistics([existing.statistic, item.statistic]);
              existing.statistic = merged;
            }
          }
        });
      }
    });

    return {
      items: Array.from(categoryMap.values()),
    };
  }
}

export default CategoriesAggregator;

