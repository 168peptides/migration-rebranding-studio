import { handleStudioRequest } from '../studio/handler.js';
import { D1StudioStore, type D1LikeDatabase } from '../studio/store.js';
import { renderStudioHtml } from '../ui/studio-app.js';

export interface Env {
  ENVIRONMENT: string;
  STUDIO_NAME: string;
  STUDIO_DB: D1LikeDatabase;
  STUDIO_ADMIN_USER?: string;
  STUDIO_ADMIN_PASSWORD?: string;
  STUDIO_SESSION_SECRET?: string;
  RUNNER_URL?: string;
  RUNNER_SHARED_SECRET?: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const store = new D1StudioStore(env.STUDIO_DB);
    // SECURITY: No predictable fallback secrets or default passwords.
    // Missing credentials/secrets fail closed inside handleStudioRequest (HTTP 503).
    return handleStudioRequest(request, {
      environment: env.ENVIRONMENT || 'development',
      studioName: env.STUDIO_NAME || 'Migration & Rebranding Studio',
      runtime: 'cloudflare-workers',
      adminUser: env.STUDIO_ADMIN_USER ?? '',
      adminPassword: env.STUDIO_ADMIN_PASSWORD ?? '',
      sessionSecret: env.STUDIO_SESSION_SECRET ?? '',
      runnerUrl: env.RUNNER_URL,
      runnerSharedSecret: env.RUNNER_SHARED_SECRET,
      store,
      renderHtml: renderStudioHtml,
    });
  },
};
