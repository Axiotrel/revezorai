import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { zstdCompressSync } from 'node:zlib';
import { test } from 'node:test';
import { digest } from './core.mts';
import { installationBinding, verifyAccount } from './identity.mts';

test('vínculo estável, migração comprovada e recusa de troca de titular', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(),'continuity-id-'));
  const threadId = '00000000-0000-0000-0000-000000000001';
  const config = {threadId, codexHome:home, repoPath:home};
  const response = {account:{type:'chatgpt', email:'test@example.invalid', planType:'current', workspaceName:'new'},
    userId:'user', workspaceRouting:{chatgptAccountId:'account'}};
  const original = {type:'chatgpt', email:response.account.email, planType:'historical'};
  const legacy = {accountKey:digest(original)};
  const db = new DatabaseSync(path.join(home,'state_5.sqlite'));
  try {
    const dir = path.join(home,'archived_sessions');
    const file = path.join(dir,'rollout-'+threadId+'.jsonl.zst');
    await mkdir(dir);
    const event = {type:'event_msg',payload:{type:'token_count',rate_limits:{plan_type:original.planType}}};
    await writeFile(file,zstdCompressSync(Buffer.from(JSON.stringify(event)+'\n')));
    db.exec('CREATE TABLE threads(id,cwd,creator_user_id,creator_account_id,rollout_path)');
    db.prepare('INSERT INTO threads VALUES(?,?,?,?,?)').run(threadId,home,'user','account',file);
    const fresh = await installationBinding(config,null,response);
    const migrated = await installationBinding(config,legacy,response);
    assert.deepEqual(fresh.accountBinding,migrated.accountBinding);
    assert.equal(migrated.accountKey,legacy.accountKey);
    const changed = {...response,account:{...response.account,planType:'unrecognized-future-plan',workspaceName:'renamed'}};
    assert.equal(verifyAccount(migrated,changed),legacy.accountKey);
    assert.deepEqual(await installationBinding(config,migrated,changed),migrated);
    assert.throws(()=>verifyAccount(migrated,{...response,userId:'other'}),/ACCOUNT_BINDING_MISMATCH/);
    assert.throws(()=>verifyAccount(migrated,{...response,workspaceRouting:{chatgptAccountId:'other'}}),/ACCOUNT_BINDING_MISMATCH/);
    assert.throws(()=>verifyAccount(migrated,{...response,userId:null}),/ACCOUNT_IDS_UNAVAILABLE/);
    await assert.rejects(installationBinding(config,{accountKey:digest('wrong')},response),/LEGACY_ACCOUNT_UNVERIFIED/);
    await assert.rejects(installationBinding(config,{...legacy,accountBinding:null},response),/ACCOUNT_BINDING_MISMATCH/);
    db.exec("UPDATE threads SET creator_user_id='other'");
    await assert.rejects(installationBinding(config,legacy,response),/THREAD_CREATOR_MISMATCH/);
  } finally { db.close(); await rm(home,{recursive:true,force:true}); }
});
