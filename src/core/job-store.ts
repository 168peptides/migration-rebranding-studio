import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AuditLogEntry, JobStage, JobStatus, MigrationJob } from './types.js';
import { redactObject } from './secrets.js';

export class JobStore {
  private readonly storeDir: string;

  constructor(storeDir = path.resolve(process.cwd(), '.studio-data/jobs')) {
    this.storeDir = storeDir;
    fs.mkdirSync(this.storeDir, { recursive: true });
  }

  private jobFile(jobId: string): string {
    return path.join(this.storeDir, `${jobId}.json`);
  }

  create(params: {
    projectId: string;
    stage: JobStage;
    configPath?: string;
    maxAttempts?: number;
  }): MigrationJob {
    const now = new Date().toISOString();
    const job: MigrationJob = {
      id: `job_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      projectId: params.projectId,
      configPath: params.configPath,
      stage: params.stage,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      attempt: 1,
      maxAttempts: params.maxAttempts ?? 3,
      logs: [
        {
          timestamp: now,
          level: 'info',
          stage: params.stage,
          message: `Job created for project "${params.projectId}" (stage: ${params.stage})`,
        },
      ],
    };
    this.save(job);
    return job;
  }

  save(job: MigrationJob): void {
    job.updatedAt = new Date().toISOString();
    fs.mkdirSync(this.storeDir, { recursive: true });
    fs.writeFileSync(this.jobFile(job.id), JSON.stringify(redactObject(job), null, 2), 'utf8');
  }

  get(jobId: string): MigrationJob | undefined {
    const file = this.jobFile(jobId);
    if (!fs.existsSync(file)) return undefined;
    return JSON.parse(fs.readFileSync(file, 'utf8')) as MigrationJob;
  }

  list(projectId?: string): MigrationJob[] {
    if (!fs.existsSync(this.storeDir)) return [];
    const files = fs.readdirSync(this.storeDir).filter((f) => f.endsWith('.json'));
    const jobs = files
      .map((f) => JSON.parse(fs.readFileSync(path.join(this.storeDir, f), 'utf8')) as MigrationJob)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return projectId ? jobs.filter((j) => j.projectId === projectId) : jobs;
  }

  updateStatus(jobId: string, status: JobStatus, extra?: Partial<MigrationJob>): MigrationJob {
    const job = this.get(jobId);
    if (!job) throw new Error(`Job not found: ${jobId}`);
    job.status = status;
    if (status === 'running' && !job.startedAt) job.startedAt = new Date().toISOString();
    if (status === 'completed' || status === 'failed' || status === 'cancelled') {
      job.completedAt = new Date().toISOString();
    }
    if (extra) Object.assign(job, extra);
    this.save(job);
    return job;
  }

  appendLog(
    jobId: string,
    level: AuditLogEntry['level'],
    stage: AuditLogEntry['stage'],
    message: string,
    metadata?: Record<string, unknown>,
  ): void {
    const job = this.get(jobId);
    if (!job) return;
    job.logs.push({
      timestamp: new Date().toISOString(),
      level,
      stage,
      message,
      metadata: metadata ? redactObject(metadata) : undefined,
    });
    this.save(job);
  }

  prepareRetry(jobId: string): MigrationJob {
    const job = this.get(jobId);
    if (!job) throw new Error(`Job not found: ${jobId}`);
    if (job.attempt >= job.maxAttempts) {
      throw new Error(`Job ${jobId} has reached max attempts (${job.maxAttempts}).`);
    }
    job.attempt += 1;
    job.status = 'pending';
    job.error = undefined;
    job.logs.push({
      timestamp: new Date().toISOString(),
      level: 'warn',
      stage: job.stage,
      message: `Retry scheduled (attempt ${job.attempt}/${job.maxAttempts})`,
    });
    this.save(job);
    return job;
  }

  saveCheckpoint(
    jobId: string,
    checkpoint: NonNullable<MigrationJob['checkpoint']>,
  ): MigrationJob {
    const job = this.get(jobId);
    if (!job) throw new Error(`Job not found: ${jobId}`);
    job.checkpoint = checkpoint;
    this.save(job);
    return job;
  }
}
