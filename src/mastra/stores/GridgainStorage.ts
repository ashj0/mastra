import { Storage, Thread, Message, WorkflowSnapshot } from '@mastra/core';
const IgniteClient = require('@gridgain/thin-client');
const { IgniteClientConfiguration, SqlFieldsQuery } = IgniteClient;

export class GridGainStorage extends Storage {
  private client: any;

  constructor(private endpoints: string[]) {
    super();
    this.client = new IgniteClient();
  }

  async init() {
    const config = new IgniteClientConfiguration(...this.endpoints);
    await this.client.connect(config);
  }

  private async execute(sql: string, args: any[] = []) {
    // We use the 'mastra' schema defined in your Java entities
    const cache = await this.client.getOrCreateCache('mastra_internal');
    const query = new SqlFieldsQuery(sql).setSchema('mastra').setArgs(...args);
    const cursor = await cache.query(query);
    return await cursor.getAll();
  }

  // --- THREADS ---
  async getThreadById(id: string): Promise<Thread | null> {
    const rows = await this.execute('SELECT id, title, metadata, resourceId, createdAt, updatedAt FROM MastraThread WHERE id = ?', [id]);
    if (!rows.length) return null;
    const [threadId, title, metadata, resourceId, createdAt, updatedAt] = rows[0];
    return { id: threadId, title, metadata: JSON.parse(metadata || '{}'), resourceId, createdAt, updatedAt };
  }

  async saveThread(thread: Thread): Promise<void> {
    const sql = `MERGE INTO MastraThread (id, resourceId, title, metadata, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)`;
    await this.execute(sql, [
      thread.id, // GridGain handles string-to-UUID conversion automatically for UUID types
      thread.resourceId || null,
      thread.title,
      JSON.stringify(thread.metadata || {}),
      thread.createdAt || Date.now(),
      Date.now()
    ]);
  }

  // --- MESSAGES (Colocated with MastraMessageKey) ---
  async getMessages(threadId: string): Promise<Message[]> {
    const sql = `SELECT id, threadId, role, content, resourceId, createdAt FROM MastraMessage WHERE threadId = ? ORDER BY createdAt ASC`;
    const rows = await this.execute(sql, [threadId]);
    return rows.map((r: any) => ({
      id: r[0],
      threadId: r[1],
      role: r[2],
      content: r[3],
      resourceId: r[4],
      createdAt: r[5]
    }));
  }

  async saveMessages(messages: Message[]): Promise<void> {
    for (const m of messages) {
      const sql = `MERGE INTO MastraMessage (id, threadId, role, content, resourceId, createdAt) VALUES (?, ?, ?, ?, ?, ?)`;
      await this.execute(sql, [m.id, m.threadId, m.role, m.content, m.resourceId || null, m.createdAt || Date.now()]);
    }
  }

  // --- WORKFLOWS (MastraWorkflow Entity) ---
  async saveWorkflowSnapshot(snapshot: WorkflowSnapshot): Promise<void> {
    const sql = `MERGE INTO MastraWorkflow (runId, workflowName, snapshot, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)`;
    await this.execute(sql, [
      snapshot.runId, 
      snapshot.workflowName, 
      JSON.stringify(snapshot.snapshot || {}), 
      snapshot.createdAt || Date.now(), 
      Date.now()
    ]);
  }

  // --- TRACES (MastraTraceKey) ---
  async saveTrace(trace: any): Promise<void> {
    const sql = `MERGE INTO MastraTrace (id, traceId, parentSpanId, name, scope, kind, attributes, status, startTime, endTime, createdAt) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    await this.execute(sql, [
      trace.id,
      trace.traceId,
      trace.parentSpanId,
      trace.name,
      trace.scope,
      trace.kind,
      JSON.stringify(trace.attributes || {}),
      trace.status,
      trace.startTime,
      trace.endTime,
      Date.now()
    ]);
  }

  // --- RESOURCES ---
  async saveResource(resource: any): Promise<void> {
    const sql = `MERGE INTO MastraResource (id, workingMemory, metadata, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)`;
    await this.execute(sql, [
      resource.id,
      resource.workingMemory || null,
      JSON.stringify(resource.metadata || {}),
      resource.createdAt || Date.now(),
      Date.now()
    ]);
  }

  // --- EVALS ---
  async saveEval(evalData: any): Promise<void> {
    const sql = `MERGE INTO MastraEval (runId, globalRunId, agentName, metricName, input, output, instructions, testInfo, result, createdAt) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    await this.execute(sql, [
      evalData.runId,
      evalData.globalRunId,
      evalData.agentName,
      evalData.metricName,
      evalData.input,
      evalData.output,
      evalData.instructions,
      evalData.testInfo,
      evalData.result,
      Date.now()
    ]);
  }

  async deleteThread(id: string): Promise<void> {
    await this.execute('DELETE FROM MastraMessage WHERE threadId = ?', [id]);
    await this.execute('DELETE FROM MastraThread WHERE id = ?', [id]);
  }
}
