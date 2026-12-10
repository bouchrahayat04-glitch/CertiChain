import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function Login() {
  const { login, loading } = useAuth(); const [username,setUsername]=useState(''); const [password,setPassword]=useState(''); const [error,setError]=useState('');
  const submit=async e=>{e.preventDefault();setError('');try{await login(username,password)}catch{setError('Invalid username or password. Please try again.')}};
  return <div className="app-shell" style={{display:'grid',placeItems:'center',padding:24}}><section className="panel" style={{width:'min(440px,100%)',padding:32}}><div className="brand" style={{marginBottom:28}}><div className="brand-mark"><ShieldCheck size={23}/></div><div><div className="brand-name">CertiChain</div><div className="brand-sub">TRUSTED CREDENTIALS</div></div></div><div className="eyebrow">SECURE ACCESS</div><h1 style={{margin:'8px 0'}}>Sign in</h1><p>Access the certificate ledger using your organization account.</p>{error&&<div className="demo-warning" role="alert">{error}</div>}<form onSubmit={submit} className="issue-form"><label className="field"><span>Username</span><input autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} required/></label><label className="field"><span>Password</span><input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button className="btn btn-primary btn-wide" disabled={loading}>{loading?'Signing in…':'Sign in'}</button></form></section></div>
}
export default Login;
