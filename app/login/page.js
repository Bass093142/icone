'use client'
import React, { useState, useEffect } from 'react'

// ==========================================
// 🛑 MOCK SUPABASE CLIENT (สำหรับการพรีวิวบนระบบ Canvas เท่านั้น)
// โปรดลบฟังก์ชัน createClient จำลองนี้ทิ้งทั้งหมด เมื่อนำโค้ดไปรันในโปรเจกต์จริงของคุณ
// ให้กลับไปใช้: import { createClient } from '@supabase/supabase-js'
// ==========================================
const createClient = () => {
  return {
    auth: {
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signInWithPassword: async () => ({ data: { user: { id: 'mock-id' } }, error: null }),
      signUp: async () => ({ data: { user: { id: 'mock-id' } }, error: null }),
      signOut: async () => ({ error: null })
    },
    from: () => ({
      select: () => ({ 
        eq: () => ({ single: async () => ({ data: { role: 'patient', first_name: 'ผู้ทดสอบ', last_name: 'ระบบ', title: 'นาย' }, error: null }) }),
        order: async () => ({ data: [], error: null }) 
      }),
      update: () => ({ eq: async () => ({ error: null }) })
    })
  }
}
// ==========================================

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder_key'
const supabase = createClient(supabaseUrl, supabaseAnonKey)

export default function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [globalLoading, setGlobalLoading] = useState(true)

  useEffect(() => {
    checkUserSession()
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN') checkUserSession()
      else if (event === 'SIGNED_OUT') {
        setSession(null)
        setProfile(null)
      }
    })
    return () => authListener.subscription.unsubscribe()
  }, [])

  const checkUserSession = async () => {
    setGlobalLoading(true)
    const { data: { session } } = await supabase.auth.getSession()
    setSession(session)
    if (session) {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', session.user.id).single()
      if (!error && data) setProfile(data)
    }
    setGlobalLoading(false)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
  }

  if (globalLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
          <div className="text-lg font-semibold text-blue-600">กำลังโหลดระบบ...</div>
        </div>
      </div>
    )
  }

  if (!session) {
    return <AuthPage supabase={supabase} mockLogin={() => {
      setSession({ user: { id: 'mock-id' } })
      setProfile({ role: 'patient', first_name: 'ผู้ทดสอบ', last_name: 'ระบบ', title: 'นาย' })
    }} />
  }

  if (profile?.role === 'admin') {
    return <AdminDashboard profile={profile} supabase={supabase} onLogout={handleLogout} />
  }

  return <UserDashboard profile={profile} onLogout={handleLogout} />
}

/* ==========================================
   คอมโพเนนต์: หน้าเข้าสู่ระบบ / สมัครสมาชิก (ดีไซน์ใหม่)
========================================== */
function AuthPage({ supabase, mockLogin }) {
  const [isLogin, setIsLogin] = useState(true)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })

  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

  const [regData, setRegData] = useState({
    email: '', password: '', title: 'นาย', first_name: '', last_name: '',
    gender: 'ชาย', phone_number: '', security_question: 'ชื่อสัตว์เลี้ยงตัวแรกของคุณคืออะไร?', security_answer: ''
  })

  const handleRegChange = (e) => {
    const { name, value } = e.target
    setRegData(prev => ({ ...prev, [name]: value }))
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true)
    setMessage({ type: '', text: '' })
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password: loginPassword })
      if (error) throw error
      if (mockLogin) mockLogin()
    } catch (err) {
      setMessage({ type: 'error', text: `อีเมลหรือรหัสผ่านไม่ถูกต้อง` })
      setLoading(false)
    }
  }

  const handleRegister = async (e) => {
    e.preventDefault()
    setLoading(true)
    setMessage({ type: '', text: '' })
    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({ email: regData.email, password: regData.password })
      if (authError) throw authError

      if (authData.user) {
        const { error: profileError } = await supabase.from('profiles').update({
          title: regData.title, first_name: regData.first_name, last_name: regData.last_name,
          gender: regData.gender, phone_number: regData.phone_number,
          security_question: regData.security_question, security_answer: regData.security_answer
        }).eq('id', authData.user.id)
        if (profileError) throw profileError
      }
      setMessage({ type: 'success', text: 'สมัครสมาชิกสำเร็จ! คุณสามารถเข้าสู่ระบบได้เลย' })
      setIsLogin(true)
    } catch (err) {
      setMessage({ type: 'error', text: `ข้อผิดพลาด: ${err.message}` })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100 p-4 sm:p-8 font-sans text-slate-800 relative overflow-hidden">
      
      {/* ของตกแต่งพื้นหลัง */}
      <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-blue-400/20 rounded-full blur-3xl"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-indigo-400/20 rounded-full blur-3xl"></div>

      <div className={`relative z-10 w-full bg-white/90 backdrop-blur-xl rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.08)] border border-white overflow-hidden transition-all duration-500 ease-in-out ${isLogin ? 'max-w-md' : 'max-w-3xl'}`}>
        
        {/* แถบด้านบนของฟอร์ม */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-8 text-center text-white">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/20 rounded-2xl backdrop-blur-sm mb-4 shadow-inner">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Smart Stick</h1>
          <p className="mt-2 text-blue-100 text-sm font-medium opacity-90">ระบบไม้เท้าติดตามตัวอัจฉริยะ</p>
        </div>

        <div className="p-8 sm:p-10">
          
          {/* ข้อความแจ้งเตือน */}
          {message.text && (
            <div className={`mb-6 p-4 rounded-xl text-sm font-medium flex items-center gap-3 transition-all ${message.type === 'error' ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'}`}>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
                {message.type === 'error' 
                  ? <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  : <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />}
              </svg>
              {message.text}
            </div>
          )}

          {isLogin ? (
            /* ==================================================================== */
            /*                            ฟอร์มเข้าสู่ระบบ                             */
            /* ==================================================================== */
            <form onSubmit={handleLogin} className="space-y-6">
              <h2 className="text-2xl font-bold text-slate-800 text-center mb-6">เข้าสู่ระบบ</h2>
              
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-slate-600 mb-2">อีเมล</label>
                  <input type="email" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} 
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-slate-700 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10" 
                    placeholder="name@example.com" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-600 mb-2">รหัสผ่าน</label>
                  <input type="password" required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} 
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-slate-700 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10" 
                    placeholder="••••••••" />
                </div>
              </div>

              <button type="submit" disabled={loading} 
                className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3.5 font-bold text-white shadow-lg shadow-blue-500/30 transition-all hover:scale-[1.02] hover:shadow-blue-500/40 disabled:scale-100 disabled:opacity-70">
                {loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
              </button>
            </form>
          ) : (
            /* ==================================================================== */
            /*                           ฟอร์มสมัครสมาชิก                             */
            /* ==================================================================== */
            <form onSubmit={handleRegister} className="space-y-6 animate-fadeIn">
              <h2 className="text-2xl font-bold text-slate-800 text-center mb-8">ลงทะเบียนผู้ใช้งานใหม่</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                
                {/* ข้อมูลบัญชี */}
                <div className="md:col-span-2">
                  <div className="flex items-center gap-2 mb-4 text-indigo-600 font-bold border-b border-slate-100 pb-2">
                    <span className="bg-indigo-100 w-6 h-6 rounded-full flex items-center justify-center text-xs">1</span> ข้อมูลบัญชี
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-600 mb-2">อีเมล</label>
                      <input type="email" name="email" required value={regData.email} onChange={handleRegChange} 
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-600 mb-2">รหัสผ่าน</label>
                      <input type="password" name="password" required value={regData.password} onChange={handleRegChange} 
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10" />
                    </div>
                  </div>
                </div>
                
                {/* ข้อมูลส่วนตัว */}
                <div className="md:col-span-2">
                  <div className="flex items-center gap-2 mb-4 text-indigo-600 font-bold border-b border-slate-100 pb-2">
                    <span className="bg-indigo-100 w-6 h-6 rounded-full flex items-center justify-center text-xs">2</span> ข้อมูลส่วนตัว
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                    <div className="sm:col-span-3">
                      <label className="block text-sm font-semibold text-slate-600 mb-2">คำนำหน้า</label>
                      <select name="title" value={regData.title} onChange={handleRegChange} 
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10">
                        <option value="นาย">นาย</option>
                        <option value="นาง">นาง</option>
                        <option value="นางสาว">นางสาว</option>
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-sm font-semibold text-slate-600 mb-2">ชื่อ</label>
                      <input type="text" name="first_name" required value={regData.first_name} onChange={handleRegChange} 
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10" />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="block text-sm font-semibold text-slate-600 mb-2">นามสกุล</label>
                      <input type="text" name="last_name" required value={regData.last_name} onChange={handleRegChange} 
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10" />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-sm font-semibold text-slate-600 mb-2">เพศ</label>
                      <select name="gender" value={regData.gender} onChange={handleRegChange} 
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10">
                        <option value="ชาย">ชาย</option>
                        <option value="หญิง">หญิง</option>
                      </select>
                    </div>
                    <div className="sm:col-span-8">
                      <label className="block text-sm font-semibold text-slate-600 mb-2">เบอร์โทรศัพท์ติดต่อ</label>
                      <input type="tel" name="phone_number" value={regData.phone_number} onChange={handleRegChange} 
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10" />
                    </div>
                  </div>
                </div>

                {/* ความปลอดภัย */}
                <div className="md:col-span-2">
                  <div className="flex items-center gap-2 mb-4 text-indigo-600 font-bold border-b border-slate-100 pb-2">
                    <span className="bg-indigo-100 w-6 h-6 rounded-full flex items-center justify-center text-xs">3</span> ความปลอดภัย (กู้คืนรหัสผ่าน)
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-600 mb-2">คำถาม</label>
                      <select name="security_question" value={regData.security_question} onChange={handleRegChange} 
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10">
                        <option value="ชื่อสัตว์เลี้ยงตัวแรกของคุณคืออะไร?">ชื่อสัตว์เลี้ยงตัวแรกของคุณคืออะไร?</option>
                        <option value="คุณเกิดที่จังหวัดอะไร?">คุณเกิดที่จังหวัดอะไร?</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-600 mb-2">คำตอบ</label>
                      <input type="text" name="security_answer" required value={regData.security_answer} onChange={handleRegChange} 
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10" />
                    </div>
                  </div>
                </div>
              </div>

              <button type="submit" disabled={loading} 
                className="w-full mt-4 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 py-3.5 font-bold text-white shadow-lg shadow-emerald-500/30 transition-all hover:scale-[1.01] hover:shadow-emerald-500/40 disabled:scale-100 disabled:opacity-70">
                {loading ? 'กำลังบันทึกข้อมูล...' : 'สร้างบัญชีผู้ใช้งาน'}
              </button>
            </form>
          )}

          {/* สลับหน้า Login / Register */}
          <div className="mt-8 text-center text-sm font-medium text-slate-500 border-t border-slate-100 pt-6">
            {isLogin ? (
              <p>ยังไม่มีบัญชีผู้ใช้งาน? <button onClick={() => setIsLogin(false)} className="text-blue-600 hover:text-blue-700 hover:underline transition">สมัครสมาชิกที่นี่</button></p>
            ) : (
              <p>มีบัญชีผู้ใช้งานอยู่แล้ว? <button onClick={() => setIsLogin(true)} className="text-blue-600 hover:text-blue-700 hover:underline transition">กลับไปเข้าสู่ระบบ</button></p>
            )}
          </div>

        </div>
      </div>
    </div>
  )
}

/* ==========================================
   คอมโพเนนต์: หน้า Admin และ User Dashboard (ยังคงเดิม)
========================================== */
function AdminDashboard({ profile, supabase, onLogout }) {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { fetchUsers() }, [])
  const fetchUsers = async () => {
    setLoading(true)
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
    if (!error) setUsers(data)
    setLoading(false)
  }

  const handleRoleChange = async (userId, newRole) => {
    const { error } = await supabase.from('profiles').update({ role: newRole }).eq('id', userId)
    if (!error) {
      alert('อัปเดตสิทธิ์สำเร็จ')
      fetchUsers()
    } else alert('เกิดข้อผิดพลาด: ' + error.message)
  }

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="max-w-6xl mx-auto bg-white rounded-2xl shadow-md overflow-hidden border border-slate-200">
        <div className="bg-slate-800 p-6 flex justify-between items-center text-white">
          <div>
            <h1 className="text-2xl font-bold">Admin Dashboard</h1>
            <p className="text-sm text-slate-300 mt-1">ผู้ดูแลระบบ: {profile.first_name} {profile.last_name}</p>
          </div>
          <button onClick={onLogout} className="bg-red-500 hover:bg-red-600 px-5 py-2 rounded-xl font-medium transition shadow-sm">ออกจากระบบ</button>
        </div>
        
        <div className="p-6">
          <h2 className="text-xl font-bold mb-4 text-slate-700">รายชื่อผู้ใช้งานในระบบ</h2>
          {loading ? (
            <p className="text-slate-500">กำลังโหลดข้อมูล...</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse bg-white">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <th className="p-4 font-semibold">ชื่อ-นามสกุล</th>
                    <th className="p-4 font-semibold">อีเมล</th>
                    <th className="p-4 font-semibold">เบอร์โทร</th>
                    <th className="p-4 font-semibold">สิทธิ์การใช้งาน (Role)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map(u => (
                    <tr key={u.id} className="hover:bg-slate-50 transition">
                      <td className="p-4">{u.title}{u.first_name} {u.last_name}</td>
                      <td className="p-4 text-slate-500">{u.email}</td>
                      <td className="p-4">{u.phone_number || '-'}</td>
                      <td className="p-4">
                        <select 
                          className="border border-slate-300 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition"
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        >
                          <option value="patient">ผู้ป่วย (Patient)</option>
                          <option value="caregiver">ผู้ดูแล (Caregiver)</option>
                          <option value="admin">ผู้ดูแลระบบ (Admin)</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function UserDashboard({ profile, onLogout }) {
  const [stickId, setStickId] = useState('')
  const [inputCode, setInputCode] = useState('')
  const [isScanning, setIsScanning] = useState(false)
  const [location, setLocation] = useState({ lat: 13.7649, lng: 100.5383 })
  const [lastUpdate, setLastUpdate] = useState(new Date().toLocaleTimeString('th-TH'))

  const handleRegister = (e) => {
    e.preventDefault()
    if (inputCode.trim() !== '') setStickId(inputCode)
  }

  const handleScan = () => {
    setIsScanning(true)
    setTimeout(() => {
      setIsScanning(false)
      const mockScannedId = 'STK-' + Math.floor(100000 + Math.random() * 900000)
      setStickId(mockScannedId)
      alert(`สแกนสำเร็จ! ผูกไม้เท้าหมายเลข ${mockScannedId} แล้ว`)
    }, 2000)
  }

  const refreshLocation = () => {
    setLocation({ lat: location.lat + (Math.random() - 0.5) * 0.002, lng: location.lng + (Math.random() - 0.5) * 0.002 })
    setLastUpdate(new Date().toLocaleTimeString('th-TH'))
  }

  const handleUnlink = () => {
    if(confirm('คุณแน่ใจหรือไม่ว่าต้องการยกเลิกการผูกไม้เท้านี้?')) {
      setStickId('')
      setInputCode('')
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-md overflow-hidden border border-slate-200">
        <div className="bg-blue-600 p-6 flex flex-col md:flex-row justify-between md:items-center text-white gap-4">
          <div>
            <h1 className="text-2xl font-bold">ระบบติดตามไม้เท้าอัจฉริยะ</h1>
            <p className="text-sm text-blue-100 mt-1 flex items-center gap-2">
              ผู้ใช้งาน: {profile?.title}{profile?.first_name} {profile?.last_name} 
              <span className="bg-blue-500/50 px-2.5 py-0.5 rounded-full text-xs font-semibold backdrop-blur-sm border border-blue-400">
                {profile?.role === 'patient' ? 'ผู้ใช้งานไม้เท้า' : 'ผู้ดูแล (ญาติ)'}
              </span>
            </p>
          </div>
          <button onClick={onLogout} className="bg-red-500 hover:bg-red-600 px-5 py-2 rounded-xl font-medium transition shadow-sm whitespace-nowrap">
            ออกจากระบบ
          </button>
        </div>
        
        <div className="p-6 md:p-8">
          {!stickId ? (
            <div className="text-center py-10">
              <div className="bg-slate-50 border-2 border-dashed border-slate-300 rounded-3xl p-8 max-w-md mx-auto">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl">🪄</span>
                </div>
                <h2 className="text-xl font-bold text-slate-800 mb-2">ยังไม่ได้ผูกไม้เท้าอัจฉริยะ</h2>
                <p className="text-slate-500 text-sm mb-8">กรุณากรอกรหัสประจำตัวไม้เท้า หรือสแกน QR Code ที่ติดอยู่กับอุปกรณ์เพื่อเริ่มต้นใช้งาน</p>
                
                <form onSubmit={handleRegister} className="space-y-4">
                  <input type="text" placeholder="กรอกรหัสไม้เท้า (เช่น STK-123456)" value={inputCode} onChange={(e) => setInputCode(e.target.value)}
                    className="w-full text-center rounded-xl border border-slate-300 px-4 py-3.5 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-100 font-medium" />
                  <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl transition shadow-lg shadow-blue-500/30">
                    ลงทะเบียนด้วยรหัส
                  </button>
                </form>

                <div className="relative flex items-center py-6">
                  <div className="flex-grow border-t border-slate-200"></div>
                  <span className="flex-shrink-0 mx-4 text-slate-400 text-sm font-medium">หรือ</span>
                  <div className="flex-grow border-t border-slate-200"></div>
                </div>

                <button onClick={handleScan} disabled={isScanning}
                  className="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold py-3.5 rounded-xl transition flex items-center justify-center gap-2 shadow-lg disabled:bg-slate-400">
                  {isScanning ? (
                    <span className="animate-pulse">กำลังเตรียมกล้องสแกน...</span>
                  ) : (
                    <>
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                      </svg>
                      สแกน QR Code
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row justify-between items-center bg-slate-50 p-5 rounded-2xl border border-slate-200 gap-4">
                <div className="flex items-center gap-4">
                  <div className="bg-emerald-100 p-2.5 rounded-full shadow-inner">
                    <div className="bg-emerald-500 w-3.5 h-3.5 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]"></div>
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-lg">รหัสอุปกรณ์: <span className="text-blue-600">{stickId}</span></h3>
                    <p className="text-sm text-slate-500 font-medium">อัปเดตล่าสุด: {lastUpdate}</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <button onClick={refreshLocation} className="bg-white border border-slate-200 hover:bg-slate-100 hover:border-slate-300 text-slate-700 px-4 py-2 rounded-xl text-sm font-bold transition shadow-sm">
                    อัปเดตตำแหน่ง
                  </button>
                  <button onClick={handleUnlink} className="bg-white border border-red-200 hover:bg-red-50 text-red-600 px-4 py-2 rounded-xl text-sm font-bold transition shadow-sm">
                    ยกเลิกการผูก
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm text-center flex flex-col items-center justify-center">
                  <div className="text-3xl mb-2">🔋</div>
                  <h4 className="font-bold text-slate-800 text-xl">85%</h4>
                  <p className="text-slate-500 text-xs font-medium">สถานะแบตเตอรี่</p>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm text-center flex flex-col items-center justify-center">
                  <div className="text-3xl mb-2">📶</div>
                  <h4 className="font-bold text-emerald-600 text-xl">ดีเยี่ยม</h4>
                  <p className="text-slate-500 text-xs font-medium">สัญญาณเครือข่าย</p>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm text-center flex flex-col items-center justify-center">
                  <div className="text-3xl mb-2">🚶‍♂️</div>
                  <h4 className="font-bold text-blue-600 text-xl">เคลื่อนที่</h4>
                  <p className="text-slate-500 text-xs font-medium">สถานะผู้ใช้</p>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-red-200 shadow-sm text-center flex flex-col items-center justify-center relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-1.5 bg-red-400"></div>
                  <div className="text-3xl mb-2">🚨</div>
                  <h4 className="font-bold text-slate-800 text-xl">ปกติ</h4>
                  <p className="text-slate-500 text-xs font-medium">การแจ้งเตือน SOS</p>
                </div>
              </div>

              <div className="relative rounded-2xl overflow-hidden border-4 border-white shadow-lg bg-slate-200 aspect-video md:aspect-[21/9]">
                <iframe src={`https://maps.google.com/maps?q=${location.lat},${location.lng}&z=16&output=embed`} width="100%" height="100%" style={{ border: 0 }} allowFullScreen="" loading="lazy" referrerPolicy="no-referrer-when-downgrade" title="Google Map" className="absolute inset-0"></iframe>
                <div className="absolute bottom-4 left-4 bg-white/95 backdrop-blur-sm px-4 py-3 rounded-xl shadow-lg border border-slate-100 text-xs font-mono text-slate-700 font-bold">
                  <div className="text-blue-600 mb-1 flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500"></span> พิกัดปัจจุบัน</div>
                  LAT: {location.lat.toFixed(6)} <br/>
                  LNG: {location.lng.toFixed(6)}
                </div>
              </div>

            </div>
          )}
        </div>
      </div>
    </div>
  )
}