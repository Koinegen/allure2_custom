import { Collection } from "backbone";
import { findWhere, flatten } from "underscore";
import { values } from "../../utils/statuses";
import MultiReportLoader from "./MultiReportLoader";

function updateTime(timeA, timeB, field, operation) {
  if (timeB && timeB[field]) {
    timeA[field] = operation(timeA[field], timeB[field]);
  }
}

/**
 * TreeCollection for multi-report mode
 * Loads and merges tree data from multiple reports
 */
export default class MultiReportTreeCollection extends Collection {
  initialize(models, { url }) {
    this.url = url;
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
      const filePath = this.url;
      const loadPromises = this.loader.config.reports.map((report) =>
        this.loader.loadFromReport(report, filePath).then((data) => ({
          report,
          data,
        })),
      );

      const results = await Promise.allSettled(loadPromises);
      const loadedData = [];

      results.forEach((result) => {
        if (result.status === "fulfilled" && result.value) {
          loadedData.push(result.value);
        }
      });

      if (loadedData.length === 0) {
        throw new Error(`No data found for ${filePath} in any report`);
      }

      const mergedData = this.mergeTreeData(loadedData);
      this.parse(mergedData);

      if (options && options.success) {
        options.success(this, mergedData, options);
      }

      return Promise.resolve(mergedData);
    } catch (error) {
      if (options && options.error) {
        options.error(this, error, options);
      }
      return Promise.reject(error);
    }
  }

  mergeTreeData(loadedDataArray) {
    if (loadedDataArray.length === 0) {
      return { uid: "root", children: [] };
    }

    if (loadedDataArray.length === 1) {
      const { data, report } = loadedDataArray[0];
      this.annotateTreeWithReport(data, report);
      return data;
    }

    const allChildren = [];
    loadedDataArray.forEach(({ data, report }) => {
      if (data.children && Array.isArray(data.children)) {
        const annotatedChildren = data.children.map((child) =>
          this.annotateNodeWithReport(child, report),
        );
        allChildren.push(...annotatedChildren);
      }
    });

    const allResults = this.getFlattenTestResults(allChildren);

    const mergedStatistic = this.calculateStatistic(allResults);
    const mergedTime = this.calculateTime(allResults);

    return {
      uid: "root",
      children: allChildren,
      statistic: mergedStatistic,
      time: mergedTime,
    };
  }

  annotateTreeWithReport(node, report) {
    if (!node.children) {
      node._sourceReportPath = report.path;
    } else {
      node.children.forEach((child) => this.annotateTreeWithReport(child, report));
    }
  }

  annotateNodeWithReport(node, report) {
    if (node.children) {
      const annotatedChildren = node.children.map((child) =>
        this.annotateNodeWithReport(child, report),
      );
      return {
        ...node,
        children: annotatedChildren,
      };
    }
    return {
      ...node,
      _sourceReportPath: report.path,
    };
  }

  getFlattenTestResults(children) {
    return flatten(
      children.map((child) => {
        if (child.children) {
          return this.getFlattenTestResults(child.children);
        }
        return child;
      }),
    );
  }

  parse({ uid, children }) {
    const items = children || [];
    this.uid = uid;
    this.allResults = this.getFlattenTestResults(items);
    this.allNodes = items;
    this.time = this.calculateTime(this.allResults);
    this.statistic = this.calculateStatistic(this.allResults);
    return items;
  }

  applyFilterAndSorting(filter, sorter) {
    const newChildren = this.getFilteredAndSortedChildren(this.allNodes, filter, sorter);
    this.reset(newChildren);
    this.testResults = this.getFlattenTestResults(newChildren);
  }

  getFilteredAndSortedChildren(children, filter, sorter) {
    return this.calculateOrder(children)
      .map((child) => {
        if (child.children) {
          const newChildren = this.getFilteredAndSortedChildren(child.children, filter, sorter);
          return {
            ...child,
            children: newChildren,
            statistic: this.calculateStatistic(newChildren),
            time: this.calculateTime(newChildren),
          };
        }
        return child;
      })
      .filter(filter)
      .sort(sorter);
  }

  findLeaf(parentUid, uid) {
    const leaf = findWhere(this.allResults, { parentUid, uid });
    if (!leaf && this.allNodes) {
      const findInNodes = (nodes) => {
        for (const node of nodes) {
          if (node.children) {
            const found = findInNodes(node.children);
            if (found) return found;
          } else if (node.parentUid === parentUid && node.uid === uid) {
            return node;
          }
        }
        return null;
      };
      return findInNodes(this.allNodes);
    }
    return leaf;
  }

  getFirstTestResult() {
    if (this.testResults.length > 0) {
      return this.testResults[0];
    }
  }

  getLastTestResult() {
    if (this.testResults.length > 0) {
      return this.testResults[this.testResults.length - 1];
    }
  }

  getNextTestResult(testResultUid) {
    const index = this.testResults.findIndex((testResult) => testResult.uid === testResultUid);
    if (index < this.testResults.length - 1) {
      return this.testResults[index + 1];
    }
  }

  getPreviousTestResult(testResultUid) {
    const index = this.testResults.findIndex((testResult) => testResult.uid === testResultUid);
    if (index > 0) {
      return this.testResults[index - 1];
    }
  }

  calculateOrder(items) {
    if (items) {
      let index = 0;
      items.forEach((item) => {
        if (item.children) {
          this.calculateOrder(item.children);
        } else {
          item.order = ++index;
        }
      });
      return items;
    }
    return [];
  }

  calculateStatistic(items) {
    const statistic = {};
    values.forEach((value) => {
      statistic[value] = 0;
    });
    items.forEach((item) => {
      if (item.children) {
        values.forEach((value) => {
          statistic[value] += item.statistic ? item.statistic[value] : 0;
        });
      } else {
        statistic[item.status]++;
      }
    });
    return statistic;
  }

  calculateTime(items) {
    const time = {
      maxDuration: Number.MIN_VALUE,
      minDuration: Number.MAX_VALUE,
      sumDuration: 0,
      duration: 0,
      start: Number.MAX_VALUE,
      stop: Number.MIN_VALUE,
    };
    items.forEach((item) => {
      if (item.children) {
        updateTime(time, item.time, "maxDuration", Math.max);
        updateTime(time, item.time, "minDuration", Math.min);
        updateTime(time, item.time, "sumDuration", (a, b) => a + b);
      } else if (item.time && isFinite(item.time.duration)) {
        time.maxDuration = Math.max(time.maxDuration, item.time.duration);
        time.minDuration = Math.min(time.minDuration, item.time.duration);
        time.sumDuration = time.sumDuration + item.time.duration;
      }
      updateTime(time, item.time, "start", Math.min);
      updateTime(time, item.time, "stop", Math.max);
      time.duration = time.stop - time.start;
    });
    return time;
  }
}

