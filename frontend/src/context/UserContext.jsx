import { createContext, useContext, useState, useEffect } from 'react'

const UserContext = createContext({
  role: null,
  organization: null,
  isDonor: false,
  isNgo: false,
  isAdmin: false,
})

function useUser() {
  return useContext(UserContext)
}

function UserProvider({ children }) {
  const [role, setRole] = useState(null)
  const [organization, setOrganization] = useState(null)

  useEffect(() => {
    // Role derived from user data stored in auth context
    // This will be populated after auth flow
  }, [role])

  const setUserRole = (userRole, org) => {
    setRole(userRole)
    setOrganization(org)
  }

  return (
    <UserContext.Provider value={{ role, organization, isDonor: role === 'donor', isNgo: role === 'ngo', isAdmin: role === 'admin', setUserRole }}>
      {children}
    </UserContext.Provider>
  )
}

export { UserContext, useUser, UserProvider }