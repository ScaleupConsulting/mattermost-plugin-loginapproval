/**
 * Splits the ExemptUsernames setting into trimmed usernames, as the server's parseExemptUsernames does.
 * The admin's spelling is kept; compare with toLowerCase like the server.
 * @param value - the comma-separated setting value
 * @returns the listed usernames, without blanks
 */
export function parseExempt(value: string): string[] {
    return value.split(',').map((name) => name.trim()).filter(Boolean);
}

/**
 * Adds or removes one username in the setting value, so a checkbox toggle keeps every other entry.
 * @param value - the comma-separated setting value
 * @param username - the user to change
 * @param isExempt - whether the user should be listed
 * @returns the new setting value
 */
export function setExempt(value: string, username: string, isExempt: boolean): string {
    const lower = username.toLowerCase();
    const names = parseExempt(value).filter((name) => name.toLowerCase() !== lower);
    if (isExempt) {
        names.push(username);
    }
    return names.join(',');
}
