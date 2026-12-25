import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stageAccess} from '../server/stage-access.mjs';

test('staging access defaults to deny all and preserves optional narrow test mode',()=>{
 assert.deepEqual(stageAccess({}),[]);
 assert.deepEqual(stageAccess({VK_TEST_USER_IDS:'123,456'}),['123','456']);
 assert.deepEqual(stageAccess({VK_STAGE_ACCESS:'allowlist',VK_TEST_USER_IDS:'123',PAYMENT_MODE:'test',PAYMENT_TEST_USER:'123'}),['123']);
 assert.throws(()=>stageAccess({VK_TEST_USER_IDS:'123',PAYMENT_MODE:'test',PAYMENT_TEST_USER:'456'}));
 assert.throws(()=>stageAccess({VK_TEST_USER_IDS:'wrong'}));
 assert.throws(()=>stageAccess({VK_STAGE_ACCESS:'typo'}));
 assert.throws(()=>stageAccess({VK_STAGE_ACCESS:'allowlist',PAYMENT_MODE:'live'}));
});

test('verified staging access explicitly opts in and refuses monetization or notification settings',()=>{
 const env={VK_STAGE_ACCESS:'verified',VK_TEST_USER_IDS:'',PAYMENT_MODE:'off',BANNER_ENABLED:'false',NOTIFICATION_SETTINGS:'false',REMINDERS_ENABLED:'false',CONTENT_ALERTS_ENABLED:'false'};
 assert.equal(stageAccess(env),undefined);
 for(const override of [
  {VK_TEST_USER_IDS:'123'}, {PAYMENT_MODE:'test'}, {PAYMENT_MODE:'live'}, {PAYMENT_MODE:'unknown'},
  {BANNER_ENABLED:'true'},{NOTIFICATION_SETTINGS:'true'},{REMINDERS_ENABLED:'true'},{CONTENT_ALERTS_ENABLED:'true'},{BANNER_ENABLED:'typo'}
 ])assert.throws(()=>stageAccess({...env,...override}));
});
