import { DataTypes } from 'sequelize';
import sequelize from '../lib/sequelize.js';

const SiteSetting = sequelize.define('SiteSetting', {
  key: {
    type: DataTypes.STRING,
    primaryKey: true,
    allowNull: false,
  },
  value: {
    type: DataTypes.TEXT,
    allowNull: false,
    defaultValue: '{}',
  },
}, {
  tableName: 'site_settings',
  timestamps: true,
});

export default SiteSetting;
