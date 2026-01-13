import { App, SuggestModal } from "obsidian";
import { PayloadApp } from "../settings";

export class SelectAppModal extends SuggestModal<PayloadApp> {
  apps: PayloadApp[];
  onChoose: (app: PayloadApp) => void;

  constructor(app: App, apps: PayloadApp[], onChoose: (app: PayloadApp) => void) {
    super(app);
    this.apps = apps;
    this.onChoose = onChoose;
  }

  getSuggestions(query: string): PayloadApp[] {
    return this.apps.filter((app) =>
      app.name.toLowerCase().includes(query.toLowerCase())
    );
  }

  renderSuggestion(app: PayloadApp, el: HTMLElement) {
    el.createEl("div", { text: app.name });
    el.createEl("small", { text: app.url });
  }

  onChooseSuggestion(app: PayloadApp, evt: MouseEvent | KeyboardEvent) {
    this.onChoose(app);
  }
}
