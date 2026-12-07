import React, { useEffect, useMemo, useState } from 'react'
import {
  LayoutDashboard, FilePlus2, Files, SearchCheck, Building2, ShieldCheck,
  Menu, X, Search, Bell, ChevronDown, CheckCircle2, XCircle, Clock3,
  ArrowUpRight, GraduationCap, Copy, ExternalLink, RotateCcw, Download,
  Filter, Eye, Ban, Plus, CircleHelp, WalletCards
} from 'lucide-react'

const SEED = [
  { id:'CERT-2026-001', studentName:'Sara El Amrani', degree:'Engineering Degree', field:'Cybersecurity & Digital Trust', university:'ENSA El Jadida', year:'2026', issueDate:'2026-06-18', status:'Valid', issuedBy:'Org1', txId:'0x7d92a1b4c8e63f10', notes:'Graduation certificate' },
  { id:'CERT-2026-002', studentName:'Adam Benali', degree:'Bachelor Degree', field:'Computer Science', university:'ENSA El Jadida', year:'2025', issueDate:'2025-07-12', status:'Revoked', issuedBy:'Org1', txId:'0x1ab83e7d9c204f61', notes:'Revoked by issuing institution' },
  { id:'CERT-2026-003', studentName:'Lina Haddad', degree:'Master Degree', field:'Data Engineering', university:'University Partner', year:'2026', issueDate:'2026-07-02', status:'Valid', issuedBy:'Org1', txId:'0x9c22d41e7a60b853', notes:'' },
  { id:'CERT-2026-004', studentName:'Youssef Karim', degree:'Engineering Degree', field:'Electrical Engineering', university:'ENSA El Jadida', year:'2024', issueDate:'2024-07-20', status:'Valid', issuedBy:'Org1', txId:'0x5e31bc90a7d244f8', notes:'' },
  { id:'CERT-2026-005', studentName:'Maya Idrissi', degree:'Bachelor Degree', field:'Business Administration', university:'Partner University', year:'2025', issueDate:'2025-06-30', status:'Valid', issuedBy:'Org1', txId:'0x3f8a62d109bc754e', notes:'' }
]

const initialData = () => {
  try {
    const saved = localStorage.getItem('certichain-certificates')
    return saved ? JSON.parse(saved) : SEED
  } catch { return SEED }
}

function App() {
  const [certificates, setCertificates] = useState(initialData)
  const [page, setPage] = useState('dashboard')
  const [org, setOrg] = useState('Org1')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [selected, setSelected] = useState(null)
  const [verifyId, setVerifyId] = useState('')
  const [verifyResult, setVerifyResult] = useState(null)
  const [form, setForm] = useState({ studentName:'', degree:'Engineering Degree', field:'', university:'ENSA El Jadida', year:String(new Date().getFullYear()), notes:'' })

  useEffect(() => localStorage.setItem('certichain-certificates', JSON.stringify(certificates)), [certificates])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 3200)
    return () => clearTimeout(t)
  }, [toast])

  const validCount = certificates.filter(c => c.status === 'Valid').length
  const revokedCount = certificates.filter(c => c.status === 'Revoked').length
  const visibleCertificates = useMemo(() => certificates.filter(c => {
    const q = query.toLowerCase()
    const matches = [c.id,c.studentName,c.degree,c.field,c.university].some(v => String(v || '').toLowerCase().includes(q))
    return matches && (statusFilter === 'All' || c.status === statusFilter)
  }), [certificates, query, statusFilter])

  const notify = (message) => setToast(message)
  const navigate = (next) => { setPage(next); setMobileOpen(false); setSelected(null); setVerifyResult(null) }
  const issueCertificate = (e) => {
    e.preventDefault()
    if (org !== 'Org1') return notify('Only the issuing university (Org1) can issue certificates in this demo.')
    if (!form.studentName.trim() || !form.field.trim()) return notify('Please complete the student name and field of study.')
    const id = `CERT-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`
    const cert = { ...form, id, issueDate:new Date().toISOString().slice(0,10), status:'Valid', issuedBy:org, txId:`0x${cryptoRandom()}`, notes:form.notes.trim() }
    setCertificates(prev => [cert, ...prev])
    setForm({ studentName:'', degree:'Engineering Degree', field:'', university:'ENSA El Jadida', year:String(new Date().getFullYear()), notes:'' })
    notify(`Certificate ${id} issued successfully.`)
    setSelected(cert)
    setPage('certificates')
  }
  const verifyCertificate = (e) => {
    e.preventDefault()
    const found = certificates.find(c => c.id.toLowerCase() === verifyId.trim().toLowerCase())
    setVerifyResult(found || { notFound:true })
  }
  const revokeCertificate = (cert) => {
    if (org !== 'Org1') return notify('Only the issuing university (Org1) can revoke certificates in this demo.')
    if (cert.status === 'Revoked') return notify('This certificate is already revoked.')
    setCertificates(prev => prev.map(c => c.id === cert.id ? { ...c, status:'Revoked', revokedAt:new Date().toISOString().slice(0,10) } : c))
    setSelected({ ...cert, status:'Revoked', revokedAt:new Date().toISOString().slice(0,10) })
    setVerifyResult(null)
    notify(`${cert.id} has been revoked.`)
  }
  const resetDemo = () => {
    if (!confirm('Reset all demo data to the original sample certificates?')) return
    setCertificates(SEED); setQuery(''); setStatusFilter('All'); setSelected(null); setVerifyResult(null)
    notify('Demo data has been reset.')
  }
  const copy = async (value) => {
    try { await navigator.clipboard.writeText(value); notify('Copied to clipboard.') }
    catch { notify('Clipboard access is unavailable in this browser.') }
  }
  const exportCsv = () => {
    const rows = [['ID','Student','Degree','Field','University','Year','Issue Date','Status','Issued By'], ...visibleCertificates.map(c => [c.id,c.studentName,c.degree,c.field,c.university,c.year,c.issueDate,c.status,c.issuedBy])]
    const csv = rows.map(row => row.map(v => `"${String(v ?? '').replaceAll('"','""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], {type:'text/csv'}))
    const a = document.createElement('a'); a.href = url; a.download = 'certichain-certificates.csv'; a.click(); URL.revokeObjectURL(url)
  }

  const navItems = [
    { id:'dashboard', label:'Overview', icon:LayoutDashboard, group:'WORKSPACE' },
    { id:'issue', label:'Issue certificate', icon:FilePlus2, group:'WORKSPACE' },
    { id:'certificates', label:'Certificates', icon:Files, group:'WORKSPACE' },
    { id:'verify', label:'Verify certificate', icon:SearchCheck, group:'WORKSPACE' },
    { id:'organizations', label:'Organizations', icon:Building2, group:'NETWORK' },
  ]

  return <div className="app-shell">
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <div className="brand">
        <div className="brand-mark"><ShieldCheck size={23}/></div>
        <div><div className="brand-name">CertiChain</div><div className="brand-sub">TRUSTED CREDENTIALS</div></div>
        <button className="icon-button mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={19}/></button>
      </div>
      <div className="network-pill"><span className="live-dot"/> Fabric test network <span className="network-status">DEMO</span></div>
      <nav className="side-nav">
        {navItems.map((item, i) => <React.Fragment key={item.id}>
          {(i === 0 || item.group !== navItems[i-1].group) && <div className="nav-label">{item.group}</div>}
          <button className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => navigate(item.id)}>
            <item.icon size={18}/><span>{item.label}</span>{item.id === 'certificates' && <span className="nav-count">{certificates.length}</span>}
          </button>
        </React.Fragment>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card"><div className="help-icon"><CircleHelp size={17}/></div><div><strong>Need help?</strong><span>Explore the demo workflow</span></div><ArrowUpRight size={15}/></div>
        <div className="profile-row"><div className="avatar">AD</div><div className="profile-info"><strong>Demo Admin</strong><span>Network administrator</span></div><MoreDots/></div>
      </div>
    </aside>
    {mobileOpen && <button className="mobile-overlay" onClick={() => setMobileOpen(false)} aria-label="Close navigation"/>}
    <main className="main-area">
      <header className="topbar">
        <div className="topbar-left"><button className="icon-button menu-toggle" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={20}/></button><div className="breadcrumb">Workspace <span>/</span> <strong>{navItems.find(n => n.id === page)?.label || 'Overview'}</strong></div></div>
        <div className="topbar-right">
          <div className="org-select-wrap"><Building2 size={16}/><select value={org} onChange={e => {setOrg(e.target.value); notify(`Switched to ${e.target.value}.`)}} aria-label="Select organization"><option value="Org1">Org1 · University</option><option value="Org2">Org2 · Employer</option></select><ChevronDown size={14}/></div>
          <button className="icon-button notification-button" title="Notifications"><Bell size={18}/><i/></button>
          <div className="top-avatar">AD</div>
        </div>
      </header>
      <div className="content">
        {page === 'dashboard' && <Dashboard certificates={certificates} validCount={validCount} revokedCount={revokedCount} navigate={navigate} setSelected={setSelected}/>}
        {page === 'issue' && <IssuePage form={form} setForm={setForm} onSubmit={issueCertificate} org={org}/>}
        {page === 'certificates' && <CertificatesPage certificates={visibleCertificates} query={query} setQuery={setQuery} statusFilter={statusFilter} setStatusFilter={setStatusFilter} setSelected={setSelected} exportCsv={exportCsv}/>}
        {page === 'verify' && <VerifyPage verifyId={verifyId} setVerifyId={setVerifyId} onSubmit={verifyCertificate} result={verifyResult} navigate={navigate} setSelected={setSelected}/>}
        {page === 'organizations' && <OrganizationsPage org={org} setOrg={setOrg} notify={notify}/>}
        {selected && <CertificateDetail cert={selected} org={org} onClose={() => setSelected(null)} onRevoke={revokeCertificate} onCopy={copy}/>}
        <footer className="footer"><span>© 2026 CertiChain · Academic credential verification</span><span><span className="live-dot"/> Demo mode · Data stored locally in this browser</span></footer>
      </div>
    </main>
    {toast && <div className="toast"><CheckCircle2 size={18}/>{toast}</div>}
    <button className="reset-demo" onClick={resetDemo} title="Reset sample data"><RotateCcw size={15}/><span>Reset demo</span></button>
  </div>
}

function cryptoRandom() {
  try { return Array.from(crypto.getRandomValues(new Uint8Array(8))).map(n => n.toString(16).padStart(2,'0')).join('') }
  catch { return Math.random().toString(16).slice(2,18) }
}
function MoreDots(){ return <span className="more-dots">•••</span> }
function PageHeading({eyebrow,title,description,action}) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>
}
function StatCard({label,value,change,icon:Icon,tone}) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={20}/></div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-change">{change}</div></div>
}
function StatusBadge({status}) { return <span className={`status-badge ${status === 'Valid' ? 'valid' : 'revoked'}`}><span/>{status}</span> }
function Dashboard({certificates,validCount,revokedCount,navigate,setSelected}) {
  const recent = certificates.slice(0,4)
  return <>
    <PageHeading eyebrow="OVERVIEW" title="Good day, Admin 👋" description="Here’s what’s happening across your certificate network." action={<button className="btn btn-primary" onClick={() => navigate('issue')}><Plus size={17}/> Issue certificate</button>}/>
    <div className="stats-grid">
      <StatCard label="Total certificates" value={certificates.length} change="Recorded in the ledger" icon={WalletCards} tone="blue"/>
      <StatCard label="Valid certificates" value={validCount} change="Currently active" icon={CheckCircle2} tone="green"/>
      <StatCard label="Revoked certificates" value={revokedCount} change="No longer valid" icon={XCircle} tone="red"/>
      <StatCard label="Organizations" value="02" change="Connected to mychannel" icon={Building2} tone="purple"/>
    </div>
    <div className="dashboard-grid">
      <section className="panel recent-panel">
        <div className="panel-heading"><div><h2>Recent certificates</h2><p>Latest records registered on the network</p></div><button className="text-button" onClick={() => navigate('certificates')}>View all <ArrowUpRight size={15}/></button></div>
        <CertificateTable certificates={recent} onSelect={setSelected}/>
      </section>
      <section className="panel activity-panel">
        <div className="panel-heading"><div><h2>Network activity</h2><p>Demo network status</p></div><span className="online-tag"><span className="live-dot"/> Online</span></div>
        <div className="network-graphic"><div className="network-node"><Building2 size={21}/><strong>Org1</strong><span>University</span><i/></div><div className="network-line"><span>mychannel</span></div><div className="network-node green-node"><Building2 size={21}/><strong>Org2</strong><span>Employer</span><i/></div></div>
        <div className="activity-list"><div><span className="activity-dot blue-dot"/><div><strong>Shared ledger</strong><small>One channel · mychannel</small></div><span className="activity-state">Active</span></div><div><span className="activity-dot green-dot"/><div><strong>Peer connectivity</strong><small>Two organization peers</small></div><span className="activity-state">Ready</span></div><div><span className="activity-dot purple-dot"/><div><strong>Smart contract</strong><small>CertificateRegistry (demo)</small></div><span className="activity-state">Demo</span></div></div>
      </section>
    </div>
    <section className="info-banner"><div className="banner-icon"><ShieldCheck size={22}/></div><div><strong>Built for trusted academic credentials</strong><p>CertiChain demonstrates how universities and employers can share certificate records through a permissioned blockchain network.</p></div><button className="banner-link" onClick={() => navigate('organizations')}>Explore network <ArrowUpRight size={15}/></button></section>
  </>
}
function CertificateTable({certificates,onSelect}) {
  if (!certificates.length) return <div className="empty-state"><Files size={28}/><strong>No certificates yet</strong><span>New certificates will appear here.</span></div>
  return <div className="table-wrap"><table><thead><tr><th>CERTIFICATE</th><th>STUDENT</th><th>DEGREE</th><th>STATUS</th><th></th></tr></thead><tbody>{certificates.map(c=><tr key={c.id} onClick={()=>onSelect(c)} className="click-row"><td><strong className="cert-id">{c.id}</strong><small>{c.issueDate}</small></td><td>{c.studentName}</td><td>{c.degree}</td><td><StatusBadge status={c.status}/></td><td><button className="row-action" aria-label="View certificate"><ArrowUpRight size={16}/></button></td></tr>)}</tbody></table></div>
}
function IssuePage({form,setForm,onSubmit,org}) {
  const update = e => setForm(prev=>({...prev,[e.target.name]:e.target.value}))
  return <>
    <PageHeading eyebrow="CERTIFICATE MANAGEMENT" title="Issue a certificate" description="Create a new academic credential record for the shared ledger."/>
    <div className="form-layout"><form className="panel issue-form" onSubmit={onSubmit}>
      <div className="form-section-title"><div className="section-icon"><GraduationCap size={19}/></div><div><h2>Student information</h2><p>Enter the details exactly as they appear on the credential.</p></div></div>
      <div className="form-grid">
        <label className="field full"><span>Student full name <b>*</b></span><input name="studentName" value={form.studentName} onChange={update} placeholder="e.g. Sara El Amrani" required/></label>
        <label className="field"><span>Degree type <b>*</b></span><select name="degree" value={form.degree} onChange={update}><option>Engineering Degree</option><option>Bachelor Degree</option><option>Master Degree</option><option>Doctorate</option><option>Professional Certificate</option></select></label>
        <label className="field"><span>Field of study <b>*</b></span><input name="field" value={form.field} onChange={update} placeholder="e.g. Cybersecurity" required/></label>
        <label className="field"><span>Issuing institution <b>*</b></span><input name="university" value={form.university} onChange={update} required/></label>
        <label className="field"><span>Graduation year <b>*</b></span><input type="number" name="year" min="1950" max="2100" value={form.year} onChange={update} required/></label>
        <label className="field full"><span>Additional notes <small>(optional)</small></span><textarea name="notes" value={form.notes} onChange={update} rows="3" placeholder="Any additional information..."/></label>
      </div>
      <div className="form-footer"><span><span className="required-dot"/> Required fields</span><button className="btn btn-primary" type="submit"><FilePlus2 size={17}/> Issue certificate</button></div>
    </form>
    <aside className="side-help"><div className="side-help-icon"><ShieldCheck size={22}/></div><h3>Before you issue</h3><p>Make sure the student and qualification details match the official academic record.</p><div className="help-point"><CheckCircle2 size={16}/> A unique certificate ID is generated automatically.</div><div className="help-point"><CheckCircle2 size={16}/> The certificate starts with Valid status.</div><div className="help-point"><CheckCircle2 size={16}/> The issuing organization is recorded.</div><div className="issuer-card"><span>ISSUING ORGANIZATION</span><strong><Building2 size={16}/> {org} · {org==='Org1'?'University':'Employer'}</strong><small>{org==='Org1'?'University can issue and revoke records.':'Employer context can consult and verify records.'}</small></div></aside></div>
  </>
}
function CertificatesPage({certificates,query,setQuery,statusFilter,setStatusFilter,setSelected,exportCsv}) {
  return <>
    <PageHeading eyebrow="CERTIFICATE MANAGEMENT" title="Certificates" description="Browse, search and manage academic credentials." action={<button className="btn btn-primary" onClick={exportCsv}><Download size={17}/> Export CSV</button>}/>
    <section className="panel list-panel"><div className="list-toolbar"><div className="search-box"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by ID, student, degree..."/></div><div className="filter-box"><Filter size={16}/><select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option>All</option><option>Valid</option><option>Revoked</option></select></div></div><div className="list-summary"><span>Showing <strong>{certificates.length}</strong> certificate{certificates.length===1?'':'s'}</span><span><span className="live-dot"/> Local demo records</span></div><CertificateTable certificates={certificates} onSelect={setSelected}/></section>
  </>
}
function VerifyPage({verifyId,setVerifyId,onSubmit,result,navigate,setSelected}) {
  return <>
    <PageHeading eyebrow="CREDENTIAL CHECK" title="Verify a certificate" description="Check whether an academic credential exists and is currently valid."/>
    <div className="verify-layout"><section className="panel verify-panel"><div className="verify-illustration"><div className="verify-orbit"><ShieldCheck size={34}/></div></div><h2>Certificate verification</h2><p>Enter the unique certificate ID to retrieve its record from the shared ledger.</p><form onSubmit={onSubmit} className="verify-form"><label className="field"><span>Certificate ID</span><input value={verifyId} onChange={e=>setVerifyId(e.target.value)} placeholder="e.g. CERT-2026-001" required/></label><button className="btn btn-primary" type="submit"><SearchCheck size={17}/> Verify certificate</button></form><div className="verify-note"><ShieldCheck size={16}/> Verification is read-only and does not modify the certificate.</div></section>
    <section className="panel verify-result-panel"><div className="panel-heading"><div><h2>Verification result</h2><p>Result appears here after a search</p></div></div>
      {!result ? <div className="result-placeholder"><div className="placeholder-icon"><SearchCheck size={27}/></div><strong>Awaiting certificate ID</strong><span>Enter an ID to check its status.</span></div> : result.notFound ? <div className="result-content"><div className="result-status not-found"><XCircle size={25}/></div><h3>Certificate not found</h3><p>No certificate with ID <strong>{verifyId}</strong> exists in the current demo ledger.</p></div> : <div className="result-content"><div className={`result-status ${result.status==='Valid'?'is-valid':'is-revoked'}`}>{result.status==='Valid'?<CheckCircle2 size={25}/>:<XCircle size={25}/>}</div><h3>{result.status==='Valid'?'Certificate is valid':'Certificate has been revoked'}</h3><p>{result.status==='Valid'?'This credential exists and has not been revoked.':'This credential exists, but its issuing institution has revoked it.'}</p><div className="result-details"><span>Certificate ID</span><strong>{result.id}</strong><span>Student</span><strong>{result.studentName}</strong><span>Degree</span><strong>{result.degree}</strong><span>Institution</span><strong>{result.university}</strong><span>Graduation year</span><strong>{result.year}</strong><span>Current status</span><StatusBadge status={result.status}/></div><button className="btn btn-secondary btn-wide" onClick={()=>{navigate('certificates');setSelected(result)}}><Eye size={16}/> View certificate record</button></div>}
    </section></div>
    <div className="sample-ids"><strong>Try a sample ID:</strong>{['CERT-2026-001','CERT-2026-002','CERT-2026-003'].map(id=><button key={id} onClick={()=>setVerifyId(id)}>{id} <Copy size={13}/></button>)}</div>
  </>
}
function OrganizationsPage({org,setOrg,notify}) {
  return <>
    <PageHeading eyebrow="NETWORK OVERVIEW" title="Organizations" description="Two independent participants share a channel and certificate ledger."/>
    <div className="org-grid"><div className={`panel org-card ${org==='Org1'?'org-selected':''}`}><div className="org-card-top"><div className="org-large-icon blue-org"><Building2 size={25}/></div><span className="online-tag"><span className="live-dot"/> Connected</span></div><div className="org-type">ORGANIZATION 01</div><h2>Org1 · University</h2><p>Academic institution responsible for issuing and managing certificates.</p><div className="org-meta"><div><span>MSP ID</span><strong>Org1MSP</strong></div><div><span>Peer node</span><strong>peer0.org1.example.com</strong></div><div><span>Role</span><strong>Issuer / Administrator</strong></div></div><button className={`btn ${org==='Org1'?'btn-primary':'btn-secondary'} btn-wide`} onClick={()=>{setOrg('Org1');notify('Switched to Org1 · University.')}}>{org==='Org1'?'Current organization':'Switch to Org1'}</button></div>
    <div className={`panel org-card ${org==='Org2'?'org-selected':''}`}><div className="org-card-top"><div className="org-large-icon green-org"><Building2 size={25}/></div><span className="online-tag"><span className="live-dot"/> Connected</span></div><div className="org-type">ORGANIZATION 02</div><h2>Org2 · Employer</h2><p>External employer or institution that consults and verifies credentials.</p><div className="org-meta"><div><span>MSP ID</span><strong>Org2MSP</strong></div><div><span>Peer node</span><strong>peer0.org2.example.com</strong></div><div><span>Role</span><strong>Verifier / Reader</strong></div></div><button className={`btn ${org==='Org2'?'btn-primary':'btn-secondary'} btn-wide`} onClick={()=>{setOrg('Org2');notify('Switched to Org2 · Employer.')}}>{org==='Org2'?'Current organization':'Switch to Org2'}</button></div></div>
    <section className="panel channel-panel"><div className="channel-icon"><ShieldCheck size={22}/></div><div><h3>Shared channel: mychannel</h3><p>Both organizations are members of the same channel and can access the shared certificate ledger, subject to their permissions.</p></div><span className="channel-tag">ACTIVE · DEMO</span></section>
    <div className="demo-warning"><CircleHelp size={17}/><span><strong>Simulation notice:</strong> Organization switching changes the demo context only. The frontend currently uses local browser data; real Fabric identity and endorsement policies must be connected in the backend.</span></div>
  </>
}
function CertificateDetail({cert,org,onClose,onRevoke,onCopy}) {
  return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div className="detail-modal"><div className="modal-head"><div><div className="eyebrow">CERTIFICATE RECORD</div><h2>Credential details</h2></div><button className="icon-button" onClick={onClose}><X size={19}/></button></div><div className="detail-status-row"><div className="detail-document"><GraduationCap size={26}/></div><div><strong>{cert.degree}</strong><span>{cert.field}</span></div><StatusBadge status={cert.status}/></div><div className="detail-grid">{[['Certificate ID',cert.id],['Student name',cert.studentName],['Institution',cert.university],['Graduation year',cert.year],['Issue date',cert.issueDate],['Issued by',cert.issuedBy],['Transaction ID',cert.txId]].map(([k,v])=><div key={k}><span>{k}</span><strong>{v||'—'} {k==='Certificate ID'&&<button className="inline-icon" onClick={()=>onCopy(v)}><Copy size={13}/></button>}</strong></div>)}</div>{cert.notes&&<div className="detail-notes"><span>Notes</span><p>{cert.notes}</p></div>}<div className="ledger-proof"><ShieldCheck size={17}/><div><strong>Ledger record</strong><span>Demo transaction reference: {cert.txId}</span></div><span className="proof-tag">RECORDED</span></div><div className="modal-actions"><button className="btn btn-secondary" onClick={onClose}>Close</button>{cert.status==='Valid'&&<button className="btn btn-danger" disabled={org!=='Org1'} onClick={()=>onRevoke(cert)}><Ban size={16}/> Revoke certificate</button>}</div>{org!=='Org1'&&cert.status==='Valid'&&<p className="permission-hint">Switch to Org1 · University to revoke this certificate.</p>}</div></div>
}
export default App