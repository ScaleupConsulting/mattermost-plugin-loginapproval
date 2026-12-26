import {parseExempt, setExempt} from './exempt';

test('parseExempt trims and drops blanks like the server', () => {
    expect(parseExempt(' Alice, ,bob,,')).toEqual(['Alice', 'bob']);
    expect(parseExempt('')).toEqual([]);
});

test('setExempt adds a user once and keeps the other entries', () => {
    expect(setExempt('', 'alice', true)).toBe('alice');
    expect(setExempt('Alice, gone', 'alice', true)).toBe('gone,alice');
    expect(setExempt('gone, bob', 'carol', true)).toBe('gone,bob,carol');
});

test('setExempt removes a user case-insensitively', () => {
    expect(setExempt('ALICE, gone,alice', 'alice', false)).toBe('gone');
    expect(setExempt('gone', 'alice', false)).toBe('gone');
});
