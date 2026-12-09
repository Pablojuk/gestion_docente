import { execFile, execFileSync } from 'node:child_process'

const container = 'supabase_db_gd-remediation-test'
if (process.env.GITHUB_ACTIONS !== 'true' || process.env.GD_TEST_CONTAINER !== container) {
  throw new Error('Las pruebas PostgreSQL requieren el contenedor desechable de GitHub Actions.')
}
const args = ['exec', '-i', container, 'psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres']
const options = { encoding: 'utf8', timeout: 45000, maxBuffer: 1024 * 1024 }

export function sql(input) {
  return execFileSync('docker', args, { ...options, input }).trim()
}

export function sqlAsync(input) {
  return new Promise(resolve => {
    const process = execFile('docker', args, options, (error, stdout, stderr) =>
      resolve({ code: error?.code ?? 0, stdout: stdout.trim(), stderr: stderr.trim() }))
    process.stdin.on('error', () => {})
    process.stdin.end(input)
  })
}
