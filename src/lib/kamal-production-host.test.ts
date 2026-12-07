// Source guard over the Kamal configs (config/deploy*.yml).
//
// Contract: a Kamal config never names a server literally. It reads the
// production host from PRODUCTION_HOST once, into an ERB local, and every
// place that names a server uses that local. `proxy.host` is a public
// hostname, not a server, and is outside the contract.
//
// Without it, deploying to another machine (a rehearsal against a new
// server) means editing the file, and a literal left behind sends part of
// the deploy to the old one.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const CONFIG_DIR = join(import.meta.dirname, '../../config');
const HOST_READ =
  /^<% production_host = ENV\.fetch\("PRODUCTION_HOST", "([^"]+)"\) %>$/;
const HOST_USE = '<%= production_host %>';

const configs = readdirSync(CONFIG_DIR)
  .filter((name) => /^deploy.*\.yml$/.test(name))
  .map((name) => ({
    name,
    lines: readFileSync(join(CONFIG_DIR, name), 'utf8').split('\n'),
  }));

// Every value that names a server: the entries of the top-level `servers:`
// block, and `host:` / `hosts:` values (inline or as a list) in any other
// top-level block except `proxy:`.
function serverValues(lines: string[]): string[] {
  const values: string[] = [];
  let section = '';
  let hostList = false;

  for (const raw of lines) {
    const line = raw.replace(/\s+#.*$/, '');
    if (!line.trim() || line.trim().startsWith('#') || line.startsWith('<%')) {
      continue;
    }

    const top = line.match(/^([A-Za-z_]+):/);
    if (top) {
      section = top[1];
      hostList = false;
      continue;
    }
    if (section === 'proxy') continue;

    const item = line.match(/^\s+-\s+(.+)$/);
    const key = line.match(/^\s+(?:-\s+)?([A-Za-z_]+):\s*(.*)$/);

    if (key) {
      const [, name, value] = key;
      const namesServer = name === 'host' || name === 'hosts';
      hostList = namesServer && value === '';
      if (namesServer && value !== '') {
        values.push(...value.replace(/^\[|\]$/g, '').split(',').map((v) => v.trim()));
      }
      continue;
    }
    if (item && (section === 'servers' || hostList)) {
      values.push(item[1].trim());
    }
  }
  return values;
}

describe('Kamal configs take the production host from PRODUCTION_HOST', () => {
  it('finds at least one Kamal config to guard', () => {
    expect(configs.length).toBeGreaterThan(0);
  });

  describe.each(configs)('config/$name', ({ lines }) => {
    it('reads PRODUCTION_HOST exactly once, with a default', () => {
      expect(lines.filter((line) => HOST_READ.test(line))).toHaveLength(1);
    });

    it('names every server through the ERB local, never literally', () => {
      const values = serverValues(lines);
      expect(values.length).toBeGreaterThan(0);
      expect(values.filter((value) => value !== HOST_USE)).toEqual([]);
    });

    it('states the default host once, in the PRODUCTION_HOST read', () => {
      const [, fallback] = lines.find((line) => HOST_READ.test(line))!.match(HOST_READ)!;
      expect(lines.filter((line) => line.includes(fallback))).toHaveLength(1);
    });
  });
});
