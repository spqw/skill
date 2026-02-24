import { execSync } from 'child_process';
import * as crypto from 'crypto';
import * as https from 'https';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

export function run(cmd: string, opts?: { cwd?: string; silent?: boolean }): string {
  const stdio = opts?.silent ? 'pipe' : 'inherit';
  try {
    const result = execSync(cmd, {
      encoding: 'utf-8',
      cwd: opts?.cwd,
      stdio: stdio === 'inherit' ? ['ignore', 'inherit', 'inherit'] : ['ignore', 'pipe', 'pipe'],
    });
    return (result || '').trim();
  } catch (err: any) {
    if (opts?.silent) return '';
    throw err;
  }
}

export function runCapture(cmd: string, opts?: { cwd?: string }): string {
  return execSync(cmd, { encoding: 'utf-8', cwd: opts?.cwd, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

export function sha256File(filePath: string): string {
  const data = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(data).digest('hex');
}

export function downloadFile(url: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    const request = (reqUrl: string) => {
      https.get(reqUrl, { headers: { 'User-Agent': 'skill-cli' } }, (res) => {
        if (res.statusCode === 301 || res.statusCode === 302) {
          const location = res.headers.location;
          if (location) {
            request(location);
            return;
          }
        }
        if (res.statusCode !== 200) {
          reject(new Error(`Download failed: HTTP ${res.statusCode} for ${reqUrl}`));
          return;
        }
        res.pipe(file);
        file.on('finish', () => { file.close(); resolve(); });
      }).on('error', reject);
    };
    request(url);
  });
}

export function tmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'skill-'));
}

export function sedInPlace(file: string, search: string, replace: string): void {
  let content = fs.readFileSync(file, 'utf-8');
  content = content.replace(new RegExp(escapeRegex(search)), replace);
  fs.writeFileSync(file, content);
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Regex-based sed: search is already a regex pattern string */
export function sedRegex(file: string, pattern: RegExp, replacement: string): void {
  let content = fs.readFileSync(file, 'utf-8');
  content = content.replace(pattern, replacement);
  fs.writeFileSync(file, content);
}
