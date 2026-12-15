const test = require('node:test');
const assert = require('node:assert/strict');
const FabricService = require('../src/services/fabric.service');
test('missing identity configuration fails clearly without connecting', async () => {
  const fabric = new FabricService({ organizations: { Org1: { mspId:'Org1MSP' } } });
  await assert.rejects(() => fabric.contractFor('Org1'), /not configured/);
});
