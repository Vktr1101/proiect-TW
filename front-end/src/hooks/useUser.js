import { createContext, useContext } from 'react'

export const UserContext = createContext(null)

// { user, loading, error, reload, logout }; user este null daca nimeni nu este logat
export const useUser = () => useContext(UserContext)
