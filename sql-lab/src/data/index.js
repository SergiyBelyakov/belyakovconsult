// Чотири тестові схеми за напрямами Лабораторії даних
import * as sales from './sales.js';
import * as community from './community.js';
import * as procurement from './procurement.js';
import * as programme from './programme.js';

export const SCHEMAS = { sales, community, procurement, programme };
export const SCHEMA_IDS = Object.keys(SCHEMAS);
export const SCHEMA_INFO = Object.fromEntries(SCHEMA_IDS.map((id) => [id, SCHEMAS[id].info]));
