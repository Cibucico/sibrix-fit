// Runs supabase/tests/rls_test.sql against a throwaway Postgres in Docker:
// auth shim -> every migration in order -> seed.sql -> tests.
// Needs Docker running. Does not touch your Supabase project.
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const name = `sibrix-rls-${process.pid}`;
const image = 'postgres:17-alpine';

const files = [
  join(root, 'supabase', 'tests', 'auth_shim.sql'),
  ...readdirSync(join(root, 'supabase', 'migrations'))
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => join(root, 'supabase', 'migrations', f)),
  join(root, 'supabase', 'seed.sql'),
  join(root, 'supabase', 'tests', 'rls_test.sql'),
];

function psql(sql, label) {
  const r = spawnSync(
    'docker',
    ['exec', '-i', name, 'psql', '-v', 'ON_ERROR_STOP=1', '-q', '-U', 'postgres', '-d', 'postgres'],
    { input: sql, encoding: 'utf8' },
  );
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.status !== 0) {
    process.stderr.write(r.stderr);
    throw new Error(`failed in ${label}`);
  }
}

execFileSync('docker', ['run', '-d', '--rm', '--name', name, '-e', 'POSTGRES_PASSWORD=test', image], {
  stdio: 'ignore',
});
try {
  // Wait for Postgres to accept connections.
  for (let i = 0; ; i++) {
    const r = spawnSync('docker', ['exec', name, 'psql', '-U', 'postgres', '-c', 'select 1'], { encoding: 'utf8' });
    if (r.status === 0) break;
    if (i > 60) throw new Error('Postgres did not start');
    await new Promise((res) => setTimeout(res, 500));
  }
  for (const file of files) psql(readFileSync(file, 'utf8'), file.replace(root, '.'));
} finally {
  spawnSync('docker', ['rm', '-f', name], { stdio: 'ignore' });
}
