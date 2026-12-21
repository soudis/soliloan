import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

export const description = 'Start Next.js in development.';

export const help = `Start Next.js in development.

Usage:
  pnpm app dev [--env <path>] [next args...]

Options:
  --env <path>   Env file used instead of .envs/dev.env
  --help         Show this help

Other arguments are passed to next dev, for example --port 3001.
NODE_ENV from the env file is ignored so next dev stays in development.
`;

export type DevOptions = {
  nextArgs: string[];
};

export function parse(argv: string[]): DevOptions {
  return { nextArgs: argv };
}

/** Drop NODE_ENV unless it is already development, so a prod env file cannot flip next dev. */
export function envForNextDev(env: NodeJS.ProcessEnv): { env: NodeJS.ProcessEnv; ignoredNodeEnv: string | null } {
  if (env.NODE_ENV && env.NODE_ENV !== 'development') {
    const next: Record<string, string | undefined> = { ...env };
    delete next.NODE_ENV;
    return { env: next as NodeJS.ProcessEnv, ignoredNodeEnv: env.NODE_ENV };
  }
  return { env, ignoredNodeEnv: null };
}

function nextBinPath(): string {
  const require = createRequire(import.meta.url);
  return resolve(dirname(require.resolve('next/package.json')), 'dist/bin/next');
}

function startNextDev(nextArgs: string[], env: NodeJS.ProcessEnv): Promise<number> {
  return new Promise((resolveExit, reject) => {
    const child = spawn(process.execPath, [nextBinPath(), 'dev', '--turbopack', ...nextArgs], {
      stdio: 'inherit',
      env,
    });
    const stop = (signal: NodeJS.Signals) => {
      child.kill(signal);
    };
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
    child.on('error', (error) => {
      process.off('SIGINT', stop);
      process.off('SIGTERM', stop);
      reject(error);
    });
    child.on('exit', (code, signal) => {
      process.off('SIGINT', stop);
      process.off('SIGTERM', stop);
      if (signal) {
        resolveExit(1);
        return;
      }
      resolveExit(code ?? 1);
    });
  });
}

export async function run(options: DevOptions): Promise<number> {
  const prepared = envForNextDev(process.env);
  if (prepared.ignoredNodeEnv) {
    console.info(`Ignoring NODE_ENV=${prepared.ignoredNodeEnv}; next dev stays in development.`);
  }
  return startNextDev(options.nextArgs, prepared.env);
}
