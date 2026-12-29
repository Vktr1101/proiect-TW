// Arata o eroare venita din lib/api.js; cu onRetry apare si butonul de reincercare
function ErrorMessage({ error, onRetry }) {
  if (!error) {
    return null
  }
  // La erorile de validare, details este lista campurilor gresite
  const fields = Array.isArray(error.details) ? error.details : []

  return (
    <div className="error-message" role="alert">
      <p>{error.message}</p>
      {fields.length > 0 && (
        <ul>
          {fields.map(({ field, message }) => <li key={`${field}-${message}`}>{message}</li>)}
        </ul>
      )}
      {onRetry && <button type="button" className="button" onClick={onRetry}>Incearca din nou</button>}
    </div>
  )
}

export default ErrorMessage
