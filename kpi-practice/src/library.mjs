// Повна бібліотека: 50 перших кейсів (cases.mjs) і 100 нових (cases-b … cases-f),
// впорядкована за темами. Пастки перших 50 кейсів задано тут, у нових вони в самих кейсах.
import { cases as base, groups as baseGroups, periods as basePeriods } from './cases.mjs';
import { cases as b } from './cases-b.mjs';
import { cases as c } from './cases-c.mjs';
import { cases as d } from './cases-d.mjs';
import { cases as e } from './cases-e.mjs';
import { cases as f } from './cases-f.mjs';
import { t } from './dsl.mjs';

export const groups = {
  ...baseGroups,
  digital: { label: t('Цифровий продукт', 'Digital product', 'Produto digital'), owner: t('Продакт-менеджер', 'Product manager', 'Gestor de produto') },
  production: { label: t('Виробництво', 'Manufacturing', 'Produção'), owner: t('Керівник виробництва', 'Head of production', 'Diretor de produção') },
  procurement: { label: t('Закупівлі', 'Procurement', 'Compras'), owner: t('Керівник закупівель', 'Head of procurement', 'Responsável de compras') },
  it: { label: t('ІТ-сервіси', 'IT services', 'Serviços de TI'), owner: t('Керівник ІТ-операцій', 'Head of IT operations', 'Responsável de operações de TI') },
  health: { label: t('Охорона здоров’я', 'Healthcare', 'Saúde'), owner: t('Медичний директор', 'Medical director', 'Diretor clínico') },
};

export const periods = {
  ...basePeriods,
  ytdApr: t('З початку 2026 року по 30 квітня', 'Year to date, to 30 April 2026', 'Desde o início de 2026 até 30 de abril'),
  may: t('Травень 2026', 'May 2026', 'Maio de 2026'),
  h1: t('І півріччя 2026', 'First half of 2026', '1.º semestre de 2026'),
  y2025: t('2025 рік', 'Year 2025', 'Ano de 2025'),
  endJun: t('Станом на 30 червня 2026', 'As of 30 June 2026', 'Em 30 de junho de 2026'),
  week: t('Тиждень з 18 по 24 травня 2026', 'Week of 18 to 24 May 2026', 'Semana de 18 a 24 de maio de 2026'),
  season: t('Опалювальний сезон 2025/2026', 'Heating season 2025/2026', 'Época de aquecimento 2025/2026'),
  marchDischarge: t('Виписки березня, 30 днів після виписки', 'March discharges, 30 days after discharge', 'Altas de março, 30 dias após a alta'),
  mayCohort: t('Травнева когорта, 7 днів від реєстрації', 'May cohort, 7 days from sign-up', 'Coorte de maio, 7 dias após o registo'),
  grant: t('Гранти 2025 року, 12 місяців після виплати', '2025 grants, 12 months after payment', 'Subvenções de 2025, 12 meses após o pagamento'),
  twelve: t('12 місяців до 31 травня 2026', '12 months to 31 May 2026', '12 meses até 31 de maio de 2026'),
};

const BASE_TRAPS = {
  'shipment-volume': 'period', 'net-revenue': 'gross', 'average-order-value': 'weight', 'quote-win-rate': 'period', 'same-store-growth': 'scope',
  'gross-margin': 'base', 'overdue-receivables': 'gross', 'budget-execution': 'period', 'operating-cash-flow': 'scope', 'cash-runway': 'gross',
  'unique-buyers': 'unit', 'repeat-purchase-60d': 'period', 'paid-cac': 'base', 'subscription-churn': 'base', 'email-click-rate': 'unit',
  'on-time-orders': 'base', 'median-resolution-time': 'stat', 'first-response-sla': 'base', 'first-contact-resolution': 'period', 'aged-open-backlog': 'scope',
  'unit-fill-rate': 'unit', 'available-stock-today': 'stock', 'stockout-hours': 'weight', 'inventory-turnover': 'stock', 'cost-per-kilometre': 'weight',
  'active-fte': 'unit', 'voluntary-turnover': 'scope', 'sick-absence-rate': 'base', 'training-completion': 'unit', 'billable-utilisation': 'base',
  'required-field-completeness': 'scope', 'birth-date-validity': 'base', 'duplicate-row-rate': 'unit', 'customer-key-integrity': 'scope', 'refresh-freshness-sla': 'base',
  'population-within-30-minutes': 'weight', 'service-users-per-thousand': 'unit', 'older-adult-coverage': 'base', 'unmet-eligible-need': 'base', 'appointment-slot-use': 'plan',
  'verified-target-attainment': 'plan', 'change-in-percentage-points': 'stat', 'verified-unit-cost': 'plan', 'difference-in-differences': 'stat', 'actual-local-cofunding': 'base',
  'forecast-mae': 'stat', 'forecast-wape': 'weight', 'experiment-absolute-uplift': 'stat', 'forecast-signed-bias': 'base', 'prediction-interval-coverage': 'plan',
};

const all = [...base.map((x) => ({ ...x, trap: BASE_TRAPS[x.id] })), ...b, ...c, ...d, ...e, ...f];
const order = Object.keys(groups);
export const cases = order.flatMap((g) => all.filter((x) => x.group === g));
