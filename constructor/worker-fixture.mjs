import { randomUUID } from 'node:crypto';

// O harness representa o anfitrião nestes testes sem chat nem runner persistente.
export function runWorkerFixture(runLocalAnalysis, repoPath, ...args) {
  const jobId = randomUUID();
  const threadId = args[9]?.thread_id ?? randomUUID();
  const launch = { version: 1, repoPath, runId: jobId, autonomous: false,
    dispatch: { jobId, runId: jobId, threadId } };
  args.length = 11;
  return runLocalAnalysis(repoPath, ...args, launch);
}
