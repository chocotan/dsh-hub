import { homedir } from 'node:os';
import { join } from 'node:path';

export interface ProfileContextLike {
  readonly name?: string;
  readonly dir?: string;
  readonly home?: string;
}

export interface DesktopProfilesLike {
  readonly current?: {
    readonly name?: string;
    readonly dir?: string;
  };
}

export interface ResolvedProfile {
  name: string;
  dir: string;
  dshHome: string;
}

export function isValidProfileName(profile: string): boolean {
  return (
    profile.length > 0 &&
    profile !== '.' &&
    profile !== '..' &&
    profile !== 'node_modules' &&
    !profile.includes('/') &&
    !profile.includes('\\') &&
    !profile.includes('\0')
  );
}

export function resolveDshHome(profileContext?: ProfileContextLike): string {
  const ctxHome = typeof profileContext?.home === 'string' ? profileContext.home.trim() : '';
  if (ctxHome) return ctxHome;
  const envHome = (process.env.DSH_HOME ?? '').trim();
  if (envHome) return envHome;
  return join(homedir(), '.dsh');
}

function argvProfile(argv: readonly string[] = process.argv): string | undefined {
  const idx = argv.indexOf('--profile');
  if (idx !== -1 && idx + 1 < argv.length) {
    const val = argv[idx + 1]?.trim();
    if (val && !val.startsWith('-') && isValidProfileName(val)) return val;
  }
  return undefined;
}

/**
 * Resolves the active DSH profile directory & DSH_HOME deterministically:
 * 1. Host `profileContext` service (launcher-owned name + dir + home)
 * 2. Host `desktopProfiles.current`
 * 3. CLI `--profile <name>` argument
 * 4. Explicit Cordis `config.profile`
 * 5. Fallback `'web'`
 */
export function resolveActiveProfile(params: {
  profileContext?: ProfileContextLike;
  desktopProfiles?: DesktopProfilesLike;
  configProfile?: string;
  argv?: readonly string[];
}): ResolvedProfile {
  const dshHome = resolveDshHome(params.profileContext);

  const pcName = typeof params.profileContext?.name === 'string' ? params.profileContext.name.trim() : '';
  const pcDir = typeof params.profileContext?.dir === 'string' ? params.profileContext.dir.trim() : '';
  if (pcName && pcDir && isValidProfileName(pcName)) {
    return { name: pcName, dir: pcDir, dshHome };
  }

  const dpName = typeof params.desktopProfiles?.current?.name === 'string' ? params.desktopProfiles.current.name.trim() : '';
  const dpDir = typeof params.desktopProfiles?.current?.dir === 'string' ? params.desktopProfiles.current.dir.trim() : '';
  if (dpName && dpDir && isValidProfileName(dpName)) {
    return { name: dpName, dir: dpDir, dshHome };
  }

  const fromArgv = argvProfile(params.argv);
  if (fromArgv) {
    return { name: fromArgv, dir: join(dshHome, 'profiles', fromArgv), dshHome };
  }

  const cfg = typeof params.configProfile === 'string' ? params.configProfile.trim() : '';
  if (cfg && isValidProfileName(cfg)) {
    return { name: cfg, dir: join(dshHome, 'profiles', cfg), dshHome };
  }

  return { name: 'web', dir: join(dshHome, 'profiles', 'web'), dshHome };
}
