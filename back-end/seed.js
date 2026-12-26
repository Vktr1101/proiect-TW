// Date de test: 25 de utilizatori, 3 proiecte, 1.000 de sarcini, 3.000 de comentarii.
// Rulare: node seed.js (tabelele trebuie sa existe). Nu sterge nimic.
import { Op } from 'sequelize';
import {
    db, User, Project, ProjectMember, Board, BoardColumn, Task, Comment, ActivityEvent
} from './models/index.js';
import { TASK_PRIORITIES, TASK_STATUSES } from './models/task.js';

const USERS = 25;
const COMMENTS = 3000;
// Primul proiect ii are pe toti, pentru testul cu 20 de clienti conectati
const PROJECTS = [
    { name: 'Demo: Aplicatie web', users: [0, 25], tasks: 600 },
    { name: 'Demo: Licenta', users: [0, 10], tasks: 200 },
    { name: 'Demo: Eveniment', users: [10, 20], tasks: 200 }
];
const BOARDS = ['Dezvoltare', 'Organizare'];
const COLUMN_TITLES = {
    TODO: 'De facut',
    IN_PROGRESS: 'In lucru',
    BLOCKED: 'Blocat',
    IN_REVIEW: 'In verificare',
    DONE: 'Gata'
};
const ACTIONS = ['Scrie', 'Verifica', 'Corecteaza', 'Pregateste', 'Actualizeaza'];
const SUBJECTS = ['documentatia', 'pagina principala', 'testele', 'prezentarea', 'lista de invitati', 'raportul'];

// Generator cu punct de pornire fix: aceleasi alegeri la fiecare rulare
let state = 2026;
const random = (max) => {
    state = (state * 48271) % 2147483647;
    return state % max;
};
const pick = (list) => list[random(list.length)];

const dueDate = () => {
    const date = new Date();
    date.setDate(date.getDate() + random(90) - 30);
    return date.toISOString().slice(0, 10);
};

const createUsers = async (transaction) => {
    await User.bulkCreate(Array.from({ length: USERS }, (_, i) => ({
        googleSub: `seed-${i + 1}`,
        email: `demo${i + 1}@demo.test`,
        name: `Utilizator Demo ${i + 1}`
    })), { transaction });
    // MySQL nu intoarce id-urile la bulkCreate, deci le citim
    return User.findAll({ where: { googleSub: { [Op.like]: 'seed-%' } }, order: ['id'], transaction });
};

const createProject = async ({ name, tasks }, members, realUsers, transaction) => {
    const project = await Project.create(
        { name, description: 'Proiect cu date de test', createdById: members[0].id },
        { transaction }
    );
    await ProjectMember.bulkCreate([
        ...members.map((user, i) => ({ projectId: project.id, userId: user.id, role: i < 2 ? 'MANAGER' : 'MEMBER' })),
        ...realUsers.map((user) => ({ projectId: project.id, userId: user.id, role: 'MANAGER' }))
    ], { transaction });

    const boards = [];
    for (const boardName of BOARDS) {
        const board = await Board.create({ projectId: project.id, name: boardName }, { transaction });
        await BoardColumn.bulkCreate(TASK_STATUSES.map((status, position) => ({
            boardId: board.id, status, title: COLUMN_TITLES[status], position
        })), { transaction });
        boards.push(board);
    }

    await Task.bulkCreate(Array.from({ length: tasks }, (_, i) => {
        const status = pick(TASK_STATUSES);
        // O sarcina pornita are mereu responsabil
        const hasAssignee = status !== 'TODO' || random(2) === 0;
        return {
            boardId: boards[i % boards.length].id,
            title: `${pick(ACTIONS)} ${pick(SUBJECTS)} #${i + 1}`,
            description: 'Sarcina generata automat',
            status,
            priority: pick(TASK_PRIORITIES),
            dueDate: random(4) === 0 ? null : dueDate(),
            assigneeId: hasAssignee ? pick(members).id : null,
            createdById: pick(members).id,
            statusReason: status === 'BLOCKED' ? 'Asteptam un raspuns' : null
        };
    }), { transaction });

    const created = await Task.findAll({
        where: { boardId: boards.map((board) => board.id) }, order: ['id'], transaction
    });
    await ActivityEvent.bulkCreate(created.map((task) => ({
        projectId: project.id,
        taskId: task.id,
        actorId: task.createdById,
        type: 'TASK_CREATED',
        payload: { title: task.title }
    })), { transaction });
    return created.map((task) => ({ id: task.id, members }));
};

const seed = async () => {
    db.options.logging = false;
    if (await User.count({ where: { googleSub: 'seed-1' } })) {
        console.log('Datele de test exista deja. Pentru unele noi, foloseste intai /reset.');
        return;
    }

    await db.transaction(async (transaction) => {
        const realUsers = await User.findAll({ transaction });
        const users = await createUsers(transaction);

        const tasks = [];
        for (const config of PROJECTS) {
            const members = users.slice(...config.users);
            tasks.push(...await createProject(config, members, realUsers, transaction));
        }

        await Comment.bulkCreate(Array.from({ length: COMMENTS }, (_, i) => {
            const task = pick(tasks);
            return { taskId: task.id, authorId: pick(task.members).id, body: `Comentariu de test ${i + 1}` };
        }), { transaction });

        console.log(`Date create in ${db.config.database}. Conturi reale adaugate ca manageri: ${realUsers.length}`);
    });
};

try {
    await seed();
} catch (err) {
    console.log('Eroare la crearea datelor de test:', err.message);
    process.exitCode = 1;
} finally {
    await db.close();
}
