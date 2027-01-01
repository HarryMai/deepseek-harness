/** Build and launch the unpackaged Electron shell against the current workspace. */

import { spawn, execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { fileURLToPath } from 'node:url'
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths'
import { DESKTOP_HOST_PROTOCOL_VERSION } from '../src/host-protocol.ts'
import type { DesktopRelease } from '../src/release.ts'
import { developmentRuntimeDirectory, resolveDesktopBuildTarget } from './desktop-build-paths.mjs'
import { prepareDevelopmentProject } from './development-project.ts'
import { prepareDevelopmentApp } from './development-app.ts'
import { prepareDevelopmentElectron } from './development-electron.ts'
import { isFocusPatchSupported } from '../packaging/electron-focus-patch/patch.ts'
import { prepareDevelopmentState } from './development-state.ts'
import { nativeBuildEnvironment } from './native-package-builds.mjs'
import { preparePrimaryRuntime } from './prepare-primary-runtime.ts'

const APP_ROOT = resolve(import.meta.dirname, '..')
const REPOSITORY_ROOT = resolve(APP_ROOT, '..', '..')
const BUILD_ROOT = join(APP_ROOT, '.desktop-build')
const DEVELOPMENT_ROOT = join(BUILD_ROOT, 'development')

interface PackageManifest {
  readonly version?: string
}

/** Launch mode for an unpackaged Desktop process. */
export type DesktopDevelopmentLaunchMode = 'isolated' | 'compatibility'

/** Resolved Electron process settings for an unpackaged Desktop launch. */
export interface DesktopDevelopmentLaunch {
  /** Harness home passed to the Desktop main process and Host child. */
  readonly home: string
  /** Explicit Electron user-data directory, when the launch mode requires one. */
  readonly userData: string | undefined
  /** Environment inherited by Electron. */
  readonly environment: NodeJS.ProcessEnv
  /** Electron arguments, including the application root. */
  readonly arguments: readonly string[]
}

/**
 * Allocate the disposable npm project directory for an unpackaged launch.
 * @param mode - Isolated development or compatibility launch mode.
 * @returns A project directory for the selected launch.
 */
export function createDevelopmentProjectDirectory(mode: DesktopDevelopmentLaunchMode): string {
  if (mode === 'isolated') return join(DEVELOPMENT_ROOT, 'project')
  mkdirSync(DEVELOPMENT_ROOT, { recursive: true })
  return mkdtempSync(join(DEVELOPMENT_ROOT, 'compatibility-project-'))
}

function packageVersion(path: string, subject: string): string {
  const manifest = JSON.parse(readFileSync(path, 'utf8')) as PackageManifest
  if (typeof manifest.version !== 'string') throw new Error(`desktop development: ${subject} has no version`)
  return manifest.version
}

function debugPort(name: string, fallback: number, environment = process.env): number {
  const value = environment[name]
  if (value === undefined || value === '') return fallback
  const port = Number(value)
  if (!Number.isSafeInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`desktop development: ${name} must be an integer from 1 through 65535`)
  }
  return port
}

async function run(command: string, args: readonly string[], cwd: string, environment = process.env): Promise<void> {
  await new Promise<void>((resolvePromise, reject) => {
    const child = spawn(command, args, { cwd, env: environment, stdio: 'inherit' })
    child.once('error', reject)
    child.once('exit', (code, signal) => {
      if (code === 0) resolvePromise()
      else reject(new Error(`desktop development: ${args.join(' ')} exited with ${String(code ?? signal)}`))
    })
  })
}

async function runPackageScript(script: string, cwd: string): Promise<void> {
  const packageManager = process.env.npm_execpath
  if (packageManager === undefined || packageManager === '') {
    throw new Error('desktop development: invoke this launcher through pnpm run dev:desktop or start:desktop')
  }
  await run(process.execPath, [packageManager, 'run', script], cwd)
}

/**
 * Resolve the process settings used by an unpackaged Desktop launch.
 *
 * Isolated mode uses persistent development Harness and Electron data directories with
 * debug endpoints. Compatibility mode uses the resolved shared Harness home,
 * Electron's default user-data directory, and no debug endpoints.
 * Isolated mode moves legacy development state when needed and refuses to move
 * a browser profile in use.
 * @param mode - Isolated development mode or the root-command compatibility mode.
 * @param projectDir - Prepared development project passed to the main process.
 * @param environment - Environment to inherit and resolve launch overrides from.
 * @param appRoot - Desktop directory containing development state.
 * @param defaultHome - Optional Harness home override used when `DSH_HOME` is unset in isolated mode.
 * @returns The resolved home, environment, and Electron arguments.
 */
export function resolveDevelopmentLaunch(
  mode: DesktopDevelopmentLaunchMode,
  projectDir: string,
  environment: NodeJS.ProcessEnv = process.env,
  appRoot: string = APP_ROOT,
  defaultHome?: string,
): DesktopDevelopmentLaunch {
  const primaryRuntime = environment.DSH_DESKTOP_PRIMARY_RUNTIME_DIR ?? developmentRuntimeDirectory(environment)
  if (mode === 'compatibility') {
    const home = resolveDshHome(undefined, environment)
    return {
      home,
      userData: undefined,
      environment: {
        ...environment,
        DSH_HOME: home,
        DSH_DESKTOP_DSH_DIR: environment.DSH_DESKTOP_DSH_DIR ?? projectDir,
        DSH_DESKTOP_DEV_PROJECT_DIR: projectDir,
        DSH_DESKTOP_NODE_BINARY: process.execPath,
        DSH_DESKTOP_PRIMARY_RUNTIME_DIR: primaryRuntime,
        DSH_DESKTOP_OPEN_DEVTOOLS: '0',
      },
      arguments: [APP_ROOT],
    }
  }
  const mainPort = debugPort('DSH_DESKTOP_MAIN_INSPECT_PORT', 9229, environment)
  const rendererPort = debugPort('DSH_DESKTOP_RENDERER_DEBUG_PORT', 9222, environment)
  const hostPort = debugPort('DSH_DESKTOP_HOST_INSPECT_PORT', 9230, environment)
  const { home, userData } = prepareDevelopmentState(appRoot, environment, defaultHome)
  const launchArguments = [
    `--inspect=127.0.0.1:${String(mainPort)}`,
    `--remote-debugging-port=${String(rendererPort)}`,
    `--user-data-dir=${userData}`,
    APP_ROOT,
  ]
  return {
    home,
    userData,
    environment: {
      ...environment,
      DSH_HOME: home,
      DSH_DESKTOP_DEV_PROJECT_DIR: projectDir,
      DSH_DESKTOP_HOST_INSPECT_PORT: String(hostPort),
      DSH_DESKTOP_NODE_BINARY: process.execPath,
      DSH_DESKTOP_PRIMARY_RUNTIME_DIR: primaryRuntime,
      DSH_DESKTOP_OPEN_DEVTOOLS: environment.DSH_DESKTOP_OPEN_DEVTOOLS ?? '1',
      ELECTRON_ENABLE_LOGGING: environment.ELECTRON_ENABLE_LOGGING ?? '1',
    },
    arguments: launchArguments,
  }
}

async function launchElectron(electron: string, arch: string, projectDir: string, mode: DesktopDevelopmentLaunchMode): Promise<void> {
  const launch = resolveDevelopmentLaunch(mode, projectDir)
  console.log(`desktop development: DSH_HOME=${launch.home}`)
  if (launch.userData !== undefined) console.log(`desktop development: userData=${launch.userData}`)
  if (mode === 'isolated') {
    console.log(`desktop development: inspectors main=${launch.arguments[0]?.split(':').at(-1)}, renderer=${launch.arguments[1]?.split('=').at(-1)}, host=${launch.environment.DSH_DESKTOP_HOST_INSPECT_PORT}`)
  }
  if (mode === 'isolated' && process.platform === 'darwin') {
    if (launch.userData === undefined) throw new Error('desktop development: isolated launch has no user-data directory')
    const mainPort = debugPort('DSH_DESKTOP_MAIN_INSPECT_PORT', 9229)
    const rendererPort = debugPort('DSH_DESKTOP_RENDERER_DEBUG_PORT', 9222)
    const hostPort = debugPort('DSH_DESKTOP_HOST_INSPECT_PORT', 9230)
    const executable = prepareDevelopmentApp({
      electron,
      arch,
      appRoot: APP_ROOT,
      directory: DEVELOPMENT_ROOT,
      home: launch.home,
      userData: launch.userData,
      mainPort,
      rendererPort,
      hostPort,
      openDevtools: launch.environment.DSH_DESKTOP_OPEN_DEVTOOLS ?? '1',
    })
    await run(executable, [], APP_ROOT, launch.environment)
    return
  }
  const runtime = mode === 'isolated' && isFocusPatchSupported(process.platform, arch)
    ? prepareDevelopmentElectron({ electron, directory: DEVELOPMENT_ROOT, platform: process.platform, arch })
    : electron
  if (mode === 'isolated' && runtime === electron) {
    console.warn(`desktop development: no focus patch for ${process.platform}/${arch}; the development runtime keeps stock focus routing`)
  }
  await run(runtime, launch.arguments, APP_ROOT, launch.environment)
}

/**
 * Parse CLI flags, build required artifacts unless skipped, and launch unpackaged Desktop.
 * @returns Resolves after the launched Electron process exits.
 */
export async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      'skip-build': { type: 'boolean', default: false },
      compatibility: { type: 'boolean', default: false },
    },
  })
  if (!values['skip-build']) {
    await runPackageScript('build:artifacts', REPOSITORY_ROOT)
    await runPackageScript('build', APP_ROOT)
    // Without a C++ toolchain, development uses the consumers' unavailable-addon fallbacks.
    if (process.platform === 'darwin' || process.platform === 'win32') await runPackageScript('build:native', APP_ROOT).catch((error: unknown) => {
      console.warn(`desktop development: shared-texture addons not built: ${error instanceof Error ? error.message : String(error)}`)
    })
    // On Windows the capture helper is Desktop's own child, loaded from its package directory; it builds in packaging's
    // environment, the MSVC developer environment for this architecture. Without the helper, previews report it missing.
    if (process.platform === 'win32') {
      try {
        await run(process.execPath, [join(REPOSITORY_ROOT, 'packages/computer-use/app-cast/native/build.mjs'), '--arch', process.arch],
          REPOSITORY_ROOT, nativeBuildEnvironment(process.arch))
      } catch (error) {
        console.warn(`desktop development: application capture helper not built: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
  }
  for (const path of [
    join(APP_ROOT, 'lib', 'main.js'),
    join(REPOSITORY_ROOT, 'apps', 'desktop-host', 'lib', 'index.js'),
  ]) {
    if (!existsSync(path)) throw new Error(`desktop development: missing built artifact ${path}`)
  }
  const version = packageVersion(join(APP_ROOT, 'package.json'), 'desktop package')
  const pnpmVersion = packageVersion(join(APP_ROOT, 'node_modules', 'pnpm', 'package.json'), 'pnpm package')
  const electron: unknown = createRequire(import.meta.url)('electron')
  if (typeof electron !== 'string') throw new Error('desktop development: electron executable is unavailable')
  // Under Rosetta, x64 Node can launch an arm64 Electron.
  const [nodeVersion, arch, extra] = execFileSync(electron, ['-p', 'process.versions.node + " " + process.arch'],
    { encoding: 'utf8', env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } }).trim().split(' ')
  if (!nodeVersion || !arch || extra !== undefined) {
    throw new Error(`desktop development: cannot determine the Node version and architecture of ${electron}`)
  }
  const release: DesktopRelease = {
    schemaVersion: 1,
    version,
    hostProtocolVersion: DESKTOP_HOST_PROTOCOL_VERSION,
    nodeVersion,
    pnpmVersion,
  }
  const mode = values.compatibility ? 'compatibility' : 'isolated'
  const projectDir = createDevelopmentProjectDirectory(mode)
  try {
    prepareDevelopmentProject({
      projectDir,
      cliDir: join(REPOSITORY_ROOT, 'apps', 'cli'),
      hostDir: join(REPOSITORY_ROOT, 'apps', 'desktop-host'),
      dependencyDir: join(REPOSITORY_ROOT, 'node_modules', '.pnpm', 'node_modules'),
      release,
      target: resolveDesktopBuildTarget(),
    })
    await preparePrimaryRuntime()
    await launchElectron(electron, arch, projectDir, mode)
  } finally {
    if (mode === 'compatibility') rmSync(projectDir, { recursive: true, force: true })
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
