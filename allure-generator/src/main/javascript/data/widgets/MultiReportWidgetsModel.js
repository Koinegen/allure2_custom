import { Model } from "backbone";
import MultiReportLoader from "../multireport/MultiReportLoader";
import AggregatorFactory from "../multireport/AggregatorFactory";

/**
 * Model for widgets in multi-report mode
 * Loads and aggregates data from multiple reports
 */
export default class MultiReportWidgetsModel extends Model {
  initialize(model, options) {
    this.options = options;
    this.loader = null;
    this.aggregator = null;

    if (window.multiReportConfig) {
      this.loader = new MultiReportLoader(window.multiReportConfig);
      this.aggregator = AggregatorFactory.createAggregator(
        this.options.name,
        this.loader,
      );
    }
  }

  url() {
    return `widgets/${this.options.name}.json`;
  }

  parse(data) {
    return Array.isArray(data) ? { items: data } : data;
  }

  async fetch(options) {
    if (!this.loader || !this.aggregator) {
      throw new Error("Multi-report mode not initialized. Check window.multiReportConfig");
    }

    try {
      const aggregatedData = await this.aggregator.aggregate(this.options.name);
      this.set(this.parse(aggregatedData));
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

  getWidgetData(name) {
    const items = this.get(name);
    return new Model(Array.isArray(items) ? { items } : items);
  }
}

