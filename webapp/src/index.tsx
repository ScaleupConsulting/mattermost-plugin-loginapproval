import manifest from 'manifest';

import type {PluginRegistry} from 'types/mattermost-webapp';

import ExemptUsersSetting from './components/exempt_users_setting';

export default class Plugin {
    /**
     * Replaces the exempt usernames text box with the active users grouped by MFA status,
     * so an admin can exempt someone without typing their username.
     * @param registry - the webapp plugin registry
     */
    public initialize(registry: PluginRegistry) {
        registry.registerAdminConsoleCustomSetting('ExemptUsernames', ExemptUsersSetting, {showTitle: true});
    }
}

declare global {
    interface Window {
        registerPlugin(pluginId: string, plugin: Plugin): void;
    }
}

window.registerPlugin(manifest.id, new Plugin());
