import db from '../config/db.js';
import User from './user.js';
import Project from './project.js';
import ProjectMember from './projectMember.js';
import Board from './board.js';
import BoardColumn from './boardColumn.js';
import Task from './task.js';
import Comment from './comment.js';
import ActivityEvent from './activityEvent.js';

// Leaga parintele de copil prin aceeasi cheie externa, in ambele sensuri
const link = (Parent, Child, foreignKey, onDelete, childrenAs, parentAs) => {
    const options = { foreignKey, onDelete, onUpdate: 'CASCADE' };
    Parent.hasMany(Child, { ...options, as: childrenAs });
    Child.belongsTo(Parent, { ...options, as: parentAs });
};

// Stergerea unui proiect sterge tot ce contine
link(Project, ProjectMember, 'projectId', 'CASCADE', 'memberships', 'project');
link(Project, Board, 'projectId', 'CASCADE', 'boards', 'project');
link(Project, ActivityEvent, 'projectId', 'CASCADE', 'events', 'project');
link(Board, BoardColumn, 'boardId', 'CASCADE', 'columns', 'board');
link(Board, Task, 'boardId', 'CASCADE', 'tasks', 'board');
link(Task, Comment, 'taskId', 'CASCADE', 'comments', 'task');

// Un utilizator nu poate fi sters cat timp exista date legate de el
link(User, Project, 'createdById', 'RESTRICT', 'createdProjects', 'creator');
link(User, ProjectMember, 'userId', 'RESTRICT', 'memberships', 'user');
link(User, Task, 'assigneeId', 'RESTRICT', 'assignedTasks', 'assignee');
link(User, Task, 'createdById', 'RESTRICT', 'createdTasks', 'creator');
link(User, Comment, 'authorId', 'RESTRICT', 'comments', 'author');
link(User, ActivityEvent, 'actorId', 'RESTRICT', 'events', 'actor');

export {
    db,
    User,
    Project,
    ProjectMember,
    Board,
    BoardColumn,
    Task,
    Comment,
    ActivityEvent
};
