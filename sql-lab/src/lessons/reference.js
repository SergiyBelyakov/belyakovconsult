// Довідник SQL (діалект SQLite): розділи, синтаксис, коротке пояснення й приклад, який можна запустити.
const t = (uk, en) => [uk, en];

export const REFERENCE = [
  {
    id: 'query', title: t('Запит', 'Query'),
    items: [
      { name: 'SELECT … FROM', syntax: 'SELECT col, expr AS alias FROM table;', about: t('Які стовпці й вирази показати і з якої таблиці.', 'Which columns and expressions to show, and from which table.'), schema: 'sales', example: 'SELECT name, list_price FROM products;' },
      { name: 'WHERE', syntax: 'WHERE a = 1 AND (b > 2 OR c IN (3, 4))', about: t('Відбір рядків за умовою. Логіка AND, OR, NOT; дужки задають порядок.', 'Filters rows by a condition. AND, OR, NOT logic; brackets set the order.'), schema: 'sales', example: 'SELECT * FROM products WHERE category_id IN (1, 2) AND list_price < 60;' },
      { name: 'BETWEEN, LIKE, IN', syntax: "x BETWEEN 1 AND 10\nname LIKE 'K%'\nid IN (1, 2, 3)", about: t('Діапазон включно з межами, шаблон тексту (% будь-які символи, _ один), належність до списку.', 'A range including both ends, a text pattern (% any characters, _ one), membership in a list.'), schema: 'sales', example: "SELECT full_name FROM customers WHERE full_name LIKE '{К|K}%' LIMIT 10;" },
      { name: 'ORDER BY, LIMIT, OFFSET', syntax: 'ORDER BY a DESC, b\nLIMIT 10 OFFSET 20', about: t('Сортування і сторінки результату. Без ORDER BY порядок не гарантований.', 'Sorting and paging of the result. Without ORDER BY the order is not guaranteed.'), schema: 'sales', example: 'SELECT name, list_price FROM products ORDER BY list_price DESC LIMIT 5 OFFSET 5;' },
      { name: 'DISTINCT', syntax: 'SELECT DISTINCT a, b FROM t;', about: t('Прибирає повтори в результаті.', 'Removes duplicates from the result.'), schema: 'sales', example: 'SELECT DISTINCT segment FROM customers;' },
      { name: t('Порядок виконання', 'Order of execution'), syntax: 'FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT', about: t('Так база обробляє запит логічно. Тому WHERE не бачить агрегатів, а ORDER BY бачить псевдоніми з SELECT.', 'This is the logical order in which the database processes a query. That is why WHERE cannot see aggregates while ORDER BY can see SELECT aliases.') },
    ],
  },
  {
    id: 'expr', title: t('Вирази й функції', 'Expressions and functions'),
    items: [
      { name: t('Арифметика', 'Arithmetic'), syntax: 'a + b, a - b, a * b, a / b, a % b', about: t('Ділення цілих дає ціле: 7 / 2 = 3. Для частки множте на 1.0.', 'Integer division gives an integer: 7 / 2 = 3. Multiply by 1.0 for a share.'), example: 'SELECT 7 / 2 AS int_div, 7 * 1.0 / 2 AS real_div, round(2.0 / 3, 2) AS rounded;' },
      { name: 'CASE', syntax: 'CASE WHEN c1 THEN v1 WHEN c2 THEN v2 ELSE v3 END', about: t('Значення за умовою. Також iif(умова, так, ні).', 'A value by condition. Also iif(condition, yes, no).'), schema: 'sales', example: "SELECT name, iif(list_price >= 100, 'premium', 'regular') AS band FROM products LIMIT 10;" },
      { name: 'NULL', syntax: 'x IS NULL, x IS NOT NULL\ncoalesce(x, 0), nullif(x, 0), ifnull(x, 0)', about: t('Перевірка порожніх значень, заміна NULL і захист від ділення на нуль.', 'Checking empty values, replacing NULL and avoiding division by zero.'), schema: 'sales', example: "SELECT count(*) - count(email) AS empty_emails FROM customers;" },
      { name: t('Текст', 'Text'), syntax: "a || b, upper(s), lower(s), length(s)\nsubstr(s, 1, 3), trim(s), replace(s, 'a', 'b'), instr(s, 'x')", about: t('Склеювання, регістр, довжина, частина рядка, заміна, пошук позиції.', 'Concatenation, case, length, substring, replacement, finding a position.'), schema: 'community', example: "SELECT upper(name) || ' · ' || kind AS label, length(name) AS len FROM settlements;" },
      { name: t('Дати', 'Dates'), syntax: "date('2026-06-30', '-1 month')\nstrftime('%Y-%m', d), strftime('%w', d)\njulianday(b) - julianday(a)", about: t('Дати зберігаються текстом РРРР-ММ-ДД. %Y рік, %m місяць, %d день, %w день тижня (0 неділя).', 'Dates are stored as text YYYY-MM-DD. %Y year, %m month, %d day, %w weekday (0 is Sunday).'), example: "SELECT date('2026-06-30', '-1 month') AS month_ago, strftime('%w', '2026-06-30') AS weekday, julianday('2026-06-30') - julianday('2026-01-01') AS days;" },
      { name: t('Числа', 'Numbers'), syntax: 'round(x, 2), abs(x), max(a, b), min(a, b)\nCAST(x AS INTEGER), CAST(x AS REAL)', about: t('Округлення, модуль, більше й менше з двох значень, зміна типу.', 'Rounding, absolute value, the larger and smaller of two values, type conversion.'), example: "SELECT round(3.14159, 2), abs(-5), max(3, 7), CAST('42' AS INTEGER) + 1;" },
    ],
  },
  {
    id: 'agg', title: t('Агрегати', 'Aggregates'),
    items: [
      { name: 'COUNT, SUM, AVG, MIN, MAX', syntax: 'count(*), count(col), count(DISTINCT col)\nsum(x), avg(x), min(x), max(x)', about: t('Згортають рядки в одне значення. count(col) пропускає NULL.', 'Collapse rows into one value. count(col) skips NULLs.'), schema: 'sales', example: 'SELECT count(*), count(DISTINCT customer_id), min(order_date), max(order_date) FROM orders;' },
      { name: 'GROUP BY', syntax: 'SELECT g, count(*) FROM t GROUP BY g;', about: t('Підсумки окремо для кожної групи.', 'Totals separately for each group.'), schema: 'sales', example: 'SELECT store_id, count(*) AS orders FROM orders GROUP BY store_id;' },
      { name: 'HAVING', syntax: 'GROUP BY g HAVING count(*) > 10', about: t('Фільтр груп після групування.', 'Filters groups after grouping.'), schema: 'procurement', example: 'SELECT supplier_id, count(*) FROM contracts GROUP BY supplier_id HAVING count(*) >= 15;' },
      { name: 'FILTER, group_concat', syntax: 'count(*) FILTER (WHERE cond)\ngroup_concat(col, \', \')', about: t('Умовний агрегат і склеювання значень групи в один рядок.', 'A conditional aggregate and joining a group’s values into one string.'), schema: 'sales', example: "SELECT region_id, count(*) FILTER (WHERE format = '{супермаркет|supermarket}') AS supermarkets, group_concat(name, ', ') AS stores FROM stores GROUP BY region_id;" },
    ],
  },
  {
    id: 'join', title: t('З’єднання', 'Joins'),
    items: [
      { name: 'INNER JOIN', syntax: 'FROM a JOIN b ON b.a_id = a.id', about: t('Лише рядки з парою в обох таблицях.', 'Only rows with a match in both tables.'), schema: 'sales', example: 'SELECT s.name, r.name AS region FROM stores s JOIN regions r ON r.region_id = s.region_id;' },
      { name: 'LEFT JOIN', syntax: 'FROM a LEFT JOIN b ON b.a_id = a.id', about: t('Усі рядки лівої таблиці; без пари стовпці правої NULL. З WHERE b.id IS NULL знаходить рядки без пари.', 'All rows of the left table; without a match the right columns are NULL. With WHERE b.id IS NULL it finds rows without a match.'), schema: 'sales', example: 'SELECT s.name, count(o.order_id) FROM stores s LEFT JOIN orders o ON o.store_id = s.store_id GROUP BY s.name;' },
      { name: 'RIGHT, FULL OUTER JOIN', syntax: 'FROM a FULL OUTER JOIN b ON …', about: t('Усі рядки правої таблиці або обох. SQLite підтримує з версії 3.39.', 'All rows of the right table or of both. Supported by SQLite since 3.39.'), schema: 'community', example: 'SELECT s.name, p.name AS point FROM settlements s FULL OUTER JOIN service_points p ON p.settlement_id = s.settlement_id;' },
      { name: t('Самоз’єднання', 'Self-join'), syntax: 'FROM t a JOIN t b ON b.k = a.k AND b.id > a.id', about: t('Таблиця з’єднується сама з собою: пари в одному замовленні, дублікати.', 'A table joined to itself: pairs within one order, duplicates.'), schema: 'community', example: 'SELECT a.resident_id, b.resident_id, a.full_name, a.birth_date FROM residents a JOIN residents b ON b.full_name = a.full_name AND b.birth_date = a.birth_date AND b.resident_id > a.resident_id;' },
      { name: 'USING', syntax: 'FROM a JOIN b USING (id)', about: t('Скорочення, коли ключ в обох таблицях має однакове ім’я.', 'A shortcut when the key has the same name in both tables.'), schema: 'programme', example: 'SELECT p.name, r.name AS region FROM partners p JOIN regions r USING (region_id);' },
    ],
  },
  {
    id: 'sub', title: t('Підзапити й множини', 'Subqueries and sets'),
    items: [
      { name: t('Скалярний підзапит', 'Scalar subquery'), syntax: 'WHERE x > (SELECT avg(x) FROM t)', about: t('Повертає одне значення і стоїть замість числа.', 'Returns one value and stands in place of a number.'), schema: 'procurement', example: 'SELECT count(*) FROM contracts WHERE amount > (SELECT avg(amount) FROM contracts);' },
      { name: 'IN, EXISTS', syntax: 'WHERE id IN (SELECT …)\nWHERE EXISTS (SELECT 1 FROM … WHERE …)', about: t('Належність до списку і наявність хоча б одного рядка.', 'Membership in a list and the existence of at least one row.'), schema: 'procurement', example: '-- {учасники, які не виграли жодного договору|bidders that never won a contract}\nSELECT name FROM suppliers s\nWHERE NOT EXISTS (SELECT 1 FROM contracts c WHERE c.supplier_id = s.supplier_id);' },
      { name: 'UNION, INTERSECT, EXCEPT', syntax: 'SELECT … UNION [ALL] SELECT …', about: t('Об’єднання, перетин і різниця результатів з однаковою кількістю стовпців.', 'Union, intersection and difference of results with the same number of columns.'), schema: 'community', example: 'SELECT settlement_id FROM settlements EXCEPT SELECT settlement_id FROM service_points;' },
    ],
  },
  {
    id: 'analytics', title: t('Аналітика', 'Analytics'),
    items: [
      { name: 'WITH (CTE)', syntax: 'WITH a AS (SELECT …), b AS (SELECT … FROM a)\nSELECT … FROM b;', about: t('Іменовані кроки запиту.', 'Named steps of a query.'), schema: 'programme', example: 'WITH x AS (SELECT activity_id, count(*) AS n FROM distributions GROUP BY activity_id)\nSELECT a.name, x.n FROM x JOIN activities a USING (activity_id);' },
      { name: 'WITH RECURSIVE', syntax: 'WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM c WHERE x < 10)', about: t('Рядки крок за кроком: календарі, ієрархії. Потрібна умова зупинки.', 'Rows step by step: calendars, hierarchies. A stop condition is required.'), example: "WITH RECURSIVE d(day) AS (SELECT '2026-06-01' UNION ALL SELECT date(day, '+1 day') FROM d WHERE day < '2026-06-07') SELECT day FROM d;" },
      { name: 'row_number, rank, dense_rank', syntax: 'row_number() OVER (PARTITION BY g ORDER BY x DESC)', about: t('Нумерація й місця всередині групи без згортання рядків.', 'Numbering and ranks within a group without collapsing rows.'), schema: 'sales', example: 'SELECT category_id, name, list_price, rank() OVER (PARTITION BY category_id ORDER BY list_price DESC) AS place FROM products;' },
      { name: 'sum() OVER, avg() OVER', syntax: 'sum(x) OVER (ORDER BY d)\navg(x) OVER (ORDER BY d ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)', about: t('Накопичувальні підсумки, ковзні середні, частка від підсумку групи.', 'Running totals, moving averages, share of a group total.'), schema: 'sales', example: 'SELECT name, list_price, round(100.0 * list_price / sum(list_price) OVER (PARTITION BY category_id), 1) AS share_in_category FROM products;' },
      { name: 'lag, lead, first_value', syntax: 'lag(x, 1) OVER (ORDER BY d)\nfirst_value(x) OVER (PARTITION BY g ORDER BY d)', about: t('Значення з попереднього, наступного чи першого рядка вікна.', 'The value from the previous, next or first row of the window.'), schema: 'community', example: "SELECT strftime('%Y-%m', submitted_on) AS m, count(*) AS n, count(*) - lag(count(*)) OVER (ORDER BY strftime('%Y-%m', submitted_on)) AS change FROM requests GROUP BY m;" },
      { name: 'ntile, percent_rank', syntax: 'ntile(4) OVER (ORDER BY x)\npercent_rank() OVER (ORDER BY x)', about: t('Поділ на рівні групи (квартилі) і відносне місце від 0 до 1.', 'Splitting into equal groups (quartiles) and a relative rank from 0 to 1.'), schema: 'procurement', example: 'SELECT contract_id, amount, ntile(4) OVER (ORDER BY amount) AS quartile FROM contracts LIMIT 20;' },
    ],
  },
  {
    id: 'dml', title: t('Зміна даних (пісочниця)', 'Changing data (sandbox)'),
    items: [
      { name: 'INSERT', syntax: 'INSERT INTO t (a, b) VALUES (1, 2), (3, 4);\nINSERT INTO t SELECT …;', about: t('Додати рядки значеннями або результатом запиту.', 'Add rows from values or from a query result.'), schema: 'sales', write: true, example: "INSERT INTO categories (category_id, name) VALUES (9, '{Корм для тварин|Pet food}') RETURNING *;" },
      { name: 'UPDATE', syntax: 'UPDATE t SET a = a * 1.1 WHERE cond;', about: t('Змінити рядки. Без WHERE змінює всю таблицю.', 'Change rows. Without WHERE it changes the whole table.'), schema: 'sales', write: true, example: 'UPDATE products SET list_price = list_price + 1 WHERE product_id = 1 RETURNING product_id, list_price;' },
      { name: 'DELETE', syntax: 'DELETE FROM t WHERE cond;', about: t('Видалити рядки. Спершу запустіть SELECT з тією самою умовою.', 'Delete rows. Run a SELECT with the same condition first.'), schema: 'sales', write: true, example: "DELETE FROM orders WHERE status = '{скасовано|cancelled}' AND order_date < '2025-02-01' RETURNING order_id;" },
      { name: t('UPSERT', 'UPSERT'), syntax: 'INSERT … ON CONFLICT (key) DO UPDATE SET b = excluded.b;', about: t('Вставити або оновити, якщо ключ уже є.', 'Insert, or update if the key already exists.'), schema: 'sales', write: true, example: "INSERT INTO regions (region_id, name) VALUES (1, '{Київ|Kyiv}') ON CONFLICT (region_id) DO UPDATE SET name = excluded.name RETURNING *;" },
      { name: 'BEGIN, COMMIT, ROLLBACK', syntax: 'BEGIN; …; COMMIT;   -- або ROLLBACK;', about: t('Кілька змін як одна: усі або жодної.', 'Several changes as one: all or none.'), schema: 'sales', write: true, example: 'BEGIN;\nDELETE FROM order_items WHERE order_id = 10001;\nSELECT count(*) FROM order_items WHERE order_id = 10001;\nROLLBACK;' },
      { name: 'CREATE TABLE, VIEW, INDEX', syntax: 'CREATE TABLE t (id INTEGER PRIMARY KEY, name TEXT NOT NULL);\nCREATE VIEW v AS SELECT …;\nCREATE INDEX i ON t (col);', about: t('Нові таблиці, представлення й індекси для швидкого пошуку.', 'New tables, views and indexes for fast lookups.'), schema: 'sales', write: true, example: 'CREATE INDEX IF NOT EXISTS idx_orders_date ON orders (order_date);\nEXPLAIN QUERY PLAN SELECT * FROM orders WHERE order_date = \'2026-06-01\';' },
    ],
  },
  {
    id: 'sqlite', title: t('Особливості SQLite', 'SQLite specifics'),
    items: [
      { name: t('Типи даних', 'Data types'), syntax: 'INTEGER, REAL, TEXT, BLOB, NULL', about: t('Типи динамічні: стовпець має «спорідненість», але значення може бути іншого типу. Дат і логічного типу немає: дати текстом, true і false як 1 і 0.', 'Types are dynamic: a column has an affinity, but a value may be of another type. There is no date or boolean type: dates are text, true and false are 1 and 0.'), example: "SELECT typeof(1), typeof(1.5), typeof('x'), typeof(NULL), 3 > 2 AS bool_as_int;" },
      { name: 'EXPLAIN QUERY PLAN', syntax: 'EXPLAIN QUERY PLAN SELECT …;', about: t('Показує, як база виконуватиме запит: сканування таблиці чи пошук за індексом.', 'Shows how the database will run a query: a table scan or an index search.'), schema: 'sales', example: 'EXPLAIN QUERY PLAN SELECT * FROM orders o JOIN order_items i ON i.order_id = o.order_id WHERE o.order_id = 10050;' },
      { name: t('Опис таблиць', 'Describing tables'), syntax: "SELECT * FROM pragma_table_info('orders');\nSELECT name, sql FROM sqlite_schema;", about: t('Стовпці таблиці й тексти CREATE з системного каталогу. Читати дозволено, змінювати ні.', 'Table columns and CREATE statements from the system catalogue. Reading is allowed, changing is not.'), schema: 'sales', example: "SELECT name, type, pk FROM pragma_table_info('order_items');" },
    ],
  },
];
