'use strict';
const test = require('node:test'); const assert = require('node:assert/strict'); const Module = require('node:module');
const originalLoad = Module._load; Module._load = function(request, parent, isMain) { if (request === 'fabric-contract-api') return { Contract: class {} }; return originalLoad.call(this, request, parent, isMain); };
const Contract = require('../lib/certichain-contract'); Module._load = originalLoad;
function context(msp='Org1MSP') {
 const state=new Map(); let tx=0; let closed=0;
 const composite=(type,attrs)=>`\u0000${type}\u0000${attrs.join('\u0000')}\u0000`;
 const stub={
  getState:async k=>state.get(k)||Buffer.alloc(0), putState:async(k,v)=>state.set(k,Buffer.from(v)), getTxID:()=>`tx-${++tx}`,
  getTxTimestamp:()=>({seconds:1796900000,nanos:0}), createCompositeKey:composite,
  splitCompositeKey:key=>{const a=key.split('\u0000');return {objectType:a[1],attributes:a.slice(2,-1)}},
  setEvent:()=>{},
  getStateByRange:async()=>iterator([...state.entries()].sort().map(([key,value])=>({key,value}))),
  getStateByPartialCompositeKey:async(type,attrs)=>iterator([...state.entries()].filter(([k])=>k.startsWith(composite(type,attrs))).map(([key,value])=>({key,value})))
 };
 function iterator(rows){let i=0;return {next:async()=>i<rows.length?{value:rows[i++],done:false}:{done:true},close:async()=>{closed++}}}
 return {stub,clientIdentity:{getMSPID:()=>msp},state,get closed(){return closed}};
}
const data=(over={})=>({id:'CERT-1',studentId:'STU-1',studentName:'Student One',degree:'Bachelor',university:'University',issueDate:'2026-12-10',field:'Computer Science',year:'2026',notes:'',...over});
async function issue(c,over={}){const d=data(over);return JSON.parse(await new Contract().IssueCertificate(c,d.id,d.studentId,d.studentName,d.degree,d.university,d.issueDate,d.field,d.year,d.notes));}
test('Org1 can issue and persist extended record, tx metadata and student hash only',async()=>{const c=context();const r=await issue(c);assert.equal(r.status,'VALID');assert.equal(r.field,'Computer Science');assert.equal(r.year,'2026');assert.equal(r.studentId,undefined);assert.match(r.studentIdHash,/^[a-f0-9]{64}$/);assert.ok(r.issuedAt);assert.equal(c.state.has('CERT-1'),true)});
test('duplicate certificate ID has stable error code',async()=>{const c=context();await issue(c);await assert.rejects(()=>issue(c),/CERTIFICATE_ALREADY_EXISTS:/)});
test('Org2 cannot issue or revoke, but can read and verify',async()=>{const c1=context();await issue(c1);const c2=context('Org2MSP');c2.state.set('CERT-1',c1.state.get('CERT-1'));const cc=new Contract();assert.ok(JSON.parse(await cc.ReadCertificate(c2,'CERT-1')));assert.equal(JSON.parse(await cc.VerifyCertificate(c2,'CERT-1')).valid,true);await assert.rejects(()=>issue(c2),/NOT_AUTHORIZED:/);await assert.rejects(()=>cc.RevokeCertificate(c2,'CERT-1'),/NOT_AUTHORIZED:/)});
test('unknown MSP cannot read',async()=>{await assert.rejects(()=>new Contract().ReadCertificate(context('OtherMSP'),'X'),/NOT_AUTHORIZED:/)});
test('strict real calendar date and future date validation',async()=>{for(const date of ['2026-02-30','06/18/2026','nonsense'])await assert.rejects(()=>issue(context(),{issueDate:date}),/VALIDATION_ERROR:/);await assert.rejects(()=>issue(context(),{issueDate:'2027-01-01'}),/VALIDATION_ERROR:/)});
test('oversized values and invalid year rejected',async()=>{await assert.rejects(()=>issue(context(),{studentName:'x'.repeat(161)}),/VALIDATION_ERROR:/);await assert.rejects(()=>issue(context(),{notes:'x'.repeat(1001)}),/VALIDATION_ERROR:/);await assert.rejects(()=>issue(context(),{year:'2101'}),/VALIDATION_ERROR:/)});
test('ID format rejected',async()=>{await assert.rejects(()=>issue(context(),{id:'bad id'}),/VALIDATION_ERROR:/)});
test('verify unknown returns NOT_FOUND without throwing',async()=>{const r=JSON.parse(await new Contract().VerifyCertificate(context(),'missing'));assert.equal(r.status,'NOT_FOUND');assert.equal(r.exists,false)});
test('revoke once succeeds, twice has distinct code',async()=>{const c=context();await issue(c);const cc=new Contract();const revoked=JSON.parse(await cc.RevokeCertificate(c,'CERT-1'));assert.equal(revoked.status,'REVOKED');assert.ok(revoked.revokedAt);await assert.rejects(()=>cc.RevokeCertificate(c,'CERT-1'),/CERTIFICATE_ALREADY_REVOKED:/);await assert.rejects(()=>cc.RevokeCertificate(c,'missing'),/CERTIFICATE_NOT_FOUND:/)});
test('by-student uses composite index and closes iterator',async()=>{const c=context();await issue(c);const cc=new Contract();const rows=JSON.parse(await cc.GetCertificatesByStudent(c,'STU-1'));assert.equal(rows.length,1);assert.equal(c.closed,1);const none=JSON.parse(await cc.GetCertificatesByStudent(c,'other'));assert.equal(none.length,0)});
test('list closes iterator and omits composite index entries',async()=>{const c=context();await issue(c);const rows=JSON.parse(await new Contract().GetAllCertificates(c));assert.equal(rows.length,1);assert.equal(c.closed,1)});

test('read, verify and revoke reject malformed certificate IDs',async()=>{const cc=new Contract();const c=context();await assert.rejects(()=>cc.ReadCertificate(c,'bad id'),/VALIDATION_ERROR:/);await assert.rejects(()=>cc.VerifyCertificate(c,'bad id'),/VALIDATION_ERROR:/);await assert.rejects(()=>cc.RevokeCertificate(c,'bad id'),/VALIDATION_ERROR:/)});
