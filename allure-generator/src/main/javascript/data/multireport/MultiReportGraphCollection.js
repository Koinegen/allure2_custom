import { Collection } from "backbone";
import MultiReportLoader from "./MultiReportLoader";
import AggregatorFactory from "./AggregatorFactory";

/**
 * GraphCollection for multi-report mode
 * Loads and aggregates graph widget data from multiple reports
 */
export default class MultiReportGraphCollection extends Collection {
  initialize() {
    this.loader = null;
    this.aggregator = null;

    if (window.multiReportConfig) {
      this.loader = new MultiReportLoader(window.multiReportConfig);
      this.aggregator = AggregatorFactory.createAggregator("status-chart", this.loader);
    }
  }

  url() {
    return "widgets/status-chart.json";
  }

  async fetch(options) {
    if (!this.loader || !this.aggregator) {
      throw new Error("Multi-report mode not initialized. Check window.multiReportConfig");
    }

    try {
      const aggregatedData = await this.aggregator.aggregate("status-chart");
      const items = Array.isArray(aggregatedData) ? aggregatedData : [aggregatedData];
      this.reset(items);

      if (options && options.success) {
        options.success(this, aggregatedData, options);
      }

      return Promise.resolve(aggregatedData);
    } catch (error) {
      if (options && options.error) {
        options.error(this, error, options);
      }
      return Promise.reject(error);
    }
  }
}

