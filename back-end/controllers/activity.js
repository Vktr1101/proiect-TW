import { ActivityEvent } from '../models/index.js';

// Tranzactia este obligatorie: istoricul se salveaza odata cu modificarea sau deloc
const logEvent = (transaction, { projectId, taskId = null, actorId, type, payload = null }) =>
    ActivityEvent.create({ projectId, taskId, actorId, type, payload }, { transaction });

export default { logEvent };
