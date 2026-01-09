import MultiReportAggregator from "./MultiReportAggregator";
import SummaryAggregator from "./aggregators/SummaryAggregator";
import CategoriesAggregator from "./aggregators/CategoriesAggregator";
import StatusChartAggregator from "./aggregators/StatusChartAggregator";

/**
 * Factory for creating appropriate aggregators for different widget types
 */
class AggregatorFactory {
  static createAggregator(widgetName, loader) {
    switch (widgetName) {
      case "summary":
        return new SummaryAggregator(loader);
      case "categories":
        return new CategoriesAggregator(loader);
      case "status-chart":
        return new StatusChartAggregator(loader);
      default:
        return new (class extends MultiReportAggregator {
          mergeData(dataArray) {
            if (dataArray.length === 0) return null;
            if (Array.isArray(dataArray[0])) {
              return dataArray.flat();
            }
            if (dataArray[0].statistic) {
              return {
                ...dataArray[0],
                statistic: this.mergeStatistics(dataArray.map((d) => d.statistic)),
              };
            }
            return dataArray[0];
          }
        })(loader);
    }
  }
}

export default AggregatorFactory;

