import fs from 'node:fs';
import path from 'node:path';
import type {
  MigrationJob,
  ProjectConfig,
  ProjectMilestone,
  ProjectProfile,
  StudioAuditEvent,
} from '../core/types.js';
import { DEFAULT_REUSABLE_PROFILES } from '../engine/synthetic-fixtures.js';
import type { StudioStore } from './store.js';

export class FileStudioStore implements StudioStore {
  private readonly root: string;

  constructor(rootDir = path.resolve(process.cwd(), '.studio-data')) {
    this.root = rootDir;
    for (const sub of ['projects', 'profiles', 'milestones', 'jobs', 'artifacts', 'audit']) {
      fs.mkdirSync(path.join(this.root, sub), { recursive: true });
    }
  }

  private readJson<T>(filePath: string): T | null {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  }

  private writeJson(filePath: string, data: unknown): void {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  }

  async listProjects(): Promise<ProjectConfig[]> {
    const dir = path.join(this.root, 'projects');
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => this.readJson<ProjectConfig>(path.join(dir, f))!)
      .filter(Boolean);
  }

  async getProject(id: string): Promise<ProjectConfig | null> {
    return this.readJson<ProjectConfig>(path.join(this.root, 'projects', `${id}.json`));
  }

  async saveProject(config: ProjectConfig): Promise<void> {
    this.writeJson(path.join(this.root, 'projects', `${config.id}.json`), config);
  }

  async deleteProject(id: string): Promise<void> {
    const p = path.join(this.root, 'projects', `${id}.json`);
    if (fs.existsSync(p)) fs.unlinkSync(p);
    const m = path.join(this.root, 'milestones', `${id}.json`);
    if (fs.existsSync(m)) fs.unlinkSync(m);
  }

  async listProfiles(): Promise<ProjectProfile[]> {
    const dir = path.join(this.root, 'profiles');
    const custom = fs.existsSync(dir)
      ? fs
          .readdirSync(dir)
          .filter((f) => f.endsWith('.json'))
          .map((f) => this.readJson<ProjectProfile>(path.join(dir, f))!)
          .filter(Boolean)
      : [];
    const ids = new Set(custom.map((p) => p.id));
    return [...custom, ...DEFAULT_REUSABLE_PROFILES.filter((p) => !ids.has(p.id))];
  }

  async saveProfile(profile: ProjectProfile): Promise<void> {
    this.writeJson(path.join(this.root, 'profiles', `${profile.id}.json`), profile);
  }

  async listMilestones(projectId: string): Promise<ProjectMilestone[]> {
    const list = this.readJson<ProjectMilestone[]>(path.join(this.root, 'milestones', `${projectId}.json`)) ?? [];
    return list.sort((a, b) => a.order - b.order);
  }

  async saveMilestones(projectId: string, list: ProjectMilestone[]): Promise<void> {
    this.writeJson(path.join(this.root, 'milestones', `${projectId}.json`), list);
  }

  async saveMilestone(projectId: string, milestone: ProjectMilestone): Promise<void> {
    const list = await this.listMilestones(projectId);
    const idx = list.findIndex((m) => m.id === milestone.id);
    if (idx >= 0) list[idx] = milestone;
    else list.push(milestone);
    await this.saveMilestones(projectId, list);
  }

  async listJobs(projectId?: string): Promise<MigrationJob[]> {
    const dir = path.join(this.root, 'jobs');
    if (!fs.existsSync(dir)) return [];
    const all = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => this.readJson<MigrationJob>(path.join(dir, f))!)
      .filter(Boolean)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return projectId ? all.filter((j) => j.projectId === projectId) : all;
  }

  async getJob(jobId: string): Promise<MigrationJob | null> {
    return this.readJson<MigrationJob>(path.join(this.root, 'jobs', `${jobId}.json`));
  }

  async saveJob(job: MigrationJob): Promise<void> {
    this.writeJson(path.join(this.root, 'jobs', `${job.id}.json`), job);
  }

  async getArtifact<T = unknown>(projectId: string, kind: string): Promise<T | null> {
    return this.readJson<T>(path.join(this.root, 'artifacts', projectId, `${kind}.json`));
  }

  async saveArtifact(projectId: string, kind: string, data: unknown): Promise<void> {
    this.writeJson(path.join(this.root, 'artifacts', projectId, `${kind}.json`), data);
  }

  async appendAudit(event: StudioAuditEvent): Promise<void> {
    const file = path.join(this.root, 'audit', 'events.json');
    const existing = this.readJson<StudioAuditEvent[]>(file) ?? [];
    existing.unshift(event);
    this.writeJson(file, existing.slice(0, 500));
  }

  async listAudit(projectId?: string, limit = 100): Promise<StudioAuditEvent[]> {
    const file = path.join(this.root, 'audit', 'events.json');
    const existing = this.readJson<StudioAuditEvent[]>(file) ?? [];
    const filtered = projectId ? existing.filter((e) => e.projectId === projectId) : existing;
    return filtered.slice(0, limit);
  }

  async revokeSession(jti: string, expiresAt: number): Promise<void> {
    const file = path.join(this.root, 'audit', 'revoked-sessions.json');
    const existing = this.readJson<Record<string, number>>(file) ?? {};
    existing[jti] = expiresAt;
    this.writeJson(file, existing);
  }

  async isSessionRevoked(jti: string): Promise<boolean> {
    const file = path.join(this.root, 'audit', 'revoked-sessions.json');
    const existing = this.readJson<Record<string, number>>(file) ?? {};
    return jti in existing;
  }
}
