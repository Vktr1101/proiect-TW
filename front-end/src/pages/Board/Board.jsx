import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import CreateTaskDialog from '../../components/CreateTaskDialog/CreateTaskDialog.jsx'
import ErrorMessage from '../../components/ErrorMessage.jsx'
import Loading from '../../components/Loading.jsx'
import TaskCard from '../../components/TaskCard/TaskCard.jsx'
import TaskDialog from '../../components/TaskDialog/TaskDialog.jsx'
import { useUser } from '../../hooks/useUser.js'
import { api } from '../../lib/api.js'
import './Board.css'

const COLUMN_LIMIT = 100

const mergeUniqueById = (existing, incoming) => {
  const seen = new Set(existing.map((item) => item.id))
  return [...existing, ...incoming.filter((item) => !seen.has(item.id))]
}

// Fara clasa "page": panoul foloseste toata latimea ecranului
function Board() {
  const { projectId, boardId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useUser()

  const [board, setBoard] = useState(null)
  const [members, setMembers] = useState([])
  const [columnsState, setColumnsState] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [createOpen, setCreateOpen] = useState(false)

  const selectedTaskId = searchParams.get('task')
  const liveSelectedTask = selectedTaskId
    ? Object.values(columnsState)
      .flatMap((col) => col.items)
      .find((item) => String(item.id) === String(selectedTaskId)) || null
    : null

  const fetchColumn = useCallback(async (status, page = 1) => {
    const query = new URLSearchParams({
      boardId: String(boardId),
      status,
      sort: 'createdAt',
      order: 'desc',
      page: String(page),
      limit: String(COLUMN_LIMIT),
    })
    return api.get(`/projects/${projectId}/tasks/all?${query.toString()}`)
  }, [projectId, boardId])

  const loadBoard = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [boardData, membersData] = await Promise.all([
        api.get(`/boards/${boardId}/details`),
        api.get(`/projects/${projectId}/members/all`),
      ])

      if (String(boardData.projectId) !== String(projectId)) {
        throw { message: 'Panoul nu aparține acestui proiect.' }
      }

      const columnResults = await Promise.all(
        boardData.columns.map(async (col) => {
          try {
            const data = await fetchColumn(col.status, 1)
            return [col.status, {
              items: data.items,
              total: data.pagination.total,
              page: data.pagination.page,
              loadingMore: false,
              error: null,
            }]
          } catch (colError) {
            return [col.status, {
              items: [],
              total: 0,
              page: 1,
              loadingMore: false,
              error: colError,
            }]
          }
        })
      )

      setBoard(boardData)
      setMembers(membersData)
      setColumnsState(Object.fromEntries(columnResults))
    } catch (err) {
      setBoard(null)
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [boardId, projectId, fetchColumn])

  useEffect(() => {
    loadBoard()
  }, [loadBoard])

  const handleLoadMore = async (status) => {
    const current = columnsState[status]
    if (!current || current.loadingMore || current.items.length >= current.total) {
      return
    }

    const nextPage = current.page + 1
    setColumnsState((prev) => ({
      ...prev,
      [status]: { ...prev[status], loadingMore: true, error: null },
    }))

    try {
      const data = await fetchColumn(status, nextPage)
      setColumnsState((prev) => {
        const col = prev[status]
        return {
          ...prev,
          [status]: {
            items: mergeUniqueById(col.items, data.items),
            total: data.pagination.total,
            page: data.pagination.page,
            loadingMore: false,
            error: null,
          },
        }
      })
    } catch (err) {
      setColumnsState((prev) => ({
        ...prev,
        [status]: { ...prev[status], loadingMore: false, error: err },
      }))
    }
  }

  const handleRetryColumn = async (status) => {
    setColumnsState((prev) => ({
      ...prev,
      [status]: { ...prev[status], loadingMore: true, error: null },
    }))
    try {
      const data = await fetchColumn(status, 1)
      setColumnsState((prev) => ({
        ...prev,
        [status]: {
          items: data.items,
          total: data.pagination.total,
          page: data.pagination.page,
          loadingMore: false,
          error: null,
        },
      }))
    } catch (err) {
      setColumnsState((prev) => ({
        ...prev,
        [status]: { ...prev[status], loadingMore: false, error: err },
      }))
    }
  }

  const handleTaskCreated = (created) => {
    setColumnsState((prev) => {
      const col = prev[created.status] || { items: [], total: 0, page: 1, loadingMore: false, error: null }
      const alreadyExists = col.items.some((item) => item.id === created.id)
      return {
        ...prev,
        [created.status]: {
          ...col,
          items: alreadyExists ? col.items : [created, ...col.items],
          total: alreadyExists ? col.total : col.total + 1,
        },
      }
    })
    setCreateOpen(false)
  }

  const handleSelectTask = (task) => {
    const next = new URLSearchParams(searchParams)
    next.set('task', String(task.id))
    setSearchParams(next)
  }

  const handleCloseTask = () => {
    const next = new URLSearchParams(searchParams)
    next.delete('task')
    setSearchParams(next)
  }

  const handleTaskUpdated = (updated) => {
    setColumnsState((prev) => {
      const next = { ...prev }
      let previousStatus = null

      for (const [status, col] of Object.entries(prev)) {
        const exists = col.items.some((item) => item.id === updated.id)
        if (exists) {
          previousStatus = status
          if (status === updated.status) {
            next[status] = {
              ...col,
              items: col.items.map((item) => (item.id === updated.id ? updated : item)),
            }
          } else {
            next[status] = {
              ...col,
              items: col.items.filter((item) => item.id !== updated.id),
              total: Math.max(0, col.total - 1),
            }
          }
        }
      }

      if (previousStatus && previousStatus !== updated.status) {
        const target = next[updated.status] || { items: [], total: 0, page: 1, loadingMore: false, error: null }
        const alreadyInTarget = target.items.some((item) => item.id === updated.id)
        next[updated.status] = {
          ...target,
          items: alreadyInTarget
            ? target.items.map((item) => (item.id === updated.id ? updated : item))
            : [updated, ...target.items],
          total: alreadyInTarget ? target.total : target.total + 1,
        }
      }

      return next
    })
  }

  const handleTaskDeleted = (deleted) => {
    setColumnsState((prev) => {
      const col = prev[deleted.status]
      if (!col) {
        return prev
      }
      const hadItem = col.items.some((item) => item.id === deleted.id)
      if (!hadItem) {
        return prev
      }
      return {
        ...prev,
        [deleted.status]: {
          ...col,
          items: col.items.filter((item) => item.id !== deleted.id),
          total: Math.max(0, col.total - 1),
        },
      }
    })
    handleCloseTask()
  }

  if (loading) {
    return <Loading text="Se încarcă panoul..." />
  }

  if (error || !board) {
    return (
      <section className="page">
        <ErrorMessage error={error || { message: 'Panoul nu a putut fi încărcat.' }} onRetry={loadBoard} />
        <p className="status-message">
          <Link to={`/projects/${projectId}`} className="layout-link">Înapoi la proiect</Link>
        </p>
      </section>
    )
  }

  return (
    <section className="board-page">
      <div className="board-header">
        <div className="board-header-info">
          <div className="board-breadcrumbs">
            <Link to={`/projects/${projectId}`} className="layout-link">Proiect</Link>
            <span aria-hidden="true">/</span>
            <Link to={`/projects/${projectId}/tasks`} className="layout-link">Listă sarcini</Link>
          </div>
          <h1>{board.name}</h1>
        </div>
        <div className="board-header-actions">
          <button type="button" className="button" onClick={loadBoard}>Reîncarcă</button>
          <button type="button" className="button button-primary" onClick={() => setCreateOpen(true)}>
            + Sarcină nouă
          </button>
        </div>
      </div>

      <div className="board-columns" role="region" aria-label="Coloanele panoului">
        {board.columns.map((column) => {
          const state = columnsState[column.status] || { items: [], total: 0, page: 1, loadingMore: false, error: null }
          const hasMore = state.items.length < state.total

          return (
            <section className="board-column" key={column.id} aria-label={column.title}>
              <header className="board-column-header">
                <h2>{column.title}</h2>
                <span className="board-column-count" title={`${state.items.length} afișate din ${state.total}`}>
                  {state.total}
                </span>
              </header>

              {state.error && (
                <ErrorMessage
                  error={state.error}
                  onRetry={() => handleRetryColumn(column.status)}
                />
              )}

              <div className="board-column-list">
                {!state.error && state.items.length === 0 && (
                  <p className="board-column-empty">Nicio sarcină</p>
                )}

                {state.items.map((task) => (
                  <TaskCard key={task.id} task={task} onSelect={handleSelectTask} />
                ))}
              </div>

              {hasMore && (
                <button
                  type="button"
                  className="button board-load-more"
                  onClick={() => handleLoadMore(column.status)}
                  disabled={state.loadingMore}
                >
                  {state.loadingMore
                    ? 'Se încarcă...'
                    : `Încarcă mai multe (${state.items.length}/${state.total})`}
                </button>
              )}
            </section>
          )
        })}
      </div>

      {createOpen && (
        <CreateTaskDialog
          boardId={board.id}
          members={members}
          currentUser={user}
          isManager={board.role === 'MANAGER'}
          onCreated={handleTaskCreated}
          onClose={() => setCreateOpen(false)}
        />
      )}

      {selectedTaskId && (
        <TaskDialog
          key={selectedTaskId}
          taskId={selectedTaskId}
          liveTask={liveSelectedTask}
          columns={board.columns}
          members={members}
          currentUser={user}
          isManager={board.role === 'MANAGER'}
          onTaskUpdated={handleTaskUpdated}
          onTaskDeleted={handleTaskDeleted}
          onClose={handleCloseTask}
        />
      )}
    </section>
  )
}

export default Board
