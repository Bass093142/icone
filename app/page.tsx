'use client'
import React, { useState, useEffect } from 'react'

// ⚠️ คำเตือน: สำหรับการนำไปรันในเครื่องของคุณ (Local) ให้เอาคอมเมนต์บรรทัดด้านล่างนี้ออกเพื่อใช้งานจริง
// import { createClient } from '@supabase/supabase-js'

// ==========================================
// 🛑 MOCK SUPABASE CLIENT (สำหรับการพรีวิวบนระบบ Canvas เท่านั้น)
// โปรดลบฟังก์ชัน createClient จำลองนี้ทิ้งทั้งหมด เมื่อนำโค้ดไปรันในโปรเจกต์จริงของคุณ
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
        eq: () => ({ single: async () => ({ data: { role: 'patient', first_name: 'ผู้ทดสอบ', last_name: 'ระบบ' }, error: null }) }),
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

  // ตรวจสอบสถานะการเข้าสู่ระบบเมื่อเปิดเว็บ
  useEffect(() => {
    checkUserSession()
    
    // ดักฟังเหตุการณ์เมื่อมีการ Login / Logout
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN') {
        checkUserSession()
      } else if (event === 'SIGNED_OUT') {
        setSession(null)
        setProfile(null)
      }
    })

    return () => {
      authListener.subscription.unsubscribe()
    }
  }, [])

  const checkUserSession = async () => {
    setGlobalLoading(true)
    const { data: { session } } = await supabase.auth.getSession()
    setSession(session)
    
    if (session) {
      // ถ้าล็อกอินอยู่ ให้ดึงข้อมูล Profile เพื่อเช็ค Role
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single()
        
      if (!error && data) {
        setProfile(data)
      }
    }
    setGlobalLoading(false)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    // จำลองการออกจากระบบสำหรับหน้าพรีวิว
    setSession(null)
    setProfile(null)
  }

  if (globalLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-lg font-semibold text-blue-600 animate-pulse">กำลังโหลดข้อมูลระบบ...</div>
      </div>
    )
  }

  // 1. ถ้ายังไม่ได้ล็อกอิน ให้แสดงหน้า Auth
  if (!session) {
    // ส่ง callback mockLogin ไปเพื่อจำลองให้หน้าพรีวิวเข้าสู่ระบบได้
    return <AuthPage supabase={supabase} mockLogin={() => {
      setSession({ user: { id: 'mock-id' } })
      setProfile({ role: 'patient', first_name: 'ผู้ทดสอบ', last_name: 'ระบบ', title: 'นาย' })
    }} />
  }

  // 2. ถ้าล็อกอินแล้วและเป็น Admin ให้แสดงหน้า Admin Dashboard
  if (profile?.role === 'admin') {
    return <AdminDashboard profile={profile} supabase={supabase} onLogout={handleLogout} />
  }

  // 3. ถ้าล็อกอินแล้วและเป็น User ทั่วไป (patient หรือ caregiver) ให้แสดงหน้า User Dashboard
  return <UserDashboard profile={profile} onLogout={handleLogout} />
}

/* ==========================================
   คอมโพเนนต์: หน้าเข้าสู่ระบบ / สมัครสมาชิก
========================================== */
function AuthPage({ supabase, mockLogin }) {
  const [isLogin, setIsLogin] = useState(true)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })

  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

  // นำตัวเลือก Role ออกจากฟอร์มสมัครสมาชิก
  const [regData, setRegData] = useState({
    email: '',
    password: '',
    title: 'นาย',
    first_name: '',
    last_name: '',
    gender: 'ชาย',
    phone_number: '',
    security_question: 'ชื่อสัตว์เลี้ยงตัวแรกของคุณคืออะไร?',
    security_answer: ''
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
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: loginPassword,
      })
      if (error) throw error
      
      // เรียกใช้ mockLogin สำหรับการพรีวิว
      if (mockLogin) mockLogin();
    } catch (err) {
      setMessage({ type: 'error', text: `เข้าสู่ระบบไม่สำเร็จ: ${err.message}` })
      setLoading(false)
    }
  }

  const handleRegister = async (e) => {
    e.preventDefault()
    setLoading(true)
    setMessage({ type: '', text: '' })
    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: regData.email,
        password: regData.password,
      })
      if (authError) throw authError

      if (authData.user) {
        // อัปเดตข้อมูลส่วนตัว (ไม่ส่ง role ไป เพื่อให้ฐานข้อมูลใช้ค่า default 'patient')
        const { error: profileError } = await supabase
          .from('profiles')
          .update({
            title: regData.title,
            first_name: regData.first_name,
            last_name: regData.last_name,
            gender: regData.gender,
            phone_number: regData.phone_number,
            security_question: regData.security_question,
            security_answer: regData.security_answer
          })
          .eq('id', authData.user.id)
        if (profileError) throw profileError
      }
      setMessage({ type: 'success', text: 'สมัครสมาชิกสำเร็จ! กรุณาเข้าสู่ระบบ' })
      setIsLogin(true)
    } catch (err) {
      setMessage({ type: 'error', text: `ข้อผิดพลาด: ${err.message}` })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 font-sans text-slate-800">
      <div className={`w-full bg-white rounded-2xl shadow-xl overflow-hidden transition-all duration-300 ${isLogin ? 'max-w-md' : 'max-w-2xl'}`}>
        <div className="bg-blue-600 p-6 text-center text-white">
          <h1 className="text-2xl font-bold">ระบบไม้เท้าติดตามตัวอัจฉริยะ</h1>
          <p className="mt-2 text-blue-100">{isLogin ? 'เข้าสู่ระบบ' : 'ลงทะเบียนผู้ใช้งานใหม่ (ค่าเริ่มต้นคือผู้ป่วย)'}</p>
        </div>
        <div className="p-8">
          {message.text && (
            <div className={`mb-6 p-4 rounded-lg text-sm font-medium ${message.type === 'error' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
              {message.text}
            </div>
          )}
          {isLogin ? (
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">อีเมล</label>
                <input type="email" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} className="w-full rounded-lg border border-slate-300 px-4 py-2.5 focus:border-blue-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">รหัสผ่าน</label>
                <input type="password" required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} className="w-full rounded-lg border border-slate-300 px-4 py-2.5 focus:border-blue-500 focus:outline-none" />
              </div>
              <button type="submit" disabled={loading} className="w-full rounded-lg bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:bg-slate-400">
                {loading ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2 text-sm font-semibold text-slate-500 border-b pb-2 mb-2">ข้อมูลบัญชี</div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">อีเมล</label>
                  <input type="email" name="email" required value={regData.email} onChange={handleRegChange} className="w-full rounded-lg border px-4 py-2 focus:border-blue-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">รหัสผ่าน</label>
                  <input type="password" name="password" required value={regData.password} onChange={handleRegChange} className="w-full rounded-lg border px-4 py-2 focus:border-blue-500 focus:outline-none" />
                </div>
                <div className="md:col-span-2 text-sm font-semibold text-slate-500 border-b pb-2 mt-2 mb-2">ข้อมูลส่วนตัว</div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-1">
                    <label className="block text-sm font-medium text-slate-600 mb-1">คำนำหน้า</label>
                    <select name="title" value={regData.title} onChange={handleRegChange} className="w-full rounded-lg border px-2 py-2 focus:border-blue-500 focus:outline-none">
                      <option value="นาย">นาย</option>
                      <option value="นาง">นาง</option>
                      <option value="นางสาว">นางสาว</option>
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-slate-600 mb-1">ชื่อ</label>
                    <input type="text" name="first_name" required value={regData.first_name} onChange={handleRegChange} className="w-full rounded-lg border px-4 py-2 focus:border-blue-500 focus:outline-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">นามสกุล</label>
                  <input type="text" name="last_name" required value={regData.last_name} onChange={handleRegChange} className="w-full rounded-lg border px-4 py-2 focus:border-blue-500 focus:outline-none" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1">เพศ</label>
                    <select name="gender" value={regData.gender} onChange={handleRegChange} className="w-full rounded-lg border px-4 py-2 focus:border-blue-500 focus:outline-none">
                      <option value="ชาย">ชาย</option>
                      <option value="หญิง">หญิง</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1">เบอร์โทรศัพท์</label>
                    <input type="tel" name="phone_number" value={regData.phone_number} onChange={handleRegChange} className="w-full rounded-lg border px-4 py-2 focus:border-blue-500 focus:outline-none" />
                  </div>
                </div>
                <div className="md:col-span-2 text-sm font-semibold text-slate-500 border-b pb-2 mt-2 mb-2">ความปลอดภัย (กู้คืนรหัสผ่าน)</div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">คำถาม</label>
                  <select name="security_question" value={regData.security_question} onChange={handleRegChange} className="w-full rounded-lg border px-4 py-2 focus:border-blue-500 focus:outline-none">
                    <option value="ชื่อสัตว์เลี้ยงตัวแรกของคุณคืออะไร?">ชื่อสัตว์เลี้ยงตัวแรกของคุณคืออะไร?</option>
                    <option value="คุณเกิดที่จังหวัดอะไร?">คุณเกิดที่จังหวัดอะไร?</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">คำตอบ</label>
                  <input type="text" name="security_answer" required value={regData.security_answer} onChange={handleRegChange} className="w-full rounded-lg border px-4 py-2 focus:border-blue-500 focus:outline-none" />
                </div>
              </div>
              <button type="submit" disabled={loading} className="w-full mt-6 rounded-lg bg-green-600 py-3 font-semibold text-white hover:bg-green-700 disabled:bg-slate-400">
                {loading ? 'กำลังบันทึก...' : 'ลงทะเบียน'}
              </button>
            </form>
          )}
          <div className="mt-8 text-center text-sm text-slate-600 border-t pt-6">
            {isLogin ? (
              <p>ยังไม่มีบัญชี? <button onClick={() => setIsLogin(false)} className="font-semibold text-blue-600 hover:underline">สมัครที่นี่</button></p>
            ) : (
              <p>มีบัญชีแล้ว? <button onClick={() => setIsLogin(true)} className="font-semibold text-blue-600 hover:underline">เข้าสู่ระบบ</button></p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ==========================================
   คอมโพเนนต์: หน้า Admin (จัดการสิทธิ์)
========================================== */
function AdminDashboard({ profile, supabase, onLogout }) {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchUsers()
  }, [])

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
      fetchUsers() // รีเฟรชข้อมูล
    } else {
      alert('เกิดข้อผิดพลาด: ' + error.message)
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="max-w-6xl mx-auto bg-white rounded-xl shadow-md overflow-hidden">
        <div className="bg-slate-800 p-6 flex justify-between items-center text-white">
          <div>
            <h1 className="text-2xl font-bold">Admin Dashboard</h1>
            <p className="text-sm text-slate-300">ยินดีต้อนรับ ผู้ดูแลระบบ: {profile.first_name} {profile.last_name}</p>
          </div>
          <button onClick={onLogout} className="bg-red-500 hover:bg-red-600 px-4 py-2 rounded-lg font-medium transition">ออกจากระบบ</button>
        </div>
        
        <div className="p-6">
          <h2 className="text-xl font-semibold mb-4 text-slate-700">รายชื่อผู้ใช้งานในระบบ</h2>
          {loading ? (
            <p className="text-slate-500">กำลังโหลดข้อมูล...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-600 border-b">
                    <th className="p-3">ชื่อ-นามสกุล</th>
                    <th className="p-3">อีเมล</th>
                    <th className="p-3">เบอร์โทร</th>
                    <th className="p-3">สิทธิ์การใช้งาน (Role)</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.id} className="border-b hover:bg-slate-50">
                      <td className="p-3">{u.title}{u.first_name} {u.last_name}</td>
                      <td className="p-3">{u.email}</td>
                      <td className="p-3">{u.phone_number}</td>
                      <td className="p-3">
                        <select 
                          className="border rounded-md px-2 py-1 bg-white focus:outline-none focus:border-blue-500"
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

/* ==========================================
   คอมโพเนนต์: หน้า User ทั่วไป (ผู้ป่วย / ญาติ)
========================================== */
function UserDashboard({ profile, onLogout }) {
  const [stickId, setStickId] = useState('')
  const [inputCode, setInputCode] = useState('')
  const [isScanning, setIsScanning] = useState(false)
  
  // พิกัดจำลอง (ตัวอย่าง: อนุสาวรีย์ชัยสมรภูมิ)
  const [location, setLocation] = useState({ lat: 13.7649, lng: 100.5383 })
  const [lastUpdate, setLastUpdate] = useState(new Date().toLocaleTimeString('th-TH'))

  // ฟังก์ชันจำลองการกดเพิ่มไม้เท้าด้วยรหัส
  const handleRegister = (e) => {
    e.preventDefault()
    if (inputCode.trim() !== '') {
      setStickId(inputCode)
    }
  }

  // ฟังก์ชันจำลองการเปิดกล้องสแกน QR Code
  const handleScan = () => {
    setIsScanning(true)
    // จำลองเวลาสแกน 2 วินาที
    setTimeout(() => {
      setIsScanning(false)
      const mockScannedId = 'STK-' + Math.floor(100000 + Math.random() * 900000)
      setStickId(mockScannedId)
      alert(`สแกนสำเร็จ! ผูกไม้เท้าหมายเลข ${mockScannedId} แล้ว`)
    }, 2000)
  }

  // ฟังก์ชันจำลองการดึงพิกัดล่าสุด (ขยับจุดบนแผนที่เล็กน้อย)
  const refreshLocation = () => {
    setLocation({
      lat: location.lat + (Math.random() - 0.5) * 0.002,
      lng: location.lng + (Math.random() - 0.5) * 0.002,
    })
    setLastUpdate(new Date().toLocaleTimeString('th-TH'))
  }

  // ยกเลิกการผูกไม้เท้า
  const handleUnlink = () => {
    if(confirm('คุณแน่ใจหรือไม่ว่าต้องการยกเลิกการผูกไม้เท้านี้?')) {
      setStickId('')
      setInputCode('')
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="max-w-4xl mx-auto bg-white rounded-xl shadow-md overflow-hidden">
        
        {/* ส่วนหัว */}
        <div className="bg-blue-600 p-6 flex flex-col md:flex-row justify-between md:items-center text-white gap-4">
          <div>
            <h1 className="text-2xl font-bold">ระบบติดตามไม้เท้าอัจฉริยะ</h1>
            <p className="text-sm text-blue-100 mt-1">
              ผู้ใช้งาน: {profile?.title}{profile?.first_name} {profile?.last_name} 
              <span className="ml-2 bg-blue-500 px-2 py-1 rounded text-xs font-semibold shadow-sm">
                {profile?.role === 'patient' ? 'ผู้ใช้งานไม้เท้า' : 'ผู้ดูแล (ญาติ)'}
              </span>
            </p>
          </div>
          <button onClick={onLogout} className="bg-red-500 hover:bg-red-600 px-4 py-2 rounded-lg font-medium transition shadow-sm whitespace-nowrap">
            ออกจากระบบ
          </button>
        </div>
        
        <div className="p-6 md:p-8">
          
          {/* กรณีที่ยังไม่มีการผูกไม้เท้า ให้แสดงหน้าลงทะเบียนไม้เท้า */}
          {!stickId ? (
            <div className="text-center py-10">
              <div className="bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl p-8 max-w-md mx-auto">
                <h2 className="text-xl font-bold text-slate-700 mb-2">ยังไม่ได้ผูกไม้เท้าอัจฉริยะ</h2>
                <p className="text-slate-500 text-sm mb-8">กรุณากรอกรหัสประจำตัวไม้เท้า หรือสแกน QR Code ที่ติดอยู่กับอุปกรณ์</p>
                
                <form onSubmit={handleRegister} className="space-y-4">
                  <input 
                    type="text" 
                    placeholder="กรอกรหัสไม้เท้า (เช่น STK-123456)" 
                    value={inputCode}
                    onChange={(e) => setInputCode(e.target.value)}
                    className="w-full text-center rounded-lg border border-slate-300 px-4 py-3 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  />
                  <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg transition">
                    ลงทะเบียนด้วยรหัส
                  </button>
                </form>

                <div className="relative flex items-center py-5">
                  <div className="flex-grow border-t border-slate-300"></div>
                  <span className="flex-shrink-0 mx-4 text-slate-400 text-sm">หรือ</span>
                  <div className="flex-grow border-t border-slate-300"></div>
                </div>

                <button 
                  onClick={handleScan} 
                  disabled={isScanning}
                  className="w-full bg-slate-800 hover:bg-slate-900 text-white font-semibold py-3 rounded-lg transition flex items-center justify-center gap-2 disabled:bg-slate-400"
                >
                  {isScanning ? (
                    <span className="animate-pulse">กำลังสแกน... โปรดหันกล้องไปที่ QR Code</span>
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
            /* กรณีที่ผูกไม้เท้าเรียบร้อยแล้ว ให้แสดงหน้า Dashboard ติดตาม */
            <div className="space-y-6">
              
              {/* แถบสถานะอุปกรณ์ */}
              <div className="flex flex-col sm:flex-row justify-between items-center bg-slate-50 p-4 rounded-lg border border-slate-200 gap-4">
                <div className="flex items-center gap-3">
                  <div className="bg-green-100 p-2 rounded-full">
                    <div className="bg-green-500 w-3 h-3 rounded-full animate-pulse"></div>
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800">รหัสอุปกรณ์: {stickId}</h3>
                    <p className="text-xs text-slate-500">อัปเดตล่าสุดเมื่อ: {lastUpdate}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={refreshLocation} className="bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 px-3 py-1.5 rounded text-sm font-medium transition shadow-sm">
                    อัปเดตตำแหน่ง
                  </button>
                  <button onClick={handleUnlink} className="bg-white border border-red-300 hover:bg-red-50 text-red-600 px-3 py-1.5 rounded text-sm font-medium transition shadow-sm">
                    ยกเลิกการผูก
                  </button>
                </div>
              </div>

              {/* ข้อมูล Sensor */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 text-center">
                  <div className="text-3xl mb-1">🔋</div>
                  <h4 className="font-bold text-blue-800 text-lg">85%</h4>
                  <p className="text-blue-600 text-xs">สถานะแบตเตอรี่</p>
                </div>
                <div className="bg-emerald-50 p-4 rounded-lg border border-emerald-100 text-center">
                  <div className="text-3xl mb-1">📶</div>
                  <h4 className="font-bold text-emerald-800 text-lg">ดีเยี่ยม</h4>
                  <p className="text-emerald-600 text-xs">สัญญาณเครือข่าย</p>
                </div>
                <div className="bg-purple-50 p-4 rounded-lg border border-purple-100 text-center">
                  <div className="text-3xl mb-1">🚶‍♂️</div>
                  <h4 className="font-bold text-purple-800 text-lg">กำลังเคลื่อนที่</h4>
                  <p className="text-purple-600 text-xs">สถานะผู้ใช้</p>
                </div>
                <div className="bg-red-50 p-4 rounded-lg border border-red-100 text-center relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-1 bg-red-400"></div>
                  <div className="text-3xl mb-1">🚨</div>
                  <h4 className="font-bold text-red-800 text-lg">ปกติ</h4>
                  <p className="text-red-600 text-xs">การแจ้งเตือน SOS</p>
                </div>
              </div>

              {/* แผนที่ Google Maps */}
              <div className="relative rounded-lg overflow-hidden border border-slate-300 shadow-sm bg-slate-200 aspect-video md:aspect-[21/9]">
                <iframe 
                  src={`https://maps.google.com/maps?q=${location.lat},${location.lng}&z=16&output=embed`} 
                  width="100%" 
                  height="100%" 
                  style={{ border: 0 }} 
                  allowFullScreen="" 
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  title="Google Map Location"
                  className="absolute inset-0"
                ></iframe>
                
                {/* Overlay แสดงพิกัดตัวเลข */}
                <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur px-3 py-2 rounded-md shadow text-xs font-mono text-slate-700">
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