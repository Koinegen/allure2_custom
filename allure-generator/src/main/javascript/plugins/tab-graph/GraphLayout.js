import WidgetsGridView from "../../components/widgets-grid/WidgetsGridView";
import AppLayout from "../../layouts/application/AppLayout";
import GraphCollection from "./GraphCollection";
import MultiReportGraphCollection from "../../data/multireport/MultiReportGraphCollection";

export default class GraphLayout extends AppLayout {
  initialize() {
    const CollectionClass = window.multiReportMode && window.multiReportConfig
      ? MultiReportGraphCollection
      : GraphCollection;
    this.collection = new CollectionClass();
  }

  loadData() {
    return this.collection.fetch();
  }

  getContentView() {
    return new WidgetsGridView({ model: this.collection, tabName: "graph" });
  }
}
