import { useState } from 'react'

// Pentru formulare si butoane care trimit ceva la server
// run(functie) intoarce true daca a reusit; altfel eroarea ajunge in error
export const useAction = () => {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const run = async (action) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      return true
    } catch (err) {
      setError(err)
      return false
    } finally {
      setBusy(false)
    }
  }

  return { run, busy, error }
}
