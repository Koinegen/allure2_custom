import TreeCollection from "../../data/tree/TreeCollection";
import MultiReportTreeCollection from "../../data/multireport/MultiReportTreeCollection";
import AppLayout from "../../layouts/application/AppLayout";
import TimelineView from "./TimelineView";

export default class TimelineLayout extends AppLayout {
  initialize({ url }) {
    super.initialize();
    const CollectionClass = window.multiReportMode && window.multiReportConfig
      ? MultiReportTreeCollection
      : TreeCollection;
    this.items = new CollectionClass([], { url, parse: true });
  }

  loadData() {
    return this.items.fetch();
  }

  getContentView() {
    return new TimelineView({ collection: this.items });
  }
}
