import { DataTypes } from 'sequelize';
import sequelize from '../lib/sequelize.js';

const TeamMember = sequelize.define('TeamMember', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  phone: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  designation: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  location: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  category: {
    type: DataTypes.STRING, // 'Manager' | 'Colleagues' | 'Admin' | 'Founder / Director' | 'Sales Team' | 'Operations'
    allowNull: false,
    defaultValue: 'Colleagues',
  },
}, {
  tableName: 'team_members',
  timestamps: true,
});

export default TeamMember;
