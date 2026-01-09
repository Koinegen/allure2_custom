import { Model } from "backbone";
import { findWhere } from "underscore";
import { makeArray } from "../../utils/arrays";
import MultiReportLoader from "./MultiReportLoader";

function collectAttachments({ steps, attachments }) {
  return makeArray(steps)
    .reduce((result, step) => result.concat(collectAttachments(step)), [])
    .concat(makeArray(attachments));
}

export default class MultiReportTestResultModel extends Model {
  get idAttribute() {
    return "uid";
  }

  initialize(attributes, options) {
    super.initialize(attributes, options);
    this.loader = null;

    if (window.multiReportConfig) {
      this.loader = new MultiReportLoader(window.multiReportConfig);
    }
  }

  async fetch(options) {
    if (!this.loader) {
      throw new Error("Multi-report mode not initialized. Check window.multiReportConfig");
    }

    try {
      const filePath = `data/test-cases/${this.id}.json`;
      const sourceReport = this.get("_sourceReport");

      if (sourceReport) {
        try {
          const testResult = await this.loader.loadFromReport(sourceReport, filePath);
          if (testResult) {
            const parsedData = this.parse(testResult);
            this.set(parsedData || testResult);
            if (options && options.success) {
              options.success(this, testResult, options);
            }
            return Promise.resolve(testResult);
          }
        } catch (error) {
          this.unset("_sourceReport");
        }
      }

      for (const report of this.loader.config.reports) {
        if (sourceReport && report.path === sourceReport.path) {
          continue;
        }
        try {
          const testResult = await this.loader.loadFromReport(report, filePath);
          if (testResult) {
            const parsedData = this.parse(testResult);
            this.set(parsedData || testResult);
            this.set("_sourceReport", report);
            if (options && options.success) {
              options.success(this, testResult, options);
            }
            return Promise.resolve(testResult);
          }
        } catch (error) {
          continue;
        }
      }

      const error = new Error(`Test result with uid "${this.id}" not found in any report`);
      if (options && options.error) {
        options.error(this, error, options);
      }
      return Promise.reject(error);
    } catch (error) {
      if (options && options.error) {
        options.error(this, error, options);
      }
      return Promise.reject(error);
    }
  }

  parse(testResult) {
    this.allAttachments = makeArray(testResult.beforeStages)
      .concat(makeArray(testResult.testStage))
      .concat(makeArray(testResult.afterStages))
      .reduce((result, stage) => result.concat(collectAttachments(stage)), []);
    return testResult;
  }

  getAttachment(uid) {
    return findWhere(this.allAttachments, { uid: uid.toString() });
  }

  url() {
    return `data/test-cases/${this.id}.json`;
  }
}

