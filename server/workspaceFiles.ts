import fs from 'fs';
import path from 'path';

export interface WorkspaceRepoFile {
  repoPath: string;
  contentBase64: string;
  sizeBytes: number;
}

const EXCLUDED_DIRS = new Set([
  '.git',
  '.aistudio',
  'node_modules',
  'dist',
  'dev-dist',
  'uploads',
  '.firebase',
]);

const MAX_SINGLE_FILE_BYTES = 4 * 1024 * 1024; // 4 MB safety cap per blob

export function isSafeRepoRelativePath(relPath: string): boolean {
  const normalized = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || normalized.includes('..')) return false;

  const segments = normalized.split('/');
  for (const seg of segments) {
    if (!seg || EXCLUDED_DIRS.has(seg)) {
      return false;
    }
  }

  const baseName = segments[segments.length - 1];
  // Never push local secret env files, logs, or OS junk; allow .env.example
  if (
    baseName === '.env' ||
    (baseName.startsWith('.env.') && baseName !== '.env.example') ||
    baseName.endsWith('.log') ||
    baseName.endsWith('.tsbuildinfo') ||
    baseName === '.DS_Store' ||
    baseName === 'Thumbs.db'
  ) {
    return false;
  }

  return true;
}

export function collectWorkspaceFiles(rootDir: string): WorkspaceRepoFile[] {
  const results: WorkspaceRepoFile[] = [];

  const walk = (currentDir: string, relPrefix: string) => {
    const entries = fs.readdirSync(currentDir, {withFileTypes: true});
    for (const entry of entries) {
      const nextRel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (!isSafeRepoRelativePath(nextRel)) {
        continue;
      }
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath, nextRel);
      } else if (entry.isFile()) {
        const stat = fs.statSync(fullPath);
        if (stat.size > MAX_SINGLE_FILE_BYTES) {
          continue;
        }
        const buf = fs.readFileSync(fullPath);
        results.push({
          repoPath: nextRel,
          contentBase64: buf.toString('base64'),
          sizeBytes: stat.size,
        });
      }
    }
  };

  walk(rootDir, '');
  results.sort((a, b) => a.repoPath.localeCompare(b.repoPath));
  return results;
}
