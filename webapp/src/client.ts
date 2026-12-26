import manifest from 'manifest';

/** One active non-bot user; mfa_active is the gate's rule (TOTP on and server MFA enabled). */
export type ListedUser = {
    username: string;
    first_name: string;
    last_name: string;
    email: string;
    mfa_active: boolean;
};

/** The body of GET /api/v1/users. */
export type UserList = {
    is_mfa_enabled: boolean;
    users: ListedUser[];
};

/**
 * Fetches the active users for the exempt users setting. It exists because the plugin API
 * is the only place the webapp can read every user's MFA status.
 * @param siteURL - ServiceSettings.SiteURL; only its path is used, so the request stays same-origin
 * @returns the users and whether server MFA is enabled
 */
export async function fetchUsers(siteURL: string): Promise<UserList> {
    const basePath = siteURL ? new URL(siteURL).pathname.replace(/\/$/, '') : '';

    // The server accepts the session cookie on plugin requests only with X-Requested-With.
    const response = await fetch(`${basePath}/plugins/${manifest.id}/api/v1/users`, {
        credentials: 'include',
        headers: {'X-Requested-With': 'XMLHttpRequest'},
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
        throw new Error(body?.error ?? `Request failed with status ${response.status}`);
    }
    return body as UserList;
}
