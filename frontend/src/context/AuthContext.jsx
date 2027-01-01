import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, getStoredToken, setStoredToken } from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [authConfig, setAuthConfig] = useState({
    google_client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
    auth_configured: Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID),
    dev_login_enabled: false,
    app_name: '12th History Learning Portal',
  })
  const [loading, setLoading] = useState(true)

  const refreshConfigAndUser = useCallback(async () => {
    setLoading(true)
    try {
      const cfg = await api.getAuthConfig()
      if (cfg && typeof cfg === 'object' && 'google_client_id' in cfg) {
        setAuthConfig(cfg)
      }
    } catch {
      // Keep fallback env config
    }

    const token = getStoredToken()
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }
    try {
      const me = await api.getMe()
      setUser(me)
    } catch {
      setStoredToken(null)
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshConfigAndUser()
    const onExpired = () => setUser(null)
    window.addEventListener('auth:expired', onExpired)
    return () => window.removeEventListener('auth:expired', onExpired)
  }, [refreshConfigAndUser])

  const loginWithGoogle = useCallback(async (credential) => {
    const res = await api.loginWithGoogle(credential)
    setStoredToken(res.access_token)
    setUser(res.user)
    return res.user
  }, [])

  const devLogin = useCallback(async (name, email) => {
    const res = await api.devLogin(name, email)
    setStoredToken(res.access_token)
    setUser(res.user)
    return res.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } catch {
      // ignore network errors on logout
    }
    setStoredToken(null)
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        authConfig,
        loading,
        loginWithGoogle,
        devLogin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
