'use client'

import { createContext, useContext, useReducer, ReactNode } from 'react'

interface AppState {
  analyses: any[]
  currentAnalysis: any | null
  loading: boolean
  error: string | null
}

type AppAction = 
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'ADD_ANALYSIS'; payload: any }
  | { type: 'SET_CURRENT_ANALYSIS'; payload: any }
  | { type: 'SET_ANALYSES'; payload: any[] }

const initialState: AppState = {
  analyses: [],
  currentAnalysis: null,
  loading: false,
  error: null
}

function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, loading: action.payload }
    case 'SET_ERROR':
      return { ...state, error: action.payload }
    case 'ADD_ANALYSIS':
      return { ...state, analyses: [action.payload, ...state.analyses] }
    case 'SET_CURRENT_ANALYSIS':
      return { ...state, currentAnalysis: action.payload }
    case 'SET_ANALYSES':
      return { ...state, analyses: action.payload }
    default:
      return state
  }
}

const AppContext = createContext<{
  state: AppState
  dispatch: React.Dispatch<AppAction>
} | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, initialState)

  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) {
    throw new Error('useApp must be used within AppProvider')
  }
  return context
}