import { DataTypes } from 'sequelize';
import sequelize from '../lib/sequelize.js';

const MeetingTask = sequelize.define('MeetingTask', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  meetingType: {
    type: DataTypes.STRING, // 'individual' | 'team'
    allowNull: false,
    defaultValue: 'individual',
  },
  assignedTo: {
    type: DataTypes.STRING, // e.g., Mr. X
    allowNull: false,
  },
  assignedToEmail: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  meetingWith: {
    type: DataTypes.STRING, // e.g., Mr. Y or Team names
    allowNull: false,
  },
  meetingWithEmail: {
    type: DataTypes.STRING, // comma-separated emails
    allowNull: true,
  },
  meetingDate: {
    type: DataTypes.STRING, // YYYY-MM-DD
    allowNull: false,
  },
  meetingTime: {
    type: DataTypes.STRING, // HH:MM
    allowNull: false,
  },
  meetLink: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  agenda: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  status: {
    type: DataTypes.STRING, // 'scheduled' | 'follow_up' | 'closed'
    allowNull: false,
    defaultValue: 'scheduled',
  },
  markedTo: {
    type: DataTypes.TEXT, // JSON array e.g. ["Manager", "Admin"]
    allowNull: false,
    defaultValue: '[]',
  },
  updatesLog: {
    type: DataTypes.TEXT, // JSON array of discussion & task progression entries
    allowNull: false,
    defaultValue: '[]',
  },
  taskItems: {
    type: DataTypes.TEXT, // JSON array of numbered tasks: { id, title, followUpDate, frequency, status, nextDate, discussion, markedTo, updatedAt }
    allowNull: false,
    defaultValue: '[]',
  },
  closedAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  tableName: 'meeting_tasks',
  timestamps: true,
});

export default MeetingTask;
