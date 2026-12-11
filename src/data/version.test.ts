// The pinning advice and support window on /stability name the framework's
// current minor, derived from the version the site is built against
// (vendor/mcp-rune), so a submodule bump moves them with no copy edit.
import { describe, expect, it } from 'vitest';
import { minorOf } from './version';

describe('minorOf', () => {
  it('pins the minor of the version the site is built against, whatever its patch or pre-release', () => {
    expect(minorOf('0.108.0')).toBe('0.108');
    expect(minorOf('0.108.3')).toBe('0.108');
    expect(minorOf('1.2.0-rc.1')).toBe('1.2');
  });
});
