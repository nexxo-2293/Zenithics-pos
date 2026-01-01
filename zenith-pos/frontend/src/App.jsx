import React, { useState, useEffect } from 'react';
import io from 'socket.io-client';

// --- THEME CONFIGURATION ---
const theme = {
    primary: '#4f46e5',      // Indigo
    primaryDark: '#4338ca',
    secondary: '#64748b',    // Slate
    success: '#10b981',      // Emerald
    danger: '#ef4444',       // Red
    warning: '#f59e0b',      // Amber
    background: '#f1f5f9',   // Light Gray BG
    surface: '#ffffff',      // White
    textMain: '#1e293b',     // Dark Slate
    textLight: '#64748b',    // Light Slate
    border: '#e2e8f0'
};

const styles = {
    // LAYOUT
    container: { display: 'grid', gridTemplateColumns: '90px 1fr 380px', height: '100vh', width: '100vw', fontFamily: "'Inter', system-ui, sans-serif", backgroundColor: theme.background, color: theme.textMain },
    sidebar: { backgroundColor: '#1e1b4b', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '20px 0', zIndex: 10, boxShadow: '4px 0 10px rgba(0,0,0,0.1)' },
    mainWrapper: { display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' },
    topBar: { height: '60px', backgroundColor: theme.surface, borderBottom: `1px solid ${theme.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 25px', flexShrink: 0 },
    mainContent: { padding: '30px', overflowY: 'auto', flex: 1 },

    // BILL PANEL
    billPanel: { backgroundColor: theme.surface, borderLeft: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', height: '100vh', boxShadow: '-5px 0 15px rgba(0,0,0,0.02)' },
    billHeader: { padding: '20px', borderBottom: `2px dashed ${theme.border}`, backgroundColor: '#f8fafc' },
    billList: { flex: 1, overflowY: 'auto', padding: '15px' },
    billItem: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '12px 10px', borderBottom: `1px solid ${theme.border}`, marginBottom: '5px' },
    billTotalSection: { padding: '25px', backgroundColor: '#f8fafc', borderTop: `1px solid ${theme.border}` },

    // COMPONENTS
    navItem: { width: '55px', height: '55px', borderRadius: '16px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', marginBottom: '15px', cursor: 'pointer', transition: 'all 0.2s', color: '#94a3b8', fontSize: '22px' },
    navItemActive: { backgroundColor: theme.primary, color: 'white', boxShadow: '0 4px 12px rgba(79, 70, 229, 0.4)' },
    
    card: { backgroundColor: theme.surface, borderRadius: '16px', padding: '20px', boxShadow: '0 2px 5px rgba(0,0,0,0.05)', border: `1px solid ${theme.border}`, cursor: 'pointer', transition: 'transform 0.1s', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '130px' },
    tableCard: { height: '140px', borderRadius: '16px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', cursor: 'pointer', boxShadow: '0 4px 6px rgba(0,0,0,0.1)', color: 'white', position: 'relative', overflow: 'hidden' },
    statCard: { backgroundColor: theme.surface, borderRadius: '16px', padding: '25px', boxShadow: '0 2px 5px rgba(0,0,0,0.05)', border: `1px solid ${theme.border}`, display:'flex', flexDirection:'column', justifyContent:'center', minHeight: '120px' },

    // INPUTS & BUTTONS
    btn: { width: '100%', padding: '14px', borderRadius: '12px', border: 'none', fontWeight: '600', fontSize: '15px', cursor: 'pointer', color: 'white', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', transition: 'filter 0.2s' },
    input: { padding: '12px 15px', border: `1px solid ${theme.border}`, borderRadius: '10px', fontSize: '14px', outline: 'none', width: '100%', boxSizing: 'border-box' },
    
    // UTILS
    grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '20px' },
    badge: { padding: '4px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase' },
    
    // MODAL
    overlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(3px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 100 },
    modal: { backgroundColor: 'white', padding: '30px', borderRadius: '24px', width: '400px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', textAlign: 'center' },
    loginWrapper: { height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', background: theme.background }

};

// --- HELPER COMPONENT: Lock Screen ---
const LockScreen = ({ hotelName }) => {
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState('');

    const handleSync = async () => {
        setLoading(true);
        setMessage("Connecting...");
        try {
            const res = await window.posApi.invoke('sync-license');
            if(res.success) {
                setMessage(`✅ Valid until ${new Date(res.newExpiry).toLocaleDateString()}`);
                setTimeout(() => window.location.reload(), 1500);
            } else {
                setMessage("❌ License Expired");
            }
        } catch (e) { setMessage("❌ Error: " + e.message); } 
        finally { setLoading(false); }
    };

    return (
        <div style={{height:'100vh', display:'flex', flexDirection:'column', justifyContent:'center', alignItems:'center', background:'#7f1d1d', color:'white', fontFamily:'sans-serif'}}>
            <div style={{fontSize:'60px', background:'rgba(255,255,255,0.1)', padding:'30px', borderRadius:'50%', marginBottom:'20px'}}>🔒</div>
            <h1 style={{margin:0}}>License Expired</h1>
            <p style={{opacity:0.8}}>{hotelName}</p>
            {message && <div style={{marginTop:'20px', fontWeight:'bold', padding:'10px', background:'rgba(0,0,0,0.3)', borderRadius:'8px'}}>{message}</div>}
            <button onClick={handleSync} disabled={loading} style={{marginTop:'30px', padding:'12px 30px', borderRadius:'50px', border:'none', fontWeight:'bold', cursor:'pointer'}}>
                {loading ? "Syncing..." : "Refresh License"}
            </button>
        </div>
    );
};

// --- HELPER COMPONENT: Login Screen ---
const LoginScreen = ({ hotelName, onLogin, onDeactivate }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const handleLogin = async () => {
        const res = await window.posApi.invoke('login-user', { username, password });
        if (res.success) onLogin(res.user);
        else setError(res.error);
    };

    return (
        <div style={styles.loginWrapper}>
            <div style={{background:'white', padding:'40px', borderRadius:'24px', width:'350px', boxShadow:'0 10px 25px rgba(0,0,0,0.05)', textAlign:'center'}}>
                <div style={{color: theme.primary, fontWeight:'900', letterSpacing:'1px', marginBottom:'20px'}}>ZENITHICS POS</div>
                <h2 style={{margin:'0 0 20px 0', color:'#333'}}>Staff Login</h2>
                {error && <div style={{color:'red', fontSize:'13px', marginBottom:'10px'}}>{error}</div>}
                <div style={{display:'flex', flexDirection:'column', gap:'15px'}}>
                    <input style={styles.input} placeholder="User ID" value={username} onChange={e => setUsername(e.target.value)} />
                    <input style={styles.input} type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />
                    <button style={{...styles.btn, backgroundColor: theme.primary}} onClick={handleLogin}>Login</button>
                </div>
                
                <div style={{marginTop:'20px', display:'flex', justifyContent:'space-between', fontSize:'12px', color:'#94a3b8'}}>
                     <span onClick={() => alert("Please contact your Manager to reset password.")} style={{cursor:'pointer', textDecoration:'underline'}}>Forgot Password?</span>
                     <span onClick={() => { if(confirm("Deactivate License?")) onDeactivate(); }} style={{cursor:'pointer', textDecoration:'underline'}}>Reset License</span>
                </div>
            </div>
        </div>
    );
};

// --- HELPER COMPONENT: Change Password ---
const ChangePasswordModal = ({ userId, onComplete }) => {
    const [newPass, setNewPass] = useState('');
    const handleSubmit = async () => {
        if(newPass.length < 4) return alert("Password too short");
        await window.posApi.invoke('change-password', { userId, newPassword: newPass });
        alert("Password Set! Please Login again.");
        onComplete();
    };
    return (
        <div style={styles.overlay}>
            <div style={styles.modal}>
                <h2>⚠️ Security Update</h2>
                <p>Set a new password for your first login.</p>
                <input style={{...styles.input, marginBottom:'15px'}} type="password" placeholder="New Password" value={newPass} onChange={e => setNewPass(e.target.value)} />
                <button style={{...styles.btn, backgroundColor: theme.primary}} onClick={handleSubmit}>Set Password</button>
            </div>
        </div>
    );
};

// --- NEW COMPONENT: PROFILE VIEW ---
const ProfileView = ({ currentUser }) => {
    const [newPass, setNewPass] = useState('');
    const [managerPin, setManagerPin] = useState('');
    
    const handleUpdate = async () => {
        if(!newPass) return alert("Enter New Password");
        
        // STAFF LOGIC
        if(currentUser.role !== 'MANAGER') {
             if(!managerPin) return alert("Manager PIN is required for staff.");
             const approved = await window.posApi.invoke('db-verify-manager', managerPin);
             if(!approved) return alert("❌ Incorrect Manager PIN");
        }

        // NEW CODE (Paste this)
        if(currentUser.role === 'MANAGER') {
            // 1. Send Request to Main Process
            const res = await window.posApi.invoke('request-password-change', { 
                username: currentUser.username, 
                newPass 
            });

            if(res.success) {
                alert("✅ Request sent to Owner! \nOnce approved, your password will update automatically.");
                setNewPass('');
            } else {
                alert("❌ Request Failed: " + res.error);
            }
            return; // Stop here, don't run local update yet
        }

        // Update
        await window.posApi.invoke('change-password', { userId: currentUser.id, newPassword: newPass });
        alert("✅ Password Updated Successfully!");
        setNewPass(''); setManagerPin('');
    };

    return (
        <div style={{maxWidth:'600px', margin:'0 auto'}}>
             <div style={{...styles.card, display:'flex', alignItems:'center', gap:'20px', marginBottom:'20px', backgroundColor: theme.primary, color:'white', border:'none'}}>
                 <div style={{width:'80px', height:'80px', background:'rgba(255,255,255,0.2)', borderRadius:'50%', display:'flex', justifyContent:'center', alignItems:'center', fontSize:'35px'}}>
                     {currentUser.name.charAt(0)}
                 </div>
                 <div>
                     <h2 style={{margin:0, fontSize:'24px'}}>{currentUser.name}</h2>
                     <div style={{opacity:0.8, fontSize:'14px', marginTop:'5px'}}>{currentUser.role} • {currentUser.username}</div>
                 </div>
             </div>

             <div style={styles.card}>
                 <h3 style={{marginBottom:'20px', borderBottom:`1px solid ${theme.border}`, paddingBottom:'10px'}}>🔐 Security Settings</h3>
                 
                 <div style={{display:'flex', flexDirection:'column', gap:'15px'}}>
                     <div>
                         <label style={{fontSize:'12px', fontWeight:'bold', color: theme.textLight, marginBottom:'5px', display:'block'}}>NEW PASSWORD</label>
                         <input type="password" style={styles.input} placeholder="Enter new password" value={newPass} onChange={e=>setNewPass(e.target.value)} />
                     </div>

                     {currentUser.role !== 'MANAGER' && (
                         <div style={{background:'#fffbeb', padding:'15px', borderRadius:'10px', border:'1px solid #fcd34d'}}>
                             <label style={{fontSize:'12px', fontWeight:'bold', color:'#b45309', marginBottom:'5px', display:'block'}}>MANAGER APPROVAL REQUIRED</label>
                             <input type="password" style={{...styles.input, background:'white'}} placeholder="Enter Manager PIN" value={managerPin} onChange={e=>setManagerPin(e.target.value)} />
                         </div>
                     )}

                     <button style={{...styles.btn, backgroundColor: theme.primary, marginTop:'10px'}} onClick={handleUpdate}>
                         Update Password
                     </button>
                 </div>
             </div>
        </div>
    );
};

// --- HELPER COMPONENT: Manager Panels ---
const ManagerPanel = ({ onClose }) => {
    const [employees, setEmployees] = useState([]);
    const [newName, setNewName] = useState('');
    const [newRole, setNewRole] = useState('STAFF');

    useEffect(() => { loadEmployees(); }, []);
    const loadEmployees = async () => { const list = await window.posApi.invoke('get-employees'); setEmployees(list); };
    const handleAdd = async () => {
        if(!newName) return;
        const res = await window.posApi.invoke('add-employee', { name: newName, role: newRole });
        alert(`User Created!\nID: ${res.username}\nTemp Pass: ${res.tempPass}`);
        setNewName(''); loadEmployees();
    };
    const handleDelete = async (id) => { if(confirm("Delete user?")) { await window.posApi.invoke('delete-employee', id); loadEmployees(); }};

    return (
        <div style={{backgroundColor:'white', padding:'25px', borderRadius:'16px', height:'100%', overflowY:'auto'}}>
            <div style={{display:'flex', justifyContent:'space-between', marginBottom:'20px'}}>
                <h2>👥 Staff Manager</h2>
                <button onClick={onClose} style={{border:'1px solid #ddd', background:'white', padding:'5px 15px', borderRadius:'8px', cursor:'pointer'}}>Close</button>
            </div>
            <div style={{display:'flex', gap:'10px', marginBottom:'20px', padding:'15px', background:'#f8fafc', borderRadius:'12px'}}>
                <input style={{...styles.input, flex:2}} placeholder="Name" value={newName} onChange={e => setNewName(e.target.value)} />
                <select style={{...styles.input, flex:1}} value={newRole} onChange={e => setNewRole(e.target.value)}>
                    <option value="STAFF">Staff</option><option value="WAITER">Waiter</option><option value="MANAGER">Manager</option>
                </select>
                <button style={{...styles.btn, width:'auto', backgroundColor:theme.success}} onClick={handleAdd}>Add</button>
            </div>
            <table style={{width:'100%', borderCollapse:'collapse'}}>
                <thead><tr style={{textAlign:'left', color:'#888', borderBottom:'1px solid #eee'}}><th style={{padding:'10px'}}>ID</th><th>Name</th><th>Role</th><th>Action</th></tr></thead>
                <tbody>
                    {employees.map(e => (
                        <tr key={e.id} style={{borderBottom:'1px solid #f1f1f1'}}>
                            <td style={{padding:'12px', fontWeight:'bold'}}>{e.username}</td><td>{e.name}</td><td>{e.role}</td>
                            <td>{e.role !== 'MANAGER' && <button style={{color:'red', border:'none', background:'none', cursor:'pointer'}} onClick={() => handleDelete(e.id)}>Delete</button>}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};
// --- FIXED EXPENSE PANEL (With Date Picker) ---
const ExpensePanel = ({ currentUser }) => {
    const [expenses, setExpenses] = useState([]);
    // Initialize with YYYY-MM-DD
    const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
    const [form, setForm] = useState({ description: '', amount: '', category: 'Inventory' });

    useEffect(() => { load(); }, [date]);

    const load = async () => { 
        console.log("Loading expenses for:", date);
        const res = await window.posApi.invoke('get-expenses', date);
        setExpenses(res.expenses || []);
    };

    const add = async () => {
        if(!form.description || !form.amount) return alert("Enter details");
        
        // Create a timestamp that starts with the selected date
        const timePart = new Date().toLocaleTimeString('en-GB'); // HH:MM:SS
        const fullDateTime = `${date} ${timePart}`;

        await window.posApi.invoke('add-expense', { 
            ...form, 
            amount: parseFloat(form.amount), 
            addedBy: currentUser.name, 
            date: fullDateTime 
        });
        setForm({description:'', amount:'', category:'Inventory'}); 
        load();
    };

    const del = async (id) => { 
        if(confirm("Delete?")) { await window.posApi.invoke('delete-expense', id); load(); }
    };

    const total = expenses.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);

    return (
        <div style={{maxWidth:'800px', margin:'0 auto', display:'flex', flexDirection:'column', height:'100%'}}>
            <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'20px'}}>
                <div style={{display:'flex', alignItems:'center', gap:'15px'}}>
                    <h2 style={{margin:0, color: theme.textMain}}>Daily Expenses</h2>
                    {/* DATE PICKER */}
                    <input 
                        type="date" 
                        value={date} 
                        onChange={e => setDate(e.target.value)}
                        style={{padding:'8px 12px', borderRadius:'8px', border:`1px solid ${theme.border}`, fontSize:'16px', fontWeight:'bold', cursor:'pointer'}} 
                    />
                </div>
                <div style={{background:'#fffbeb', color:'#b45309', padding:'8px 20px', borderRadius:'20px', fontWeight:'bold'}}>
                    Total: ₹{total}
                </div>
            </div>

            <div style={{display:'flex', gap:'10px', background:'white', padding:'20px', borderRadius:'16px', marginBottom:'20px', boxShadow:'0 2px 5px rgba(0,0,0,0.05)'}}>
                <input style={{...styles.input, flex: 2}} placeholder="Description" value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
                <input style={{...styles.input, width:'120px'}} type="number" placeholder="Amount" value={form.amount} onChange={e => setForm({...form, amount: e.target.value})} />
                <select style={styles.input} value={form.category} onChange={e => setForm({...form, category: e.target.value})}>
                    <option>Inventory</option><option>Maintenance</option><option>Salary</option><option>Misc</option>
                </select>
                <button style={{...styles.btn, width:'auto', backgroundColor: theme.warning}} onClick={add}>+ Add</button>
            </div>

            <div style={{flex:1, overflowY:'auto', background:'white', borderRadius:'16px', border: `1px solid ${theme.border}`}}>
                {expenses.length === 0 && <div style={{padding:'40px', textAlign:'center', color:'#94a3b8'}}>No expenses found for {date}</div>}
                {expenses.map(exp => (
                    <div key={exp.id} style={{padding:'15px 20px', borderBottom:'1px solid #eee', display:'flex', justifyContent:'space-between', alignItems:'center'}}>
                        <div>
                            <div style={{fontWeight:'600', color:'#333'}}>{exp.description}</div>
                            <div style={{fontSize:'12px', color:'#888', marginTop:'4px'}}>
                                {exp.category} • {exp.added_by} • {new Date(exp.date).toLocaleTimeString()}
                            </div>
                        </div>
                        <div style={{display:'flex', alignItems:'center', gap:'15px'}}>
                            <span style={{fontWeight:'bold', color: theme.danger}}>-₹{exp.amount}</span>
                            <button onClick={() => del(exp.id)} style={{border:'none', background:'#fee2e2', borderRadius:'6px', width:'25px', height:'25px', cursor:'pointer', color: theme.danger}}>✕</button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
// --- NEW COMPONENT: DASHBOARD VIEW (With Date Picker) ---
const DashboardView = () => {
    const [data, setData] = useState(null);
    const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

    useEffect(() => { 
        const loadStats = async () => {
            const res = await window.posApi.invoke('get-daily-report', date);
            setData(res);
        }; 
        loadStats(); 
    }, [date]);

    if(!data) return <div style={{padding:'40px', textAlign:'center'}}>Loading Report...</div>;

    return (
        <div style={{display:'flex', flexDirection:'column', height:'100%', gap:'25px'}}>
            <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
                <h2 style={{margin:0}}>📈 Sales Report</h2>
                {/* DATE PICKER */}
                <input 
                    type="date" 
                    value={date} 
                    onChange={e => setDate(e.target.value)} 
                    style={{padding:'10px', borderRadius:'10px', border:`1px solid ${theme.border}`, fontSize:'16px', fontWeight:'bold', cursor:'pointer'}}
                />
            </div>
            
            <div style={styles.grid}>
                <div style={{...styles.statCard, borderLeft:`5px solid ${theme.primary}`}}>
                    <div style={{color:theme.textLight, fontSize:'13px', fontWeight:'bold'}}>TOTAL SALES</div>
                    <div style={{fontSize:'36px', fontWeight:'800', color:theme.primary}}>₹{data.sales}</div>
                </div>
                <div style={{...styles.statCard, borderLeft:`5px solid ${theme.danger}`}}>
                    <div style={{color:theme.textLight, fontSize:'13px', fontWeight:'bold'}}>EXPENSES</div>
                    <div style={{fontSize:'36px', fontWeight:'800', color:theme.danger}}>₹{data.expenses}</div>
                </div>
                <div style={{...styles.statCard, borderLeft:`5px solid ${theme.success}`}}>
                    <div style={{color:theme.textLight, fontSize:'13px', fontWeight:'bold'}}>NET PROFIT</div>
                    <div style={{fontSize:'36px', fontWeight:'800', color:theme.success}}>₹{data.net}</div>
                </div>
            </div>

            <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:'20px', flex:1, minHeight:0}}>
                <div style={{background:'white', borderRadius:'16px', border:`1px solid ${theme.border}`, display:'flex', flexDirection:'column', overflow:'hidden'}}>
                    <div style={{padding:'15px', background:'#f8fafc', borderBottom:`1px solid ${theme.border}`, fontWeight:'bold', color:'#334155'}}>🛒 Recent Orders</div>
                    <div style={{flex:1, overflowY:'auto'}}>
                        <table style={{width:'100%', fontSize:'13px', borderCollapse:'collapse'}}>
                            <tbody>
                                {data.ordersList?.map((o, i) => (
                                    <tr key={i} style={{borderBottom:'1px solid #f1f5f9'}}>
                                        <td style={{padding:'10px'}}><b>{new Date(o.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</b></td>
                                        <td style={{padding:'10px'}}>{o.staff_name}</td>
                                        <td style={{padding:'10px', textAlign:'right', fontWeight:'bold'}}>₹{o.total}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div style={{background:'white', borderRadius:'16px', border:`1px solid ${theme.border}`, display:'flex', flexDirection:'column', overflow:'hidden'}}>
                    <div style={{padding:'15px', background:'#f8fafc', borderBottom:`1px solid ${theme.border}`, fontWeight:'bold', color:'#334155'}}>💸 Expenses</div>
                    <div style={{flex:1, overflowY:'auto'}}>
                        <table style={{width:'100%', fontSize:'13px', borderCollapse:'collapse'}}>
                            <tbody>
                                {data.expensesList?.map((e, i) => (
                                    <tr key={i} style={{borderBottom:'1px solid #f1f5f9'}}>
                                        <td style={{padding:'10px'}}>{e.description}</td>
                                        <td style={{padding:'10px', textAlign:'right', color:theme.danger, fontWeight:'bold'}}>-₹{e.amount}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

// --- MAIN APP COMPONENT ---
function App() {
  const [view, setView] = useState('TABLES'); 
  const [tables, setTables] = useState([]);
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]); 
  const [activeTable, setActiveTable] = useState(null); 
  const [dashboardData, setDashboardData] = useState(null);
  const [drafts, setDrafts] = useState({}); 

  // Logic State
  const [showQr, setShowQr] = useState(false);
  const [qrData, setQrData] = useState(null); 
  const [newItem, setNewItem] = useState({ name: '', price: '', category: 'General' });
  const [newTableName, setNewTableName] = useState('');

  // Auth State
  const [isLocked, setIsLocked] = useState(false); 
  const [isLicensed, setIsLicensed] = useState(false);
  const [hotelInfo, setHotelInfo] = useState({ name: '' });
  const [currentUser, setCurrentUser] = useState(null);
  const [activationData, setActivationData] = useState({ id: '', pass: '' });
  const [isLoading, setIsLoading] = useState(true);

  // --- INITIALIZATION ---
  useEffect(() => {
    if (window.posApi) {
        window.posApi.invoke('get-products').then(data => {
            const valid = data.filter(p => p.name && p.price);
            setProducts(valid);
        });
        refreshTables();
        checkLicense();

        window.posApi.invoke('get-network-config').then(config => {
            const socket = io(`http://${config.masterIp || 'localhost'}:3001`);
            socket.on('table-update', refreshTables);
            return () => socket.disconnect();
        });
        window.importItem = async (name, category, image) => {
          const price = prompt(`Set price for ${name}:`, "0");
          if(!price) return;
          await window.posApi.invoke('add-product', { name, category, image, price: parseFloat(price) });
          window.posApi.invoke('get-products').then(data => setProducts(data.filter(p=>p.name && p.price)));
          alert("Added!");
      };
    }
  }, []);

  const checkLicense = async () => {
    const res = await window.posApi.invoke('check-license');
    if(res.success) {
        setIsLicensed(true);
        setHotelInfo({ name: res.hotelName });
    } else if (res.error === "TRIAL_EXPIRED") {
        setIsLocked(true);
        setHotelInfo({ name: res.hotelName });
    }
    setIsLoading(false);
  };

  const refreshTables = async () => {
      if(window.posApi) {
          const t = await window.posApi.invoke('get-tables');
          setTables(t);
      }
  };

  // --- ACTIONS ---
  const handleActivation = async () => {
    if(!activationData.id || !activationData.pass) return alert("Enter details");
    const res = await window.posApi.invoke('activate-app', { hotelId: activationData.id, password: activationData.pass });
    if(res.success) {
        alert(`✅ Activated!\nManager ID: ${res.managerId}\nPassword: ${res.managerPin}`);
        checkLicense(); 
    } else alert("Failed: " + res.error);
  };

  const handleDeactivate = async () => {
      await window.posApi.invoke('deactivate-app');
      setIsLicensed(false); setCurrentUser(null); setHotelInfo({ name: '' });
  };

  const handleTableClick = async (table) => {
    // 1. Save previous context if valid (e.g. switching from Table A directly to Table B)
    if(activeTable && activeTable.id !== table.id) {
        const newItems = cart.filter(i => !i.isSynced);
        setDrafts(prev => ({ ...prev, [activeTable.id]: newItems }));
    }

    setActiveTable(table);
    
    // 2. Load Data for the NEW table
    if(table.status === 'OCCUPIED' && table.current_order_id) {
        try {
            const res = await window.posApi.invoke('get-table-order', table.current_order_id);
            const sentItems = res.success ? res.items.map(i => ({...i, isSynced: true})) : [];
            const localDrafts = drafts[table.id] || [];
            
            // Combine Server Items + Local Drafts
            setCart([...sentItems, ...localDrafts]);
        } catch(e) {
            setCart([]);
        }
    } else {
        // Table is empty, load just drafts or empty array
        setCart(drafts[table.id] || []);
    }
    
    setView('MENU'); 
  };

  const handleBackToFloor = () => {
    if(activeTable) {
        const newItemsOnly = cart.filter(item => !item.isSynced);
        setDrafts(prev => ({ ...prev, [activeTable.id]: newItemsOnly }));
    }
    // 2. Reset View State
    setCart([]); // <--- IMPORTANT: Clear the visual cart
    setActiveTable(null);
    setView('TABLES');
  };

  const addToCart = (product) => { setCart([...cart, { ...product, isSynced: false }]); };
  const removeFromCart = (index) => {
    const item = cart[index];
    if(item.isSynced) return alert("Cannot delete synced item! Void instead.");
    const newCart = [...cart]; newCart.splice(index, 1); setCart(newCart);
  };

  const handleSendToKitchen = async () => {
    const newItems = cart.filter(item => !item.isSynced);
    if(newItems.length === 0) return alert("No new items!");
    
    // Calculate total of NEW items only (Backend handles the grand total)
    const totalNew = newItems.reduce((a, b) => a + b.price, 0);
    
    // Get ID from state (handle potential nulls)
    const existingOrderId = (activeTable && activeTable.status === 'OCCUPIED') ? activeTable.current_order_id : null;

    const order = await window.posApi.invoke('create-order', { 
        total: totalNew, 
        paymentMethod: 'KOT', 
        items: newItems, 
        existingOrderId: existingOrderId, 
        staffId: currentUser.username, 
        staffName: currentUser.name 
    });

    const finalOrderId = order.orderId;

    // --- CRITICAL FIX START ---
    // Manually update the local 'activeTable' state so the NEXT click knows the ID
    const updatedTable = { 
        ...activeTable, 
        status: 'OCCUPIED', 
        current_order_id: finalOrderId 
    };
    setActiveTable(updatedTable);
    // --- CRITICAL FIX END ---

    // Update DB status
    if (window.posApi) {
        await window.posApi.invoke('update-table', { tableId: activeTable.id, status: 'OCCUPIED', orderId: finalOrderId });
    }

    // Print
    await window.posApi.invoke('print-receipt', { items: newItems, total: totalNew, orderId: finalOrderId, token: order.tokenNumber, method: 'KOT', printCustomerCopy: false });
    
    // Clear Drafts & Refresh Floor
    setDrafts(prev => { const n = { ...prev }; delete n[activeTable.id]; return n; });
    await refreshTables(); 
    
    // Fetch EVERYTHING (Old + New items) to update the Cart UI
    const res = await window.posApi.invoke('get-table-order', finalOrderId);
    if(res.success) {
        const sentItems = res.items.map(i => ({...i, isSynced: true}));
        setCart(sentItems);
    }
    
    alert(`Sent to Kitchen! KOT #${order.tokenNumber}`);
  };

  const handleTablePay = async (method) => {
      // Calculate Total from the CART (which now correctly holds all items)
      const total = cart.reduce((a, b) => a + b.price, 0);
      
      if(total === 0) return alert("Total is 0. Add items first.");

      // Use the ID from our updated state
      const orderId = activeTable ? activeTable.current_order_id : null;

      if(method === 'UPI') {
          const qr = await window.posApi.invoke('generate-qr', { amount: total, orderId: orderId });
          if(qr.success) {
              setQrData({ 
                  imageUrl: qr.imageUrl, 
                  orderId: orderId, 
                  token: 'PAY', 
                  isTableSettle: true 
              });
              setShowQr(true);
          } else {
              alert("QR Error");
          }
      } else {
          // Cash Settle
          await finalizeTableSettle(orderId, 'PAY', method);
      }
  };

  const finalizeTableSettle = async (orderId, tokenNumber, method) => {
      await window.posApi.invoke('print-receipt', { items: cart, total: cart.reduce((a,b)=>a+b.price,0), orderId, token: tokenNumber, method, printCustomerCopy: true });
      await window.posApi.invoke('update-table', { tableId: activeTable.id, status: 'EMPTY', orderId: null });
      setDrafts(prev => { const n = { ...prev }; delete n[activeTable.id]; return n; });
      await refreshTables();
      setCart([]); setShowQr(false); setActiveTable(null); setView('TABLES');
      alert(`Table Cleared! Payment: ${method}`);
  };

  const handleQuickPay = async (method) => {
    if(cart.length === 0) return alert("Empty Cart");
    const total = cart.reduce((a, b) => a + b.price, 0);
    const order = await window.posApi.invoke('create-order', { total, paymentMethod: method, items: cart, staffId: currentUser.username, staffName: currentUser.name });
    
    if(method === 'UPI') {
        const qr = await window.posApi.invoke('generate-qr', { amount: total, orderId: order.orderId });
        if(qr.success) {
            setQrData({ imageUrl: qr.imageUrl, orderId: order.orderId, token: order.tokenNumber, isTableSettle: false });
            setShowQr(true);
        }
    } else {
        await window.posApi.invoke('print-receipt', { items: cart, total, orderId: order.orderId, token: order.tokenNumber, method, printCustomerCopy: true });
        setCart([]); setShowQr(false); alert(`Paid! Token #${order.tokenNumber}`);
    }
  };

  const handleAddItem = async () => {
    if (!newItem.name || !newItem.price) return;
    await window.posApi.invoke('add-product', { name: newItem.name, price: parseFloat(newItem.price), category: newItem.category });
    setNewItem({ name: '', price: '', category: 'General' });
    window.posApi.invoke('get-products').then(data => setProducts(data.filter(p=>p.name && p.price)));
  };
  const handleAddTable = async () => { if(!newTableName) return; await window.posApi.invoke('add-table', newTableName); setNewTableName(''); refreshTables(); };
  
  const loadDashboard = async () => { 
      const data = await window.posApi.invoke('get-daily-report'); 
      if(data) setDashboardData(data); 
  };
  
  const getTableColor = (status) => status === 'OCCUPIED' ? theme.danger : theme.success;

  // --- RENDER ---
  if (isLoading) return <div style={styles.loginWrapper}><h1>Starting...</h1></div>;
  if (isLocked) return <LockScreen hotelName={hotelInfo.name} />;

  if (!isLicensed) {
      return (
          <div style={{height:'100vh', display:'flex', justifyContent:'center', alignItems:'center', background:'#f3f4f6'}}>
              <div style={styles.modal}>
                  <h1 style={{color: theme.primary}}>Activation</h1>
                  <input style={{...styles.input, marginBottom:'10px'}} placeholder="Hotel ID" value={activationData.id} onChange={e => setActivationData({...activationData, id: e.target.value})} />
                  <input style={{...styles.input, marginBottom:'10px'}} type="password" placeholder="Key" value={activationData.pass} onChange={e => setActivationData({...activationData, pass: e.target.value})} />
                  <button style={{...styles.btn, backgroundColor: theme.primary}} onClick={handleActivation}>Activate</button>
              </div>
          </div>
      );
  }

  if (!currentUser) return <LoginScreen hotelName={hotelInfo.name} onLogin={setCurrentUser} onDeactivate={handleDeactivate} />;
  if (currentUser.isFirstLogin) return <ChangePasswordModal userId={currentUser.id} onComplete={() => setCurrentUser(null)} />;

  if (view === 'MANAGER_PANEL') return (
      <div style={styles.container}>
          <div style={styles.sidebar}>
              <div style={styles.navItem} onClick={() => setView('TABLES')}>⬅️</div>
          </div>
          <div style={{gridColumn:'2 / -1', padding:'30px', background:'#f3f4f6'}}>
            <ManagerPanel onClose={() => setView('MANAGER')} />
          </div>
      </div>
  );

  return (
    <div style={styles.container}>
      
      {/* 1. SIDEBAR */}
      <div style={styles.sidebar}>
        <div title="Floor" style={{...styles.navItem, ...(view === 'TABLES' ? styles.navItemActive : {})}} onClick={handleBackToFloor}>🪑<span style={{fontSize:'10px'}}>Floor</span></div>
        <div 
            title="Counter Order" 
            style={{...styles.navItem, ...(view === 'MENU' && !activeTable ? styles.navItemActive : {})}} 
            onClick={() => { 
                // 1. Save current table draft if we are leaving a table
                if(activeTable) {
                    const newItems = cart.filter(i => !i.isSynced);
                    setDrafts(prev => ({ ...prev, [activeTable.id]: newItems }));
                }
                // 2. Clear state for Counter
                setActiveTable(null); 
                setCart([]); // <--- IMPORTANT: WIPE CART
                setView('MENU'); 
            }}
        >
            🍔
        </div>
        {/* NEW: PROFILE TAB */}
        <div title="Profile" style={{...styles.navItem, ...(view === 'PROFILE' ? styles.navItemActive : {})}} onClick={() => setView('PROFILE')}>👤<span style={{fontSize:'10px'}}>User</span></div>
        
        {currentUser.role === 'MANAGER' && (
            <>
                <div style={{width:'40px', height:'1px', background:'rgba(255,255,255,0.1)', margin:'15px 0'}}></div>
                <div title="Expenses" style={{...styles.navItem, ...(view === 'EXPENSES' ? styles.navItemActive : {})}} onClick={() => setView('EXPENSES')}>💰<span style={{fontSize:'10px'}}>Exp</span></div>
                <div title="Admin" style={{...styles.navItem, ...(view === 'MANAGER' ? styles.navItemActive : {})}} onClick={() => setView('MANAGER')}>⚙️<span style={{fontSize:'10px'}}>Set</span></div>
                <div title="Report" style={{...styles.navItem, ...(view === 'DASHBOARD' ? styles.navItemActive : {})}} onClick={() => { setView('DASHBOARD'); loadDashboard(); }}>📈<span style={{fontSize:'10px'}}>Stats</span></div>
            </>
        )}
      </div>

      {/* 2. MAIN CONTENT WRAPPER */}
      <div style={styles.mainWrapper}>
          
          {/* TOP BAR */}
          <div style={styles.topBar}>
              <div style={{fontWeight:'bold', fontSize:'18px', color: theme.primary}}>{hotelInfo.name}</div>
              <div style={{display:'flex', alignItems:'center', gap:'20px'}}>
                  <div style={{textAlign:'right'}}>
                      <div style={{fontWeight:'600', fontSize:'14px'}}>{currentUser.name}</div>
                      <div style={{fontSize:'11px', color:'#888'}}>{currentUser.role}</div>
                  </div>
                  <button onClick={() => setCurrentUser(null)} style={{background:'#fee2e2', color:'red', border:'none', padding:'8px 15px', borderRadius:'8px', cursor:'pointer', fontWeight:'bold'}}>Logout</button>
              </div>
          </div>

          {/* DYNAMIC CONTENT */}
          <div style={styles.mainContent}>
            
            {/* VIEW TITLE */}
            <h1 style={{fontSize: '24px', margin:'0 0 25px 0', color:'#334155'}}>
                {view === 'TABLES' && 'Floor Plan'}
                {view === 'MENU' && (activeTable ? <span>Order for <span style={{color:theme.primary}}>{activeTable.name}</span></span> : 'Counter Order')}
                {view === 'MANAGER' && 'Settings'}
                {view === 'EXPENSES' && 'Daily Expenses'}
                {view === 'DASHBOARD' && 'Today\'s Report'}
                {view === 'PROFILE' && 'User Profile'}
            </h1>

            {/* --- VIEW: TABLES --- */}
            {view === 'TABLES' && (
                <div style={styles.grid}>
                    {tables.map(t => (
                        <div key={t.id} onClick={() => handleTableClick(t)} style={{...styles.tableCard, backgroundColor: getTableColor(t.status)}}>
                            <span style={{fontSize:'40px', marginBottom:'5px'}}>🍽️</span>
                            <span style={{fontSize:'18px', fontWeight:'600'}}>{t.name}</span>
                            <div style={{background:'rgba(0,0,0,0.2)', padding:'2px 8px', borderRadius:'6px', fontSize:'12px', marginTop:'5px'}}>{t.status}</div>
                        </div>
                    ))}
                </div>
            )}

            {/* --- VIEW: MENU --- */}
            {view === 'MENU' && (
                <div style={styles.grid}>
                    {products.map(p => (
                        <div key={p.id} style={styles.card} onClick={() => addToCart(p)}>
                            <div>
                                <div style={{fontWeight:'600', fontSize:'16px'}}>{p.name}</div>
                                <div style={{color:'#888', fontSize:'12px'}}>{p.category}</div>
                            </div>
                            <div style={{color: theme.primary, fontWeight:'bold', fontSize:'18px', display:'flex', justifyContent:'space-between', alignItems:'center'}}>
                                <span>₹{p.price}</span>
                                <span style={{background:'#e0e7ff', width:'30px', height:'30px', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center'}}>+</span>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* --- VIEW: PROFILE (NEW) --- */}
            {view === 'PROFILE' && <ProfileView currentUser={currentUser} />}

            {/* --- VIEW: MANAGER --- */}
            {/* --- VIEW: MANAGER --- */}
            {view === 'MANAGER' && (
                <div style={{height:'100%', display:'flex', flexDirection:'column'}}>
                    
                    {/* MANAGER NAVIGATION */}
                    <div style={{display:'flex', gap:'10px', marginBottom:'20px', borderBottom:`1px solid ${theme.border}`, paddingBottom:'10px'}}>
                        <button onClick={() => setView('MANAGER')} style={{...styles.btn, width:'auto', background:theme.primary}}>Dashboard</button>
                        <button onClick={() => setView('MANAGER_PANEL')} style={{...styles.btn, width:'auto', background:'#334155'}}>Staff</button>
                    </div>

                    <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:'25px', height:'100%', overflow:'hidden'}}>
                        
                        {/* LEFT COLUMN: LIBRARY & MENU */}
                        <div style={{overflowY:'auto', paddingRight:'10px'}}>
                            
                            {/* CLOUD LIBRARY */}
                            <div style={{...styles.card, background:'#f8fafc', border:`1px dashed ${theme.primary}`, marginBottom:'20px'}}>
                                <h3 style={{marginTop:0, display:'flex', alignItems:'center', gap:'10px'}}>
                                    ☁️ Global Food Library 
                                    <span style={{fontSize:'10px', background:theme.primary, color:'white', padding:'2px 6px', borderRadius:'4px'}}>ONLINE</span>
                                </h3>
                                <div style={{display:'flex', gap:'5px', marginBottom:'15px'}}>
                                    <input 
                                        style={styles.input} 
                                        placeholder="Search Item (e.g. Chicken)" 
                                        id="libSearch"
                                        onKeyDown={async (e) => {
                                            if(e.key === 'Enter') {
                                                try {
                                                    const res = await fetch(`http://localhost:8000/api/library/menu?search=${e.target.value}`);
                                                    const data = await res.json();
                                                    // Store in a temp state or alert for now if you don't want complex state management in one file
                                                    // For single file simplicity, we'll use a hack to show results
                                                    const list = document.getElementById('libResults');
                                                    list.innerHTML = data.map(i => `
                                                        <div style="display:flex; gap:10px; background:white; padding:8px; border-radius:8px; margin-bottom:5px; border:1px solid #e2e8f0; align-items:center;">
                                                            <img src="${i.image}" style="width:40px; height:40px; border-radius:6px; object-fit:cover;" />
                                                            <div style="flex:1; font-weight:bold; font-size:13px;">${i.name}</div>
                                                            <button onclick="window.importItem('${i.name}', '${i.category}', '${i.image}')" style="background:#10b981; color:white; border:none; padding:5px 10px; border-radius:5px; cursor:pointer;">Add</button>
                                                        </div>
                                                    `).join('');
                                                } catch(err) { alert("Cloud Error"); }
                                            }
                                        }}
                                    />
                                </div>
                                <div id="libResults"></div>
                            </div>

                            {/* MANUAL ADD */}
                            <div style={{...styles.card, marginBottom:'20px'}}>
                                <h3 style={{margin:'0 0 10px 0'}}>Add Custom Item</h3>
                                <div style={{display:'flex', gap:'5px'}}>
                                    <input style={{...styles.input, flex:2}} placeholder="Name" value={newItem.name} onChange={e => setNewItem({...newItem, name: e.target.value})} />
                                    <input style={{...styles.input, width:'80px'}} placeholder="Price" type="number" value={newItem.price} onChange={e => setNewItem({...newItem, price: e.target.value})} />
                                    <button style={{...styles.btn, width:'auto', background: theme.success}} onClick={handleAddItem}>Save</button>
                                </div>
                            </div>

                            {/* CURRENT MENU LIST */}
                            <div style={styles.card}>
                                <h3>📜 Current Menu</h3>
                                {products.map(p => (
                                    <div key={p.id} style={{padding:'8px', borderBottom:'1px solid #eee', display:'flex', justifyContent:'space-between', alignItems:'center'}}>
                                        <div style={{display:'flex', gap:'10px', alignItems:'center'}}>
                                            {p.image ? <img src={p.image} style={{width:'30px', height:'30px', borderRadius:'5px'}}/> : <span>🍔</span>}
                                            <span>{p.name}</span>
                                        </div>
                                        <div>
                                            <span style={{fontWeight:'bold', marginRight:'10px'}}>₹{p.price}</span>
                                            <button onClick={async () => {
                                                if(confirm("Delete item?")) {
                                                    await window.posApi.invoke('delete-product', p.id);
                                                    window.posApi.invoke('get-products').then(data => setProducts(data.filter(x=>x.name&&x.price)));
                                                }
                                            }} style={{color:'red', border:'none', background:'none', cursor:'pointer'}}>✕</button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* RIGHT COLUMN: TABLE MANAGER */}
                        <div style={{overflowY:'auto'}}>
                            <div style={{...styles.card, height:'100%'}}>
                                <h3 style={{margin:'0 0 15px 0'}}>🪑 Floor Management</h3>
                                <div style={{display:'flex', gap:'10px', marginBottom:'20px'}}>
                                    <input style={styles.input} placeholder="Table Name (e.g. T-10)" value={newTableName} onChange={e => setNewTableName(e.target.value)} />
                                    <button style={{...styles.btn, width:'auto', backgroundColor: theme.primary}} onClick={handleAddTable}>Add</button>
                                </div>

                                <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(100px, 1fr))', gap:'15px'}}>
                                    {tables.map(t => (
                                        <div key={t.id} style={{
                                            height:'100px', borderRadius:'12px', border:`1px solid ${theme.border}`,
                                            display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
                                            position:'relative', backgroundColor: t.status === 'OCCUPIED' ? '#fee2e2' : 'white'
                                        }}>
                                            <div style={{fontSize:'24px'}}>🪑</div>
                                            <div style={{fontWeight:'bold', color:'#334155'}}>{t.name}</div>
                                            
                                            {/* DELETE BUTTON */}
                                            <button 
                                                onClick={async () => {
                                                    if(confirm("⚠️ Delete Table? History for this session will be lost.")) {
                                                        await window.posApi.invoke('delete-table', t.id);
                                                        refreshTables();
                                                    }
                                                }}
                                                style={{
                                                    position:'absolute', top:'5px', right:'5px',
                                                    width:'20px', height:'20px', borderRadius:'50%',
                                                    background:'red', color:'white', border:'none',
                                                    fontSize:'10px', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center'
                                                }}
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                    </div>
                </div>
            )}

            {/* --- VIEW: EXPENSES --- */}
            {view === 'EXPENSES' && <ExpensePanel currentUser={currentUser} />}

            {/* --- VIEW: DASHBOARD (FIXED NaN ISSUE) --- */}
            {view === 'DASHBOARD' && <DashboardView />}
            

          </div>
      </div>

      {/* 3. BILL PANEL (RIGHT) */}
      <div style={styles.billPanel}>
          <div style={styles.billHeader}>
              <h3 style={{margin:0, color: theme.textMain}}>Order Details</h3>
              {activeTable && <div style={{color: theme.primary, fontSize:'13px', fontWeight:'bold'}}>Table: {activeTable.name}</div>}
          </div>
          
          <div style={styles.billList}>
              {cart.length === 0 && <div style={{textAlign:'center', marginTop:'50px', color:'#94a3b8'}}>Cart is empty</div>}
              
              {cart.map((item, i) => (
                  <div key={i} style={styles.billItem}>
                      <div>
                          <div style={{fontWeight:'600', color: item.isSynced ? '#94a3b8' : '#334155'}}>{item.name}</div>
                          <div style={{fontSize:'12px', color: item.isSynced ? '#94a3b8' : theme.primary}}>{item.isSynced ? 'Synced' : 'New'}</div>
                      </div>
                      <div style={{textAlign:'right'}}>
                          <div style={{fontWeight:'bold'}}>₹{item.price}</div>
                          {!item.isSynced && <button onClick={() => removeFromCart(i)} style={{color:'red', border:'none', background:'none', cursor:'pointer', fontSize:'12px'}}>Remove</button>}
                      </div>
                  </div>
              ))}
          </div>

          <div style={styles.billTotalSection}>
              <div style={{display:'flex', justifyContent:'space-between', fontSize:'20px', fontWeight:'800', marginBottom:'20px'}}>
                  <span>Total</span>
                  <span>₹{cart.reduce((a,b)=>a+b.price,0)}</span>
              </div>
              
              {activeTable ? (
                  <div style={{display:'flex', flexDirection:'column', gap:'10px'}}>
                      <button style={{...styles.btn, backgroundColor: theme.primary}} onClick={handleSendToKitchen}>
                          👨‍🍳 {cart.some(i => !i.isSynced) ? 'Send to Kitchen' : 'Kitchen Updated'}
                      </button>
                      
                      {activeTable.status === 'OCCUPIED' && (
                          <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:'10px'}}>
                              <button style={{...styles.btn, backgroundColor: '#334155'}} onClick={() => handleTablePay('CASH')}>💵 Cash</button>
                              <button style={{...styles.btn, backgroundColor: theme.success}} onClick={() => handleTablePay('UPI')}>📱 UPI</button>
                          </div>
                      )}
                  </div>
              ) : (
                  <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:'10px'}}>
                      <button style={{...styles.btn, backgroundColor: '#334155'}} onClick={() => handleQuickPay('CASH')}>💵 Pay Cash</button>
                      <button style={{...styles.btn, backgroundColor: theme.success}} onClick={() => handleQuickPay('UPI')}>📱 Pay UPI</button>
                  </div>
              )}
          </div>
      </div>

      {/* QR MODAL */}
      {showQr && qrData && (
        <div style={styles.overlay}>
            <div style={styles.modal}>
                <h2>Scan to Pay</h2>
                <img src={qrData.imageUrl} style={{width:'200px', margin:'15px 0'}} alt="QR" />
                <div style={{display:'flex', gap:'10px', justifyContent:'center'}}>
                    <button style={{...styles.btn, backgroundColor: theme.success}} 
                        onClick={() => {
                            if(qrData.isTableSettle) finalizeTableSettle(qrData.orderId, qrData.token, 'UPI');
                            else { 
                                window.posApi.invoke('print-receipt', { items: cart, total: cart.reduce((a,b)=>a+b.price,0), orderId: qrData.orderId, token: qrData.token, method: 'UPI', printCustomerCopy: true }); 
                                setCart([]); setShowQr(false); alert("Paid!"); 
                            }
                        }}>
                        ✅ Received
                    </button>
                    <button style={{...styles.btn, backgroundColor: theme.danger}} onClick={() => setShowQr(false)}>Cancel</button>
                </div>
            </div>
        </div>
      )}

    </div>
  );
}

export default App;