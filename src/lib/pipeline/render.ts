import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {
  readProject,
  writeProject,
  projectDir,
  jobRegistry,
} from '@/lib/store';
import type { Project } from '@/types';

function event(project: Project, step: string, status: 'running' | 'done' | 'error' | 'info', message: string) {
  project.events.push({ id: crypto.randomUUID(), ts: Date.now(), agent: 'Renderer', step, status, message });
  writeProject(project);
}

export function assetBaseUrl(): string {
  if (process.env.REM_SHORT_BASE_URL) return process.env.REM_SHORT_BASE_URL.replace(/\/+$/, '');
  const port = process.env.PORT || '3000';
  return `http://127.0.0.1:${port}/api/media`;
}

type ChromiumOptions = { gl: 'swiftshader' | 'swangle' | 'angle' | 'angle-egl' | null; flags?: Record<string, string | boolean> };

/**
 * @sparticuz/chromium ships a serverless Chrome built for Amazon Linux. On
 * minimal Debian-like images its NSS/NSPR dependencies are missing, so make
 * sure any NSS build present in well-known locations (or an explicit
 * REM_SHORT_NSS_LIB_DIR) is discoverable to the spawned browser process.
 * Children inherit this process's env.
 */
function ensureNssOnLibraryPath(): void {
  const candidates = [
    ...(process.env.REM_SHORT_NSS_LIB_DIR ? process.env.REM_SHORT_NSS_LIB_DIR.split(':') : []),
    path.join(process.cwd(), 'data', 'nss-libs'),
    '/tmp/nss-libs',
    '/tmp/nss-root/lib',
  ];
  const existing = candidates.filter((dir) => {
    try {
      return fs.existsSync(path.join(dir, 'libnss3.so')) || fs.existsSync(path.join(dir, 'libnspr4.so'));
    } catch {
      return false;
    }
  });
  if (!existing.length) return;
  const current = process.env.LD_LIBRARY_PATH?.split(':').filter(Boolean) ?? [];
  const missing = existing.filter((dir) => !current.includes(dir));
  if (missing.length) process.env.LD_LIBRARY_PATH = [...missing, ...current].join(':');
}

async function resolveBrowser(): Promise<{ browserExecutable: string | undefined; chromiumOptions: ChromiumOptions | undefined }> {
  ensureNssOnLibraryPath();
  try {
    const chromium = (await import('@sparticuz/chromium')).default;
    chromium.setGraphicsMode = false;
    const browserExecutable = await chromium.executablePath();
    // Convert sparticuz's "--flag=value" list into Remotion's flags map.
    const flags: Record<string, string | boolean> = {};
    for (const arg of chromium.args as string[]) {
      if (!arg.startsWith('--')) continue;
      const body = arg.slice(2);
      const eq = body.indexOf('=');
      if (eq === -1) flags[body] = true;
      else flags[body.slice(0, eq)] = body.slice(eq + 1);
    }
    return { browserExecutable, chromiumOptions: { gl: 'swangle', flags } };
  } catch {
    // Fall back to Remotion's own Chrome resolution (system Chrome or its download).
    return { browserExecutable: undefined, chromiumOptions: { gl: 'angle' } };
  }
}

/**
 * Bundle the Remotion entry once, render the composition to H.264 1080×1920.
 * Runs fully async — the API route returns immediately and the studio UI
 * polls project.render.progress.
 *
 * Chrome resolution order:
 *   1. @sparticuz/chromium (bundled serverless Chrome — works with no system browser, e.g. containers)
 *   2. System Chrome / Remotion's own download (needs network on first run)
 */
export async function renderProject(projectId: string): Promise<void> {
  jobRegistry.renders.set(projectId, { startedAt: Date.now() });
  const project = readProject(projectId);
  if (!project) {
    jobRegistry.renders.delete(projectId);
    return;
  }

  const setProgress = (progress: number, extra?: Partial<Project['render']>) => {
    const p = readProject(projectId);
    if (!p) return;
    p.render.progress = Math.round(progress);
    if (extra) Object.assign(p.render, extra);
    writeProject(p);
  };

  try {
    if (project.status !== 'ready') {
      throw new Error('Project is not ready — wait for the pipeline to finish.');
    }
    if (!project.scenes.length) throw new Error('No scenes to render.');

    project.render = { status: 'rendering', progress: 0, file: null, error: null };
    writeProject(project);
    event(project, 'Bundle', 'running', 'Webpack-bundling the Remotion entry (code-only scene components)…');

    const { bundle } = await import('@remotion/bundler');
    const { renderMedia, selectComposition } = await import('@remotion/renderer');

    const entryPoint = path.join(process.cwd(), 'src', 'remotion', 'index.ts');
    const serveUrl = await bundle({
      entryPoint,
      onProgress: (p: number) => setProgress(p * 0.18),
      enableCaching: true,
    });
    event(project, 'Bundle', 'done', 'Scene bundle ready.');

    const inputProps = {
      project,
      assetBaseUrl: `${assetBaseUrl()}/${project.id}`,
    };

    const { browserExecutable, chromiumOptions } = await resolveBrowser();

    let composition;
    try {
      composition = await selectComposition({
        serveUrl,
        id: 'ShortVideo',
        inputProps,
        browserExecutable,
        chromiumOptions,
      });
    } catch (err) {
      if (!browserExecutable) throw err;
      event(project, 'Render', 'info', `Bundled Chromium failed (${err instanceof Error ? err.message.slice(0, 120) : err}) — retrying with system Chrome…`);
      composition = await selectComposition({
        serveUrl,
        id: 'ShortVideo',
        inputProps,
      });
    }

    event(project, 'Render', 'running', `Encoding ${composition.durationInFrames} frames (${(composition.durationInFrames / 30).toFixed(1)}s) H.264 1080×1920…`);

    const outDir = projectDir(project.id);
    fs.mkdirSync(outDir, { recursive: true });
    const outputLocation = path.join(outDir, 'output.mp4');

    const doRender = (execPath: string | undefined, opts: ChromiumOptions | undefined) =>
      renderMedia({
        serveUrl,
        composition,
        codec: 'h264',
        outputLocation,
        inputProps,
        browserExecutable: execPath,
        chromiumOptions: opts,
        onProgress: ({ progress }: { progress: number }) => setProgress(20 + progress * 80),
      });

    try {
      await doRender(browserExecutable, chromiumOptions);
    } catch (err) {
      if (!browserExecutable) throw err;
      event(project, 'Render', 'info', `Bundled Chromium failed (${err instanceof Error ? err.message.slice(0, 120) : err}) — retrying with system Chrome…`);
      await doRender(undefined, { gl: 'angle' });
    }

    const final = readProject(projectId);
    if (final) {
      final.render = { status: 'done', progress: 100, file: 'output.mp4', error: null };
      final.events.push({
        id: crypto.randomUUID(), ts: Date.now(), agent: 'Renderer', step: 'MP4 complete', status: 'done',
        message: `H.264 · 1080×1920 · ${(composition.durationInFrames / 30).toFixed(1)}s · ${(fs.statSync(outputLocation).size / 1024 / 1024).toFixed(1)} MB`,
      });
      writeProject(final);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const p = readProject(projectId);
    if (p) {
      p.render = { status: 'failed', progress: 0, file: null, error: message.slice(0, 500) };
      p.events.push({
        id: crypto.randomUUID(), ts: Date.now(), agent: 'Renderer', step: 'Render failed', status: 'error',
        message: message.slice(0, 400),
      });
      writeProject(p);
    }
  } finally {
    jobRegistry.renders.delete(projectId);
  }
}
