import { App, PluginSettingTab, Setting, Notice, requestUrl, Modal } from "obsidian";
import type PayloadHelperPlugin from "../../main";

export interface PayloadApp {
  name: string;
  apiKey: string;
  url: string;
  localPath?: string; // New field for local path
  lastSynced?: number;
  lastSyncStatus?: "success" | "failed";
  syncFields?: string[];
}

export interface PayloadHelperSettings {
  apps: PayloadApp[];
  timezone: string;
}

export const DEFAULT_SETTINGS: PayloadHelperSettings = {
  apps: [],
  timezone: "Asia/Shanghai",
};

export class PayloadHelperSettingsTab extends PluginSettingTab {
  plugin: PayloadHelperPlugin;

  constructor(app: App, plugin: PayloadHelperPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;

    containerEl.empty();

    containerEl.createEl("h2", { text: "Payload Helper Settings" });

    new Setting(containerEl)
      .setName("Timezone")
      .setDesc("Timezone for syncing dates (e.g. 'Asia/Shanghai', 'UTC')")
      .addText((text) =>
        text
          .setPlaceholder("Asia/Shanghai")
          .setValue(this.plugin.settings.timezone)
          .onChange(async (value) => {
            this.plugin.settings.timezone = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Apps")
      .setDesc("Manage your apps")
      .addButton((button) => {
        button
          .setButtonText("Add App")
          .setCta()
          .onClick(async () => {
            this.plugin.settings.apps.push({
              name: "",
              apiKey: "",
              url: "https://",
              localPath: "",
              syncFields: [],
            });
            await this.plugin.saveSettings();
            this.display();
          });
      });

    this.plugin.settings.apps.forEach((app, index) => {
      const div = containerEl.createDiv({ cls: "app-setting-item x-setting-item" });
      div.style.border = "1px solid var(--background-modifier-border)";
      div.style.padding = "10px";
      div.style.marginBottom = "10px";
      div.style.borderRadius = "5px";

      new Setting(div).setName("App Name").addText((text) =>
        text
          .setPlaceholder("App Name")
          .setValue(app.name)
          .onChange(async (value) => {
            this.plugin.settings.apps[index].name = value;
            await this.plugin.saveSettings();
          })
      );

      new Setting(div).setName("API Key").addText((text) =>
        text
          .setPlaceholder("API Key")
          .setValue(app.apiKey)
          .onChange(async (value) => {
            this.plugin.settings.apps[index].apiKey = value;
            await this.plugin.saveSettings();
          })
      );

      new Setting(div).setName("URL").addText((text) =>
        text
          .setPlaceholder("URL")
          .setValue(app.url)
          .onChange(async (value) => {
            this.plugin.settings.apps[index].url = value;
            await this.plugin.saveSettings();
          })
      );

      new Setting(div)
        .setName("Local Path")
        .setDesc("Local path relative to vault root (e.g. 'Articles')")
        .addText((text) =>
          text
            .setPlaceholder("Example: Articles/Tech")
            .setValue(app.localPath || "")
            .onChange(async (value) => {
              this.plugin.settings.apps[index].localPath = value;
              await this.plugin.saveSettings();
            })
        );

      new Setting(div)
        .setName("Sync Fields")
        .setDesc("Fields to sync (one per line)")
        .addTextArea((text) =>
          text
            .setPlaceholder("field1\nfield2")
            .setValue((app.syncFields || []).join("\n"))
            .onChange(async (value) => {
              const uniqueFields = [
                ...new Set(
                  value
                    .split("\n")
                    .map((s) => s.trim())
                    .filter((s) => s.length > 0)
                ),
              ];
              this.plugin.settings.apps[index].syncFields = uniqueFields;
              await this.plugin.saveSettings();
            })
        );

      // Status and Sync
      const statusSetting = new Setting(div).setName("Status");

      const statusText = statusSetting.controlEl.createSpan({ cls: "status-text" });
      statusText.style.marginRight = "1em";

      const updateStatus = () => {
        if (app.lastSynced) {
          const date = new Date(app.lastSynced);
          const timeStr = date.toLocaleString();
          if (app.lastSyncStatus === "success") {
            statusText.setText(timeStr);
            statusText.style.color = "green";
          } else {
            statusText.setText(`Sync Failed (${timeStr})`);
            statusText.style.color = "red";
          }
        } else {
          statusText.setText("");
        }
      };

      updateStatus();

      statusSetting.addButton((button) => {
        button.setButtonText("Pull docs").onClick(async () => {
          new Notice("Starting to pull docs...");
          button.setButtonText("Pulling...");
          button.setDisabled(true);

          try {
            await this.plugin.syncEngine.pullDocuments(app);
            this.plugin.settings.apps[index].lastSynced = Date.now();
            this.plugin.settings.apps[index].lastSyncStatus = "success";
            new Notice("Pull Docs Successful!");
          } catch (e) {
            console.error(e);
            this.plugin.settings.apps[index].lastSynced = Date.now();
            this.plugin.settings.apps[index].lastSyncStatus = "failed";
            new Notice("Pull Docs Failed!");
          }

          await this.plugin.saveSettings();
          updateStatus();
          button.setButtonText("Pull docs");
          button.setDisabled(false);
        });
      });

      new Setting(div).addButton((button) => {
        button
          .setButtonText("Delete")
          .setWarning()
          .onClick(async () => {
            new ConfirmModal(this.app, async () => {
              this.plugin.settings.apps.splice(index, 1);
              await this.plugin.saveSettings();
              this.display();
            }).open();
          });
      });
    });
  }
}

class ConfirmModal extends Modal {
  onConfirm: () => void;

  constructor(app: App, onConfirm: () => void) {
    super(app);
    this.onConfirm = onConfirm;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.createEl("h2", { text: "Delete App Configuration?" });
    contentEl.createEl("p", { text: "Are you sure you want to delete this app configuration? This action cannot be undone." });

    const div = contentEl.createDiv({ cls: "modal-button-container" });
    const confirmButton = div.createEl("button", { text: "Delete", cls: "mod-warning" });
    const cancelButton = div.createEl("button", { text: "Cancel" });

    confirmButton.addEventListener("click", () => {
      this.onConfirm();
      this.close();
    });

    cancelButton.addEventListener("click", () => {
      this.close();
    });
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }
}
