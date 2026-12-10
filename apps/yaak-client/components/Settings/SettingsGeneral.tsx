import { zh } from "../../locales/zh-cn";
import { patchModel, settingsAtom } from "@yaakapp-internal/models";
import { Heading, VStack } from "@yaakapp-internal/ui";
import { useAtomValue } from "jotai";
import { useCheckForUpdates } from "../../hooks/useCheckForUpdates";
import { appInfo } from "../../lib/appInfo";
import { revealInFinderText } from "../../lib/reveal";
import { CargoFeature } from "../CargoFeature";
import { CommercialUseBanner } from "../CommercialUseBanner";
import { DismissibleBanner } from "../core/DismissibleBanner";
import { IconButton } from "../core/IconButton";
import { platform } from "@yaakapp-internal/platform";
import {
  ModelSettingRowBoolean,
  ModelSettingSelectControl,
  SettingValue,
  SettingRow,
  SettingRowBoolean,
  SettingRowSelect,
  SettingsList,
  SettingsSection,
} from "../core/SettingRow";

const WORKSPACE_SETTINGS_MOVED_AT = "2026-06-30";

export function SettingsGeneral() {
  const settings = useAtomValue(settingsAtom);
  const checkForUpdates = useCheckForUpdates();

  if (settings == null) {
    return null;
  }

  const showWorkspaceSettingsMovedBanner =
    settings.createdAt.slice(0, 10) < WORKSPACE_SETTINGS_MOVED_AT;

  return (
    <VStack space={1.5} className="mb-4">
      <div>
        <Heading>{zh("General")}</Heading>
        <p className="text-text-subtle">
          {zh("Configure general settings for update behavior and more.")}
        </p>
      </div>
      <div className="mt-3 mb-5">
        <CommercialUseBanner source="settings-general" title={zh("Using Yaak for work?")} />
      </div>
      <SettingsList className="space-y-8">
        <CargoFeature feature="updater">
          <SettingsSection title={zh("Updates")}>
            <SettingRow
              title={zh("Update Channel")}
              description={zh("Choose whether Yaak should use stable releases or beta releases.")}
            >
              <div className="grid grid-cols-[12rem_auto] gap-1">
                <ModelSettingSelectControl
                  model={settings}
                  modelKey="updateChannel"
                  label={zh("Update Channel")}
                  selectClassName="w-full!"
                  options={[
                    { label: zh("Stable"), value: "stable" },
                    { label: zh("Beta"), value: "beta" },
                  ]}
                />
                <IconButton
                  variant="border"
                  size="sm"
                  title={zh("Check for updates")}
                  icon="refresh"
                  spin={checkForUpdates.isPending}
                  onClick={() => checkForUpdates.mutateAsync()}
                />
              </div>
            </SettingRow>

            <SettingRowSelect
              title={zh("Update Behavior")}
              description={zh("Choose whether updates are installed automatically or manually.")}
              name="autoupdate"
              value={settings.autoupdate ? "auto" : "manual"}
              onChange={(v) => patchModel(settings, { autoupdate: v === "auto" })}
              options={[
                { label: zh("Automatic"), value: "auto" },
                { label: zh("Manual"), value: "manual" },
              ]}
            />

            <ModelSettingRowBoolean
              model={settings}
              modelKey="autoDownloadUpdates"
              title={zh("Automatically download updates")}
              description={zh(
                "Download Yaak updates in the background so they are ready to install.",
              )}
              disabled={!settings.autoupdate}
            />

            <ModelSettingRowBoolean
              model={settings}
              modelKey="checkNotifications"
              title={zh("Check for notifications")}
              description={zh(
                "Periodically ping Yaak servers to check for relevant notifications.",
              )}
            />

            <SettingRowBoolean
              title={zh("Send anonymous usage statistics")}
              description={zh("Yaak is local-first and does not collect analytics or usage data.")}
              disabled
              checked={false}
              onChange={() => {}}
            />
          </SettingsSection>
        </CargoFeature>

        <CargoFeature feature="license">
          <SettingsSection title={zh("Feedback")}>
            <SettingRowBoolean
              title={zh("Prompt for feedback")}
              description={zh("Show rare one-time prompts asking how new features are working.")}
              checked={settings.promptFeedback}
              onChange={(promptFeedback) => patchModel(settings, { promptFeedback })}
            />
          </SettingsSection>
        </CargoFeature>

        {showWorkspaceSettingsMovedBanner && (
          <DismissibleBanner
            id="workspace-settings-moved-2026-06-30"
            color="info"
            className="w-full p-4 max-w-xl mr-auto"
          >
            <p>
              工作区专属选项已移至<b>「{zh("Workspace Settings")}」</b>，可从工作区切换菜单打开。
            </p>
          </DismissibleBanner>
        )}

        <SettingsSection title={zh("App Info")}>
          <SettingRow title={zh("Version")} description={zh("Current Yaak version.")}>
            <SettingValue value={appInfo.version} />
          </SettingRow>
          <SettingRow
            title={zh("Data Directory")}
            description={zh("Where Yaak stores application data.")}
            controlClassName="min-w-0 max-w-[min(42rem,55vw)] gap-2"
          >
            <SettingValue
              value={appInfo.appDataDir}
              actions={[
                {
                  title: revealInFinderText,
                  icon: "folder_open",
                  onClick: () => platform.revealItemInDir(appInfo.appDataDir),
                },
              ]}
            />
          </SettingRow>
          <SettingRow
            title={zh("Logs Directory")}
            description={zh("Where Yaak writes application logs.")}
            controlClassName="min-w-0 max-w-[min(42rem,55vw)] gap-2"
          >
            <SettingValue
              value={appInfo.appLogDir}
              actions={[
                {
                  title: revealInFinderText,
                  icon: "folder_open",
                  onClick: () => platform.revealItemInDir(appInfo.appLogDir),
                },
              ]}
            />
          </SettingRow>
        </SettingsSection>
      </SettingsList>
    </VStack>
  );
}
