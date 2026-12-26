import {useEffect, useState} from 'react';

import {fetchUsers} from '../client';
import type {ListedUser, UserList} from '../client';
import {parseExempt, setExempt} from '../exempt';

/** The props the System Console passes to a custom plugin setting, as far as this one uses them. */
type Props = {
    id: string;
    value?: string;
    disabled: boolean;
    setByEnv: boolean;
    config: {ServiceSettings?: {SiteURL?: string}};
    onChange: (id: string, value: string) => void;
};

/** A row in one of the groups: an active user, or a listed username with no active user. */
type Row = {username: string; user?: ListedUser};

const cellStyle = {padding: '4px 12px 4px 0', verticalAlign: 'middle'};

/**
 * Edits ExemptUsernames as checkboxes next to the active users, grouped by MFA status, so the admin
 * sees who would be locked out and can exempt them. The value stays the comma-separated list.
 * @param props - the System Console custom setting props
 * @returns the grouped user tables
 */
export default function ExemptUsersSetting({id, value = '', disabled, setByEnv, config, onChange}: Props) {
    const [list, setList] = useState<UserList | null>(null);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState('');
    const siteURL = config.ServiceSettings?.SiteURL ?? '';

    useEffect(() => {
        fetchUsers(siteURL).then(setList, (e: Error) => setError(e.message));
    }, [siteURL]);

    if (error) {
        return <div className='alert alert-danger'>{`Could not load users: ${error}`}</div>;
    }
    if (!list) {
        return <div>{'Loading users...'}</div>;
    }

    const listed = parseExempt(value);
    const exempt = new Set(listed.map((name) => name.toLowerCase()));
    const active = new Set(list.users.map((u) => u.username.toLowerCase()));
    const needle = filter.trim().toLowerCase();

    /** Keeps the rows whose username, name or email contains the filter text. */
    const matches = (row: Row) => !needle || [row.username, row.user?.first_name, row.user?.last_name, row.user?.email].
        some((text) => text?.toLowerCase().includes(needle));

    const groups: Array<{title: string; rows: Row[]; isActiveGroup: boolean}> = [
        {title: 'Without MFA', rows: list.users.filter((u) => !u.mfa_active).map((u) => ({username: u.username, user: u})), isActiveGroup: true},
        {title: 'With MFA', rows: list.users.filter((u) => u.mfa_active).map((u) => ({username: u.username, user: u})), isActiveGroup: true},
        {title: 'Exempt but not an active user', rows: listed.filter((name) => !active.has(name.toLowerCase())).map((name) => ({username: name})), isActiveGroup: false},
    ];

    return (
        <div>
            {!list.is_mfa_enabled && (
                <div className='alert alert-warning'>{'Server MFA is turned off, so the plugin treats every user as without MFA.'}</div>
            )}
            <input
                type='search'
                className='form-control'
                placeholder='Filter by username, name or email'
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                style={{maxWidth: 360, marginBottom: 12}}
            />
            {groups.filter((group) => group.rows.length > 0 || group.isActiveGroup).map((group) => (
                <div
                    key={group.title}
                    style={{marginBottom: 16}}
                >
                    <h5>{`${group.title} (${group.rows.length})`}</h5>
                    <table>
                        <tbody>
                            {group.rows.filter(matches).map((row) => (
                                <tr key={row.username}>
                                    <td style={cellStyle}>
                                        <label style={{fontWeight: 'normal', margin: 0}}>
                                            <input
                                                type='checkbox'
                                                checked={exempt.has(row.username.toLowerCase())}
                                                disabled={disabled || setByEnv}
                                                onChange={(e) => onChange(id, setExempt(value, row.username, e.target.checked))}
                                            />
                                            {' Exempt'}
                                        </label>
                                    </td>
                                    <td style={cellStyle}>{`@${row.username}`}</td>
                                    {group.isActiveGroup && <td style={cellStyle}>{[row.user?.first_name, row.user?.last_name].filter(Boolean).join(' ')}</td>}
                                    {group.isActiveGroup && <td style={cellStyle}>{row.user?.email}</td>}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ))}
        </div>
    );
}
