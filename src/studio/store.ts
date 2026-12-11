import type {
  MigrationJob,
  ProjectConfig,
  ProjectMilestone,
  ProjectProfile,
  StudioAuditEvent,
} from '../core/types.js';
import { DEFAULT_REUSABLE_PROFILES } from '../engine/synthetic-fixtures.js';

export interface StudioStore {
  listProjects(): Promise<ProjectConfig[]>;
  getProject(id: string): Promise<ProjectConfig | null>;
  saveProject(config: ProjectConfig): Promise<void>;
  deleteProject(id: string): Promise<void>;

  listProfiles(): Promise<ProjectProfile[]>;
  saveProfile(profile: ProjectProfile): Promise<void>;

  listMilestones(projectId: string): Promise<ProjectMilestone[]>;
  saveMilestones(projectId: string, milestones: ProjectMilestone[]): Promise<void>;
  saveMilestone(projectId: string, milestone: ProjectMilestone): Promise<void>;

  listJobs(projectId?: string): Promise<MigrationJob[]>;
  getJob(jobId: string): Promise<MigrationJob | null>;
  saveJob(job: MigrationJob): Promise<void>;

  getArtifact<T = unknown>(projectId: string, kind: string): Promise<T | null>;
  saveArtifact(projectId: string, kind: string, data: unknown): Promise<void>;

  appendAudit(event: StudioAuditEvent): Promise<void>;
  listAudit(projectId?: string, limit?: number): Promise<StudioAuditEvent[]>;

  revokeSession(jti: string, expiresAt: number): Promise<void>;
  isSessionRevoked(jti: string): Promise<boolean>;
}

/**
 * In-memory store for fast unit/integration tests.
 */
export class MemoryStudioStore implements StudioStore {
  private projects = new Map<string, ProjectConfig>();
  private profiles = new Map<string, ProjectProfile>(DEFAULT_REUSABLE_PROFILES.map((p) => [p.id, p]));
  private milestones = new Map<string, Map<string, ProjectMilestone>>();
  private jobs = new Map<string, MigrationJob>();
  private artifacts = new Map<string, unknown>();
  private audits: StudioAuditEvent[] = [];
  private revokedSessions = new Map<string, number>();

  async listProjects(): Promise<ProjectConfig[]> {
    return Array.from(this.projects.values());
  }
  async getProject(id: string): Promise<ProjectConfig | null> {
    return this.projects.get(id) ?? null;
  }
  async saveProject(config: ProjectConfig): Promise<void> {
    this.projects.set(config.id, structuredClone(config));
  }
  async deleteProject(id: string): Promise<void> {
    this.projects.delete(id);
    this.milestones.delete(id);
  }
  async listProfiles(): Promise<ProjectProfile[]> {
    return Array.from(this.profiles.values());
  }
  async saveProfile(profile: ProjectProfile): Promise<void> {
    this.profiles.set(profile.id, structuredClone(profile));
  }
  async listMilestones(projectId: string): Promise<ProjectMilestone[]> {
    const map = this.milestones.get(projectId);
    if (!map) return [];
    return Array.from(map.values()).sort((a, b) => a.order - b.order);
  }
  async saveMilestones(projectId: string, list: ProjectMilestone[]): Promise<void> {
    const map = new Map<string, ProjectMilestone>();
    for (const m of list) map.set(m.id, structuredClone(m));
    this.milestones.set(projectId, map);
  }
  async saveMilestone(projectId: string, m: ProjectMilestone): Promise<void> {
    let map = this.milestones.get(projectId);
    if (!map) {
      map = new Map();
      this.milestones.set(projectId, map);
    }
    map.set(m.id, structuredClone(m));
  }
  async listJobs(projectId?: string): Promise<MigrationJob[]> {
    const all = Array.from(this.jobs.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return projectId ? all.filter((j) => j.projectId === projectId) : all;
  }
  async getJob(jobId: string): Promise<MigrationJob | null> {
    return this.jobs.get(jobId) ?? null;
  }
  async saveJob(job: MigrationJob): Promise<void> {
    this.jobs.set(job.id, structuredClone(job));
  }
  async getArtifact<T = unknown>(projectId: string, kind: string): Promise<T | null> {
    return (this.artifacts.get(`${projectId}:${kind}`) as T | undefined) ?? null;
  }
  async saveArtifact(projectId: string, kind: string, data: unknown): Promise<void> {
    this.artifacts.set(`${projectId}:${kind}`, structuredClone(data));
  }
  async appendAudit(event: StudioAuditEvent): Promise<void> {
    this.audits.unshift(structuredClone(event));
  }
  async listAudit(projectId?: string, limit = 100): Promise<StudioAuditEvent[]> {
    const list = projectId ? this.audits.filter((a) => a.projectId === projectId) : this.audits;
    return list.slice(0, limit);
  }
  async revokeSession(jti: string, expiresAt: number): Promise<void> {
    this.revokedSessions.set(jti, expiresAt);
  }
  async isSessionRevoked(jti: string): Promise<boolean> {
    return this.revokedSessions.has(jti);
  }
}

/**
 * Cloudflare D1 database store for production-grade Worker persistence.
 */
export interface D1LikeDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(): Promise<T | null>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
      run(): Promise<unknown>;
    };
  };
}

export class D1StudioStore implements StudioStore {
  constructor(private readonly db: D1LikeDatabase) {}

  async listProjects(): Promise<ProjectConfig[]> {
    const { results } = await this.db
      .prepare('SELECT config_json FROM projects ORDER BY updated_at DESC')
      .bind()
      .all<{ config_json: string }>();
    return results.map((r) => JSON.parse(r.config_json) as ProjectConfig);
  }

  async getProject(id: string): Promise<ProjectConfig | null> {
    const row = await this.db
      .prepare('SELECT config_json FROM projects WHERE id = ?')
      .bind(id)
      .first<{ config_json: string }>();
    return row ? (JSON.parse(row.config_json) as ProjectConfig) : null;
  }

  async saveProject(config: ProjectConfig): Promise<void> {
    const now = new Date().toISOString();
    await this.db
      .prepare(
        `INSERT INTO projects (id, name, config_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, config_json = excluded.config_json, updated_at = excluded.updated_at`,
      )
      .bind(config.id, config.name, JSON.stringify(config), now, now)
      .run();
  }

  async deleteProject(id: string): Promise<void> {
    await this.db.prepare('DELETE FROM projects WHERE id = ?').bind(id).run();
    await this.db.prepare('DELETE FROM milestones WHERE project_id = ?').bind(id).run();
    await this.db.prepare('DELETE FROM artifacts WHERE project_id = ?').bind(id).run();
    await this.db.prepare('DELETE FROM jobs WHERE project_id = ?').bind(id).run();
  }

  async listProfiles(): Promise<ProjectProfile[]> {
    const { results } = await this.db
      .prepare('SELECT id, name, description, template_json, created_at FROM profiles ORDER BY created_at DESC')
      .bind()
      .all<{ id: string; name: string; description: string; template_json: string; created_at: string }>();
    const custom = results.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description ?? '',
      template: JSON.parse(r.template_json) as Partial<ProjectConfig>,
      createdAt: r.created_at,
    }));
    const customIds = new Set(custom.map((p) => p.id));
    return [...custom, ...DEFAULT_REUSABLE_PROFILES.filter((p) => !customIds.has(p.id))];
  }

  async saveProfile(profile: ProjectProfile): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO profiles (id, name, description, template_json, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, description = excluded.description, template_json = excluded.template_json`,
      )
      .bind(profile.id, profile.name, profile.description, JSON.stringify(profile.template), profile.createdAt)
      .run();
  }

  async listMilestones(projectId: string): Promise<ProjectMilestone[]> {
    const { results } = await this.db
      .prepare('SELECT data_json FROM milestones WHERE project_id = ?')
      .bind(projectId)
      .all<{ data_json: string }>();
    return results
      .map((r) => JSON.parse(r.data_json) as ProjectMilestone)
      .sort((a, b) => a.order - b.order);
  }

  async saveMilestones(projectId: string, list: ProjectMilestone[]): Promise<void> {
    for (const m of list) {
      await this.saveMilestone(projectId, m);
    }
  }

  async saveMilestone(projectId: string, m: ProjectMilestone): Promise<void> {
    const now = new Date().toISOString();
    m.updatedAt = now;
    await this.db
      .prepare(
        `INSERT INTO milestones (project_id, milestone_id, data_json, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(project_id, milestone_id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`,
      )
      .bind(projectId, m.id, JSON.stringify(m), now)
      .run();
  }

  async listJobs(projectId?: string): Promise<MigrationJob[]> {
    const stmt = projectId
      ? this.db
          .prepare('SELECT data_json FROM jobs WHERE project_id = ? ORDER BY created_at DESC LIMIT 100')
          .bind(projectId)
      : this.db.prepare('SELECT data_json FROM jobs ORDER BY created_at DESC LIMIT 100').bind();
    const { results } = await stmt.all<{ data_json: string }>();
    return results.map((r) => JSON.parse(r.data_json) as MigrationJob);
  }

  async getJob(jobId: string): Promise<MigrationJob | null> {
    const row = await this.db
      .prepare('SELECT data_json FROM jobs WHERE id = ?')
      .bind(jobId)
      .first<{ data_json: string }>();
    return row ? (JSON.parse(row.data_json) as MigrationJob) : null;
  }

  async saveJob(job: MigrationJob): Promise<void> {
    const now = new Date().toISOString();
    job.updatedAt = now;
    await this.db
      .prepare(
        `INSERT INTO jobs (id, project_id, stage, status, attempt, max_attempts, progress, data_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET status = excluded.status, attempt = excluded.attempt, progress = excluded.progress, data_json = excluded.data_json, updated_at = excluded.updated_at`,
      )
      .bind(
        job.id,
        job.projectId,
        job.stage,
        job.status,
        job.attempt,
        job.maxAttempts,
        job.progress ?? 0,
        JSON.stringify(job),
        job.createdAt,
        now,
      )
      .run();
  }

  async getArtifact<T = unknown>(projectId: string, kind: string): Promise<T | null> {
    const row = await this.db
      .prepare('SELECT data_json FROM artifacts WHERE project_id = ? AND kind = ?')
      .bind(projectId, kind)
      .first<{ data_json: string }>();
    return row ? (JSON.parse(row.data_json) as T) : null;
  }

  async saveArtifact(projectId: string, kind: string, data: unknown): Promise<void> {
    const now = new Date().toISOString();
    await this.db
      .prepare(
        `INSERT INTO artifacts (project_id, kind, data_json, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(project_id, kind) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`,
      )
      .bind(projectId, kind, JSON.stringify(data), now)
      .run();
  }

  async appendAudit(event: StudioAuditEvent): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO audit_logs (id, project_id, actor, action, details_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        event.id,
        event.projectId ?? null,
        event.actor,
        event.action,
        event.details ? JSON.stringify(event.details) : null,
        event.createdAt,
      )
      .run();
  }

  async listAudit(projectId?: string, limit = 100): Promise<StudioAuditEvent[]> {
    const stmt = projectId
      ? this.db
          .prepare('SELECT id, project_id, actor, action, details_json, created_at FROM audit_logs WHERE project_id = ? ORDER BY created_at DESC LIMIT ?')
          .bind(projectId, limit)
      : this.db
          .prepare('SELECT id, project_id, actor, action, details_json, created_at FROM audit_logs ORDER BY created_at DESC LIMIT ?')
          .bind(limit);
    const { results } = await stmt.all<{
      id: string;
      project_id: string | null;
      actor: string;
      action: string;
      details_json: string | null;
      created_at: string;
    }>();
    return results.map((r) => ({
      id: r.id,
      projectId: r.project_id ?? undefined,
      actor: r.actor,
      action: r.action,
      details: r.details_json ? (JSON.parse(r.details_json) as Record<string, unknown>) : undefined,
      createdAt: r.created_at,
    }));
  }

  async revokeSession(jti: string, expiresAt: number): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO revoked_sessions (jti, expires_at, revoked_at)
         VALUES (?, ?, ?)
         ON CONFLICT(jti) DO NOTHING`,
      )
      .bind(jti, expiresAt, new Date().toISOString())
      .run();
  }

  async isSessionRevoked(jti: string): Promise<boolean> {
    const row = await this.db
      .prepare('SELECT jti FROM revoked_sessions WHERE jti = ?')
      .bind(jti)
      .first<{ jti: string }>();
    return Boolean(row);
  }
}
