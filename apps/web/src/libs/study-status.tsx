import type { Dispatch, ReactNode, SetStateAction } from 'react'
import { createContext, useContext, useState } from 'react'

interface StudyStatusContextValue {
  isReviewing: boolean
  sessionXp: number
  setIsReviewing: Dispatch<SetStateAction<boolean>>
  setSessionXp: Dispatch<SetStateAction<number>>
}

const StudyStatusContext = createContext<StudyStatusContextValue | null>(null)

export function StudyStatusProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [isReviewing, setIsReviewing] = useState(false)
  const [sessionXp, setSessionXp] = useState(0)

  return (
    <StudyStatusContext.Provider value={{ isReviewing, sessionXp, setIsReviewing, setSessionXp }}>
      {children}
    </StudyStatusContext.Provider>
  )
}

export function useStudyStatus() {
  const context = useContext(StudyStatusContext)
  if (!context) throw new Error('useStudyStatus must be used inside StudyStatusProvider')
  return context
}
