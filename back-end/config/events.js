const HEARTBEAT_MS = 25 * 1000;

// Registru in memorie: projectId -> Set<{ userId, projectId, res, heartbeat }>
const projectClients = new Map();

const removeClient = (client) => {
    clearInterval(client.heartbeat);
    const clients = projectClients.get(client.projectId);
    if (!clients) {
        return;
    }
    clients.delete(client);
    if (clients.size === 0) {
        projectClients.delete(client.projectId);
    }
};

const closeClient = (client) => {
    removeClient(client);
    if (!client.res.writableEnded && !client.res.destroyed) {
        client.res.end();
    }
};

const writeFrame = (res, event, data) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
};

export const addClient = (projectId, userId, res) => {
    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.setTimeout?.(0);
    res.flushHeaders?.();

    const heartbeat = setInterval(() => {
        if (res.writableEnded || res.destroyed) {
            removeClient(client);
            return;
        }
        try {
            res.write(': ping\n\n');
        } catch {
            removeClient(client);
        }
    }, HEARTBEAT_MS);
    heartbeat.unref?.();

    const client = { userId, projectId, res, heartbeat };

    let clients = projectClients.get(projectId);
    if (!clients) {
        clients = new Set();
        projectClients.set(projectId, clients);
    }
    clients.add(client);

    res.on('close', () => removeClient(client));
    res.on('error', () => removeClient(client));

    // Confirmam clientului ca fluxul este activ
    writeFrame(res, 'connected', { projectId, sentAt: Date.now() });
    return client;
};

// Se apeleaza doar dupa commit-ul tranzactiei
export const emitProjectEvent = (projectId, type, data) => {
    const clients = projectClients.get(projectId);
    if (!clients || clients.size === 0) {
        return 0;
    }

    const payload = { type, projectId, data, sentAt: Date.now() };
    let sent = 0;

    for (const client of Array.from(clients)) {
        if (client.res.writableEnded || client.res.destroyed) {
            removeClient(client);
            continue;
        }
        try {
            writeFrame(client.res, type, payload);
            sent += 1;
        } catch {
            removeClient(client);
        }
    }
    return sent;
};

export const disconnectMember = (projectId, userId) => {
    const clients = projectClients.get(projectId);
    if (!clients) {
        return;
    }
    for (const client of Array.from(clients)) {
        if (client.userId === userId) {
            closeClient(client);
        }
    }
};

export const disconnectProject = (projectId) => {
    const clients = projectClients.get(projectId);
    if (!clients) {
        return;
    }
    for (const client of Array.from(clients)) {
        closeClient(client);
    }
};

export const disconnectUser = (userId) => {
    for (const clients of Array.from(projectClients.values())) {
        for (const client of Array.from(clients)) {
            if (client.userId === userId) {
                closeClient(client);
            }
        }
    }
};

export const getConnectionCount = (projectId) => {
    if (projectId !== undefined) {
        return projectClients.get(projectId)?.size || 0;
    }
    let total = 0;
    for (const clients of projectClients.values()) {
        total += clients.size;
    }
    return total;
};
