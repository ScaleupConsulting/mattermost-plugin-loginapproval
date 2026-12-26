import type {ComponentType} from 'react';

/** The part of the Mattermost webapp plugin registry this plugin uses. */
export interface PluginRegistry {

    /**
     * Renders component in place of the default input for a settings_schema setting of type custom.
     * showTitle renders the setting's display_name and help_text around it.
     */
    registerAdminConsoleCustomSetting(key: string, component: ComponentType<any>, options?: {showTitle?: boolean}): void;
}
