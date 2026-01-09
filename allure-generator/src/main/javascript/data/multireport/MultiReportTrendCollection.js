import { Collection } from "backbone";
import { flatten, keys, omit, uniq, values } from "underscore";
import MultiReportLoader from "./MultiReportLoader";
import AggregatorFactory from "./AggregatorFactory";

/**
 * TrendCollection for multi-report mode
 * Loads and aggregates trend widget data from multiple reports
 */
export default class MultiReportTrendCollection extends Collection {
  initialize(models, options) {
    this.options = options;
    this.url = `widgets/${this.options.name}.json`;
    this.loader = null;
    this.aggregator = null;

    if (window.multiReportConfig) {
      this.loader = new MultiReportLoader(window.multiReportConfig);
      this.aggregator = AggregatorFactory.createAggregator(this.options.name, this.loader);
    }
  }

  async fetch(options) {
    if (!this.loader || !this.aggregator) {
      throw new Error("Multi-report mode not initialized. Check window.multiReportConfig");
    }

    try {
      const aggregatedData = await this.aggregator.aggregate(this.options.name);
      const parsed = this.parse(aggregatedData);
      this.reset(parsed);

      if (options && options.success) {
        options.success(this, parsed, options);
      }

      return Promise.resolve(parsed);
    } catch (error) {
      if (options && options.error) {
        options.error(this, error, options);
      }
      return Promise.reject(error);
    }
  }

  parse(response) {
    const data = Array.isArray(response) ? response : (response.items || []);
    return data.reverse().map((item, id) => {
      return {
        ...item,
        id,
        name: item.buildOrder ? `#${item.buildOrder}` : "",
        total: values(omit(item.data, "total")).reduce((prev, curr) => prev + curr, 0),
        data: omit(item.data, "total"),
      };
    });
  }

  keys() {
    return uniq(flatten(this.map((model) => keys(model.get("data")))));
  }

  sortedKeysByLastValue() {
    const lastModel = this.last();
    if (!lastModel) {
      return [];
    }
    const lastData = lastModel.get("data");
    const allKeys = this.keys();
    return allKeys.sort((a, b) => (lastData[b] || 0) - (lastData[a] || 0));
  }
}

