import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'

// Cache in memorie per an, ca sa nu repetam cererea la fiecare schimbare de zi din acelasi an
const holidayCache = new Map()
const inFlight = new Map()

const loadHolidaysForYear = (year) => {
  if (holidayCache.has(year)) {
    return Promise.resolve(holidayCache.get(year))
  }
  if (inFlight.has(year)) {
    return inFlight.get(year)
  }

  const promise = api.get(`/holidays/${year}`)
    .then((data) => {
      if (data?.available && Array.isArray(data.holidays)) {
        const byDate = new Map(data.holidays.map((item) => [item.date, item]))
        holidayCache.set(year, byDate)
        return byDate
      }
      // Daca Nager.Date nu raspunde, nu punem esecul in cache si nu blocam salvarea
      return null
    })
    .catch(() => null)
    .finally(() => {
      inFlight.delete(year)
    })

  inFlight.set(year, promise)
  return promise
}

// Returneaza sarbatoarea legala pentru o data YYYY-MM-DD, sau null daca nu este / serviciul e indisponibil
export function useHolidayWarning(dueDate) {
  const [match, setMatch] = useState(null)

  useEffect(() => {
    if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      return
    }

    const year = dueDate.slice(0, 4)
    let active = true

    loadHolidaysForYear(year).then((byDate) => {
      if (!active) {
        return
      }
      setMatch(byDate ? (byDate.get(dueDate) || null) : null)
    })

    return () => {
      active = false
    }
  }, [dueDate])

  if (!dueDate || !match || match.date !== dueDate) {
    return null
  }
  return match
}
