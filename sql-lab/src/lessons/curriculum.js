// Курс SQL: 5 рівнів, уроки з теорією, прикладами й завданнями з автоматичною перевіркою.
// Текст: [укр, англ]. У SQL вставка {укр|англ} підставляє значення мовою даних (статуси, міста, назви).
// Завдання: ref — еталонний запит; результат користувача порівнюється з еталоном (стовпці, рядки, значення до 0,01).
// ordered: порядок рядків важливий. write: завдання змінює дані; тоді verify показує стан, а зміни відкочуються.
const t = (uk, en) => [uk, en];

export const LEVELS = [
  { id: 1, title: t('Основи', 'Basics'), about: t('Вибрати, відфільтрувати й упорядкувати дані з однієї таблиці. Без попереднього досвіду.', 'Select, filter and sort data from one table. No prior experience needed.') },
  { id: 2, title: t('Підсумки', 'Aggregation'), about: t('Порахувати, скласти, усереднити й розбити на групи: основа будь-якого звіту.', 'Count, sum, average and group: the basis of any report.') },
  { id: 3, title: t('Зв’язки між таблицями', 'Joining tables'), about: t('З’єднання, сиротські записи, пастка множення рядків, підзапити й операції над множинами.', 'Joins, orphan records, the row multiplication trap, subqueries and set operations.') },
  { id: 4, title: t('Аналітика', 'Analytics'), about: t('CTE, віконні функції, накопичувальні підсумки, порівняння з попереднім періодом, рекурсія.', 'CTEs, window functions, running totals, period-over-period change, recursion.') },
  { id: 5, title: t('Якість і зміна даних', 'Data quality and changes'), about: t('Перевірки якості, представлення, INSERT, UPDATE, DELETE, транзакції й безпечний SQL.', 'Quality checks, views, INSERT, UPDATE, DELETE, transactions and safe SQL.') },
];

export const LESSONS = [
  // ———————————————— Рівень 1
  {
    id: 'select', level: 1, schema: 'sales',
    title: t('SELECT: вибрати стовпці', 'SELECT: choose columns'),
    theory: t([
      'Таблиця складається з рядків і стовпців. `SELECT` каже, які стовпці показати, `FROM` з якої таблиці їх узяти.',
      '`*` означає всі стовпці: зручно, щоб роздивитися таблицю, але в робочих запитах краще перелічувати потрібні. `AS` дає стовпцю зрозуміле ім’я, а в `SELECT` можна рахувати вирази: різницю, добуток, округлення.',
      'Регістр ключових слів не важливий, крапка з комою завершує інструкцію. Запустити запит можна кнопкою або клавішами Ctrl+Enter.',
    ], [
      'A table is made of rows and columns. `SELECT` says which columns to show and `FROM` which table to take them from.',
      '`*` means all columns: handy for a first look, but in working queries list the columns you need. `AS` gives a column a clear name, and `SELECT` can compute expressions: a difference, a product, rounding.',
      'Keyword case does not matter, and a semicolon ends a statement. Run a query with the button or Ctrl+Enter.',
    ]),
    syntax: 'SELECT column1, column2 AS alias, expression AS name\nFROM table;',
    examples: [
      { title: t('Перші 5 рядків таблиці товарів', 'First 5 rows of the products table'), sql: 'SELECT *\nFROM products\nLIMIT 5;' },
      { title: t('Маржа одиниці товару', 'Unit margin of each product'), sql: 'SELECT name,\n       list_price,\n       unit_cost,\n       list_price - unit_cost AS margin\nFROM products;' },
    ],
    tasks: [
      { id: 'select-1', text: t('Покажіть назву й місто кожного магазину: стовпці `name` і `city` з таблиці `stores`.', 'Show the name and city of every store: columns `name` and `city` from `stores`.'), hint: t('Два стовпці через кому після SELECT.', 'Two columns separated by a comma after SELECT.'), ref: 'SELECT name, city FROM stores' },
      { id: 'select-2', text: t('Для кожного товару виведіть назву і ціну з ПДВ 20%: `list_price × 1.2`, округлену до 2 знаків.', 'For each product show the name and the price with 20% VAT: `list_price × 1.2`, rounded to 2 decimals.'), hint: t('round(вираз, 2)', 'round(expression, 2)'), ref: 'SELECT name, round(list_price * 1.2, 2) AS price_vat FROM products' },
    ],
  },
  {
    id: 'where', level: 1, schema: 'sales',
    title: t('WHERE: відібрати рядки', 'WHERE: filter rows'),
    theory: t([
      '`WHERE` лишає рядки, для яких умова істинна. Порівняння: `=`, `<>`, `<`, `>`, `<=`, `>=`; логіка: `AND`, `OR`, `NOT`, а дужки задають порядок.',
      '`IN (1, 3)` перевіряє список, `BETWEEN a AND b` діапазон включно з межами, `LIKE` шаблон: `%` означає будь-які символи, `_` один символ.',
      'Текст береться в одинарні лапки. Дати в тренажері зберігаються як текст у форматі РРРР-ММ-ДД, тому їх можна порівнювати як рядки.',
    ], [
      '`WHERE` keeps the rows for which the condition is true. Comparisons: `=`, `<>`, `<`, `>`, `<=`, `>=`; logic: `AND`, `OR`, `NOT`, and brackets set the order.',
      '`IN (1, 3)` checks a list, `BETWEEN a AND b` a range including both ends, `LIKE` a pattern: `%` means any characters, `_` one character.',
      'Text goes in single quotes. Dates in the trainer are stored as text in YYYY-MM-DD format, so they can be compared as strings.',
    ]),
    syntax: "SELECT ...\nFROM table\nWHERE condition AND (a = 1 OR b IN (2, 3))\n  AND date_col BETWEEN '2026-01-01' AND '2026-03-31'\n  AND name LIKE '%text%';",
    examples: [
      { title: t('Товари дорожчі за 150 грн', 'Products above 150 UAH'), sql: 'SELECT name, list_price\nFROM products\nWHERE list_price > 150;' },
      { title: t('Онлайн-замовлення першого тижня червня 2026', 'Online orders in the first week of June 2026'), sql: "SELECT order_id, order_date, channel\nFROM orders\nWHERE order_date BETWEEN '2026-06-01' AND '2026-06-07'\n  AND channel = '{онлайн|online}';" },
    ],
    tasks: [
      { id: 'where-1', text: t('Знайдіть клієнтів сегмента «опт» з міста Львів: `customer_id` і `full_name`.', 'Find customers in the «wholesale» segment from Lviv: `customer_id` and `full_name`.'), hint: t("segment = 'опт' AND city = 'Львів'", "segment = 'wholesale' AND city = 'Lviv'"), ref: "SELECT customer_id, full_name FROM customers WHERE segment = '{опт|wholesale}' AND city = '{Львів|Lviv}'" },
      { id: 'where-2', text: t('Товари категорій 1 і 3 з ціною від 40 до 100 грн включно: `name`, `list_price`.', 'Products in categories 1 and 3 priced from 40 to 100 UAH inclusive: `name`, `list_price`.'), hint: t('category_id IN (...) AND list_price BETWEEN ... AND ...', 'category_id IN (...) AND list_price BETWEEN ... AND ...'), ref: 'SELECT name, list_price FROM products WHERE category_id IN (1, 3) AND list_price BETWEEN 40 AND 100' },
    ],
  },
  {
    id: 'order', level: 1, schema: 'sales',
    title: t('ORDER BY, LIMIT і DISTINCT', 'ORDER BY, LIMIT and DISTINCT'),
    theory: t([
      '`ORDER BY` сортує результат: `ASC` за зростанням (типово), `DESC` за спаданням. Можна сортувати за кількома стовпцями: спершу за першим, при рівності за другим.',
      '`LIMIT n` лишає перші n рядків, `OFFSET k` пропускає k рядків. `DISTINCT` прибирає повтори в результаті.',
      'Без `ORDER BY` порядок рядків не гарантований, навіть якщо зараз він виглядає правильним.',
    ], [
      '`ORDER BY` sorts the result: `ASC` ascending (the default), `DESC` descending. You can sort by several columns: by the first, then by the second for ties.',
      '`LIMIT n` keeps the first n rows and `OFFSET k` skips k rows. `DISTINCT` removes duplicates from the result.',
      'Without `ORDER BY` the order of rows is not guaranteed, even if it looks right now.',
    ]),
    syntax: 'SELECT DISTINCT col\nFROM table\nORDER BY col1 DESC, col2\nLIMIT 10 OFFSET 0;',
    examples: [
      { title: t('П’ять найдорожчих товарів', 'Five most expensive products'), sql: 'SELECT name, list_price\nFROM products\nORDER BY list_price DESC\nLIMIT 5;' },
      { title: t('Міста клієнтів без повторів', 'Customer cities without duplicates'), sql: 'SELECT DISTINCT city\nFROM customers\nORDER BY city;' },
    ],
    tasks: [
      { id: 'order-1', text: t('П’ять найдешевших товарів від найдешевшого: `name`, `list_price`.', 'The five cheapest products, cheapest first: `name`, `list_price`.'), hint: t('ORDER BY без DESC і LIMIT 5', 'ORDER BY without DESC and LIMIT 5'), ref: 'SELECT name, list_price FROM products ORDER BY list_price LIMIT 5', ordered: true },
      { id: 'order-2', text: t('Унікальні формати магазинів за абеткою (один стовпець `format`).', 'Unique store formats in alphabetical order (one column `format`).'), hint: t('DISTINCT і ORDER BY', 'DISTINCT and ORDER BY'), ref: 'SELECT DISTINCT format FROM stores ORDER BY format', ordered: true },
    ],
  },
  {
    id: 'null', level: 1, schema: 'sales',
    title: t('NULL: коли значення немає', 'NULL: when there is no value'),
    theory: t([
      '`NULL` означає «значення невідоме або відсутнє». Будь-яке порівняння з NULL дає NULL, тому `email = NULL` не знайде жодного рядка: треба писати `IS NULL` або `IS NOT NULL`.',
      '`COALESCE(a, b)` повертає перше непорожнє значення, наприклад підставляє «немає» замість NULL. `COUNT(стовпець)` не рахує NULL, а `COUNT(*)` рахує всі рядки.',
      'У таблиці `orders` порожній `customer_id` означає покупку без карти лояльності.',
    ], [
      '`NULL` means "value unknown or missing". Any comparison with NULL gives NULL, so `email = NULL` finds no rows: write `IS NULL` or `IS NOT NULL`.',
      '`COALESCE(a, b)` returns the first non-empty value, for example to show "none" instead of NULL. `COUNT(column)` skips NULLs, while `COUNT(*)` counts every row.',
      'In `orders`, an empty `customer_id` means a purchase without a loyalty card.',
    ]),
    syntax: "WHERE col IS NULL\nWHERE col IS NOT NULL\nSELECT coalesce(col, 'none')",
    examples: [
      { title: t('Замовлення без карти лояльності', 'Orders without a loyalty card'), sql: 'SELECT count(*) AS orders_without_card\nFROM orders\nWHERE customer_id IS NULL;' },
      { title: t('Email або позначка «немає»', 'Email or a "none" label'), sql: "SELECT full_name, coalesce(email, '{немає email|no email}') AS email\nFROM customers\nLIMIT 10;" },
    ],
    tasks: [
      { id: 'null-1', text: t('Скільки клієнтів не мають email? Один стовпець з кількістю.', 'How many customers have no email? One column with the count.'), hint: t('count(*) і WHERE email IS NULL', 'count(*) and WHERE email IS NULL'), ref: 'SELECT count(*) FROM customers WHERE email IS NULL' },
      { id: 'null-2', text: t('Клієнти, у яких email заповнений, але після @ немає крапки (помилка в домені): `customer_id`, `email`.', 'Customers whose email is filled in but has no dot after @ (a domain error): `customer_id`, `email`.'), hint: t("email NOT LIKE '%@%.%'", "email NOT LIKE '%@%.%'"), ref: "SELECT customer_id, email FROM customers WHERE email IS NOT NULL AND email NOT LIKE '%@%.%'" },
    ],
  },
  {
    id: 'functions', level: 1, schema: 'community',
    title: t('Обчислення, текст і дати', 'Calculations, text and dates'),
    theory: t([
      'Арифметика: `+ - * /`. Увага: ділення цілих у SQLite ціле, `7 / 2 = 3`, тому для частки множте на `1.0`. `round(x, 1)` округлює.',
      'Текст: `upper`, `lower`, `length`, `substr(s, start, n)`, `trim`, `replace`, склеювання через `||`.',
      'Дати: `date(d, \'+7 days\')` зсуває дату, `strftime(\'%Y\', d)` дає рік, `\'%m\'` місяць, `\'%Y-%m\'` місяць з роком, `julianday(b) - julianday(a)` кількість днів між датами. Дані тренажера закінчуються 30 червня 2026 року.',
    ], [
      'Arithmetic: `+ - * /`. Note: integer division in SQLite is integer, `7 / 2 = 3`, so multiply by `1.0` for a share. `round(x, 1)` rounds.',
      'Text: `upper`, `lower`, `length`, `substr(s, start, n)`, `trim`, `replace`, concatenation with `||`.',
      "Dates: `date(d, '+7 days')` shifts a date, `strftime('%Y', d)` gives the year, `'%m'` the month, `'%Y-%m'` year and month, `julianday(b) - julianday(a)` the number of days between dates. The trainer data ends on 30 June 2026.",
    ]),
    syntax: "round(a * 1.0 / b, 1)\nupper(name) || ' (' || kind || ')'\nstrftime('%Y-%m', date_col)\njulianday(end_date) - julianday(start_date)",
    examples: [
      { title: t('Населення в тисячах', 'Population in thousands'), sql: 'SELECT name,\n       population,\n       round(population * 1.0 / 1000, 1) AS thousands\nFROM settlements;' },
      { title: t('Скільки днів тривало звернення', 'How many days a request took'), sql: 'SELECT request_id, submitted_on, completed_on,\n       julianday(completed_on) - julianday(submitted_on) AS days\nFROM requests\nWHERE completed_on IS NOT NULL\nLIMIT 10;' },
    ],
    tasks: [
      { id: 'functions-1', text: t('Жителі, народжені 2008 року: `resident_id`, `full_name`.', 'Residents born in 2008: `resident_id`, `full_name`.'), hint: t("strftime('%Y', birth_date) = '2008'", "strftime('%Y', birth_date) = '2008'"), ref: "SELECT resident_id, full_name FROM residents WHERE strftime('%Y', birth_date) = '2008'" },
      { id: 'functions-2', text: t('Для кожної послуги: назва і нормативний строк у тижнях (`norm_days / 7`, з дробом, округлено до 1 знака).', 'For each service: the name and the standard time in weeks (`norm_days / 7`, with decimals, rounded to 1 place).'), hint: t('Ділення на 7.0, а не на 7.', 'Divide by 7.0, not 7.'), ref: 'SELECT name, round(norm_days / 7.0, 1) FROM services' },
    ],
  },

  // ———————————————— Рівень 2
  {
    id: 'aggregates', level: 2, schema: 'sales',
    title: t('COUNT, SUM, AVG, MIN, MAX', 'COUNT, SUM, AVG, MIN, MAX'),
    theory: t([
      'Агрегатні функції згортають багато рядків в одне значення. `COUNT(*)` рахує рядки, `COUNT(стовпець)` лише непорожні значення, `COUNT(DISTINCT стовпець)` унікальні.',
      '`SUM`, `AVG`, `MIN`, `MAX` працюють з числами; `MIN` і `MAX` також з датами й текстом.',
      'У цій схемі виручка рядка замовлення дорівнює `quantity * unit_price * (1 - discount)`.',
    ], [
      'Aggregate functions collapse many rows into one value. `COUNT(*)` counts rows, `COUNT(column)` only non-empty values, `COUNT(DISTINCT column)` unique ones.',
      '`SUM`, `AVG`, `MIN`, `MAX` work with numbers; `MIN` and `MAX` also with dates and text.',
      'In this schema the revenue of an order line is `quantity * unit_price * (1 - discount)`.',
    ]),
    syntax: 'SELECT count(*), count(col), count(DISTINCT col),\n       sum(x), avg(x), min(x), max(x)\nFROM table;',
    examples: [
      { title: t('Три різні COUNT', 'Three different COUNTs'), sql: 'SELECT count(*) AS orders,\n       count(customer_id) AS with_card,\n       count(DISTINCT customer_id) AS customers\nFROM orders;' },
      { title: t('Перший і останній день продажів', 'First and last day of sales'), sql: 'SELECT min(order_date) AS first_day, max(order_date) AS last_day\nFROM orders;' },
    ],
    tasks: [
      { id: 'agg-1', text: t('Загальна виручка всіх рядків замовлень з урахуванням знижки, округлена до гривні (один стовпець).', 'Total revenue of all order lines after discount, rounded to a whole hryvnia (one column).'), hint: t('round(sum(quantity * unit_price * (1 - discount)))', 'round(sum(quantity * unit_price * (1 - discount)))'), ref: 'SELECT round(sum(quantity * unit_price * (1 - discount))) FROM order_items' },
      { id: 'agg-2', text: t('Для категорії 4: середня ціна за прайсом (округлено до 2 знаків) і кількість товарів, два стовпці.', 'For category 4: the average list price (rounded to 2 decimals) and the number of products, two columns.'), hint: t('round(avg(list_price), 2), count(*) і WHERE category_id = 4', 'round(avg(list_price), 2), count(*) and WHERE category_id = 4'), ref: 'SELECT round(avg(list_price), 2), count(*) FROM products WHERE category_id = 4' },
    ],
  },
  {
    id: 'group-by', level: 2, schema: 'sales',
    title: t('GROUP BY: підсумки за групами', 'GROUP BY: totals by group'),
    theory: t([
      '`GROUP BY` ділить рядки на групи й рахує агрегати окремо для кожної групи. У `SELECT` можуть бути лише стовпці групування й агрегати.',
      'Групувати можна за виразом, наприклад за місяцем: `strftime(\'%Y-%m\', order_date)`. У SQLite у `GROUP BY` і `ORDER BY` можна посилатися на псевдонім стовпця.',
    ], [
      '`GROUP BY` splits rows into groups and computes aggregates for each group separately. `SELECT` may contain only grouping columns and aggregates.',
      "You can group by an expression, for example by month: `strftime('%Y-%m', order_date)`. In SQLite, `GROUP BY` and `ORDER BY` may refer to a column alias.",
    ]),
    syntax: 'SELECT group_col, count(*), sum(x)\nFROM table\nGROUP BY group_col;',
    examples: [
      { title: t('Замовлення за каналами', 'Orders by channel'), sql: 'SELECT channel, count(*) AS orders\nFROM orders\nGROUP BY channel;' },
      { title: t('Замовлення за місяцями', 'Orders by month'), sql: "SELECT strftime('%Y-%m', order_date) AS month, count(*) AS orders\nFROM orders\nGROUP BY month\nORDER BY month;" },
    ],
    tasks: [
      { id: 'group-1', text: t('Кількість замовлень за статусами: `status` і кількість.', 'Number of orders by status: `status` and the count.'), hint: t('GROUP BY status', 'GROUP BY status'), ref: 'SELECT status, count(*) FROM orders GROUP BY status' },
      { id: 'group-2', text: t('Кількість замовлень кожного магазину за 2025 рік: `store_id` і кількість.', 'Number of orders per store in 2025: `store_id` and the count.'), hint: t("WHERE order_date BETWEEN '2025-01-01' AND '2025-12-31'", "WHERE order_date BETWEEN '2025-01-01' AND '2025-12-31'"), ref: "SELECT store_id, count(*) FROM orders WHERE order_date BETWEEN '2025-01-01' AND '2025-12-31' GROUP BY store_id" },
    ],
  },
  {
    id: 'having', level: 2, schema: 'procurement',
    title: t('HAVING: фільтр груп', 'HAVING: filtering groups'),
    theory: t([
      '`WHERE` фільтрує рядки до групування, `HAVING` фільтрує групи після нього, тому в `HAVING` можна писати агрегати.',
      'Логічний порядок обробки запиту: `FROM` → `WHERE` → `GROUP BY` → `HAVING` → `SELECT` → `ORDER BY` → `LIMIT`. Саме тому в `WHERE` не можна написати `count(*) > 10`.',
    ], [
      '`WHERE` filters rows before grouping and `HAVING` filters groups after it, so aggregates are allowed in `HAVING`.',
      'The logical processing order of a query: `FROM` → `WHERE` → `GROUP BY` → `HAVING` → `SELECT` → `ORDER BY` → `LIMIT`. That is why `count(*) > 10` cannot go in `WHERE`.',
    ]),
    syntax: 'SELECT group_col, count(*)\nFROM table\nWHERE row_condition\nGROUP BY group_col\nHAVING count(*) > 10;',
    examples: [
      { title: t('Замовники з понад 45 тендерами', 'Buyers with more than 45 tenders'), sql: 'SELECT buyer_id, count(*) AS tenders\nFROM tenders\nGROUP BY buyer_id\nHAVING count(*) > 45\nORDER BY tenders DESC;' },
    ],
    tasks: [
      { id: 'having-1', text: t('Постачальники, що мають щонайменше 10 договорів: `supplier_id` і кількість договорів.', 'Suppliers with at least 10 contracts: `supplier_id` and the number of contracts.'), hint: t('GROUP BY supplier_id HAVING count(*) >= 10', 'GROUP BY supplier_id HAVING count(*) >= 10'), ref: 'SELECT supplier_id, count(*) FROM contracts GROUP BY supplier_id HAVING count(*) >= 10' },
      { id: 'having-2', text: t('Червоний прапорець «один учасник»: тендери, у яких рівно одна пропозиція (стовпець `tender_id` з таблиці `bids`).', 'Red flag "single bidder": tenders with exactly one bid (column `tender_id` from `bids`).'), hint: t('Групуйте пропозиції за tender_id.', 'Group bids by tender_id.'), ref: 'SELECT tender_id FROM bids GROUP BY tender_id HAVING count(*) = 1' },
    ],
  },
  {
    id: 'case', level: 2, schema: 'sales',
    title: t('CASE і умовні підсумки', 'CASE and conditional totals'),
    theory: t([
      '`CASE WHEN умова THEN значення ... ELSE ... END` повертає значення за умовою: так задають цінові групи, статуси, позначки.',
      'Усередині агрегату `CASE` дає умовні підсумки: `sum(CASE WHEN channel = \'онлайн\' THEN 1 ELSE 0 END)`. Порівняння в SQLite повертає 1 або 0, тому працює й коротко `sum(list_price < 50)`, а `count(*) FILTER (WHERE ...)` рахує лише відібрані рядки.',
    ], [
      '`CASE WHEN condition THEN value ... ELSE ... END` returns a value by condition: this is how price bands, statuses and flags are set.',
      "Inside an aggregate, `CASE` gives conditional totals: `sum(CASE WHEN channel = 'online' THEN 1 ELSE 0 END)`. In SQLite a comparison returns 1 or 0, so the short `sum(list_price < 50)` also works, and `count(*) FILTER (WHERE ...)` counts only the selected rows.",
    ]),
    syntax: "CASE WHEN x >= 150 THEN 'high'\n     WHEN x >= 60 THEN 'mid'\n     ELSE 'low' END\nsum(CASE WHEN cond THEN 1 ELSE 0 END)\ncount(*) FILTER (WHERE cond)",
    examples: [
      { title: t('Цінові групи товарів', 'Product price bands'), sql: "SELECT name, list_price,\n       CASE WHEN list_price >= 150 THEN 'high'\n            WHEN list_price >= 60 THEN 'mid'\n            ELSE 'low' END AS price_band\nFROM products;" },
      { title: t('Онлайн-замовлення за роками', 'Online orders by year'), sql: "SELECT strftime('%Y', order_date) AS year,\n       count(*) AS orders,\n       sum(CASE WHEN channel = '{онлайн|online}' THEN 1 ELSE 0 END) AS online\nFROM orders\nGROUP BY year;" },
    ],
    tasks: [
      { id: 'case-1', text: t('Частка онлайн-замовлень у відсотках за кожен рік: рік і відсоток, округлений до 1 знака.', 'Share of online orders in percent for each year: the year and the percentage rounded to 1 decimal.'), hint: t('100.0 * sum(CASE ...) / count(*)', '100.0 * sum(CASE ...) / count(*)'), ref: "SELECT strftime('%Y', order_date), round(100.0 * sum(CASE WHEN channel = '{онлайн|online}' THEN 1 ELSE 0 END) / count(*), 1) FROM orders GROUP BY 1" },
      { id: 'case-2', text: t('Кількість товарів у трьох цінових групах одним рядком, три стовпці: до 50 грн, від 50 до 150 грн (150 не включно), 150 грн і дорожче.', 'Number of products in three price bands in one row, three columns: under 50 UAH, from 50 to 150 UAH (150 excluded), 150 UAH and above.'), hint: t('Три умовні суми в одному SELECT без GROUP BY.', 'Three conditional sums in one SELECT without GROUP BY.'), ref: 'SELECT sum(list_price < 50), sum(list_price >= 50 AND list_price < 150), sum(list_price >= 150) FROM products' },
    ],
  },

  // ———————————————— Рівень 3
  {
    id: 'join', level: 3, schema: 'sales',
    title: t('JOIN: з’єднати таблиці', 'JOIN: combining tables'),
    theory: t([
      '`JOIN` поєднує рядки двох таблиць за умовою `ON`, зазвичай «ключ = зовнішній ключ». `INNER JOIN` (або просто `JOIN`) лишає лише рядки, що мають пару в обох таблицях.',
      'Псевдоніми таблиць (`orders o`) скорочують запит. Якщо стовпець з таким іменем є в кількох таблицях, уточнюйте його: `o.store_id`.',
      'З’єднань може бути кілька: рядок замовлення → замовлення → магазин → регіон.',
    ], [
      '`JOIN` combines rows of two tables on an `ON` condition, usually "key = foreign key". `INNER JOIN` (or just `JOIN`) keeps only rows that have a match in both tables.',
      'Table aliases (`orders o`) shorten a query. If a column name exists in several tables, qualify it: `o.store_id`.',
      'You can chain joins: order line → order → store → region.',
    ]),
    syntax: 'SELECT o.order_id, s.name\nFROM orders o\nJOIN stores s ON s.store_id = o.store_id\nJOIN regions r ON r.region_id = s.region_id;',
    examples: [
      { title: t('Замовлення з назвою магазину', 'Orders with the store name'), sql: 'SELECT o.order_id, o.order_date, s.name AS store\nFROM orders o\nJOIN stores s ON s.store_id = o.store_id\nLIMIT 10;' },
      { title: t('Товари за категоріями', 'Products by category'), sql: 'SELECT c.name AS category, count(*) AS products\nFROM products p\nJOIN categories c ON c.category_id = p.category_id\nGROUP BY c.name;' },
    ],
    tasks: [
      { id: 'join-1', text: t('Виручка за регіонами з урахуванням знижки, лише виконані замовлення: назва регіону й виручка, округлена до гривні.', 'Revenue by region after discount, completed orders only: region name and revenue rounded to a whole hryvnia.'), hint: t('order_items → orders → stores → regions, WHERE status = виконано', 'order_items → orders → stores → regions, WHERE status = completed'), ref: "SELECT r.name, round(sum(i.quantity * i.unit_price * (1 - i.discount))) FROM order_items i JOIN orders o ON o.order_id = i.order_id JOIN stores s ON s.store_id = o.store_id JOIN regions r ON r.region_id = s.region_id WHERE o.status = '{виконано|completed}' GROUP BY r.name" },
      { id: 'join-2', text: t('Що купили в замовленні 10050: назва товару й кількість.', 'What was bought in order 10050: product name and quantity.'), hint: t('order_items JOIN products, WHERE order_id = 10050', 'order_items JOIN products, WHERE order_id = 10050'), ref: 'SELECT p.name, i.quantity FROM order_items i JOIN products p ON p.product_id = i.product_id WHERE i.order_id = 10050' },
    ],
  },
  {
    id: 'left-join', level: 3, schema: 'sales',
    title: t('LEFT JOIN і сиротські записи', 'LEFT JOIN and orphan records'),
    theory: t([
      '`LEFT JOIN` лишає всі рядки лівої таблиці, навіть якщо пари немає: тоді стовпці правої таблиці порожні (NULL).',
      'Так знаходять те, чого бракує: магазини без продажів, товари без замовлень, сиротські записи. Сиротськими називають рядки, що посилаються на ключ, якого немає в довіднику, наприклад замовлення з номером клієнта, видаленого під час міграції.',
      'Умова `WHERE права_таблиця.ключ IS NULL` після `LEFT JOIN` лишає рядки без пари; такий прийом називають анти-з’єднанням.',
    ], [
      '`LEFT JOIN` keeps every row of the left table even without a match: the right table columns are then empty (NULL).',
      'This is how you find what is missing: stores without sales, products without orders, orphan records. Orphan records refer to a key that does not exist in the lookup table, for example orders with a customer number lost in a migration.',
      'The condition `WHERE right_table.key IS NULL` after `LEFT JOIN` keeps rows without a match; this pattern is called an anti-join.',
    ]),
    syntax: 'SELECT a.*\nFROM a\nLEFT JOIN b ON b.a_id = a.id\nWHERE b.a_id IS NULL;   -- рядки a без пари в b',
    examples: [
      { title: t('Замовлення в кожному магазині, разом із магазином без продажів', 'Orders per store, including a store without sales'), sql: 'SELECT s.name, count(o.order_id) AS orders\nFROM stores s\nLEFT JOIN orders o ON o.store_id = s.store_id\nGROUP BY s.name\nORDER BY orders;' },
    ],
    tasks: [
      { id: 'left-1', text: t('Товари, яких жодного разу не продавали: `product_id`, `name`.', 'Products that have never been sold: `product_id`, `name`.'), hint: t('products LEFT JOIN order_items ... WHERE i.product_id IS NULL', 'products LEFT JOIN order_items ... WHERE i.product_id IS NULL'), ref: 'SELECT p.product_id, p.name FROM products p LEFT JOIN order_items i ON i.product_id = p.product_id WHERE i.product_id IS NULL' },
      { id: 'left-2', text: t('Сиротські записи: замовлення, у яких `customer_id` заповнений, але такого клієнта немає в `customers`. Виведіть `order_id`, `customer_id`.', 'Orphan records: orders whose `customer_id` is filled in but no such customer exists in `customers`. Show `order_id`, `customer_id`.'), hint: t('Дві умови: o.customer_id IS NOT NULL і c.customer_id IS NULL.', 'Two conditions: o.customer_id IS NOT NULL and c.customer_id IS NULL.'), ref: 'SELECT o.order_id, o.customer_id FROM orders o LEFT JOIN customers c ON c.customer_id = o.customer_id WHERE o.customer_id IS NOT NULL AND c.customer_id IS NULL' },
    ],
  },
  {
    id: 'fanout', level: 3, schema: 'sales',
    title: t('Пастка множення рядків', 'The row multiplication trap'),
    theory: t([
      'Коли батьківську таблицю з’єднують з дочірньою, кожен батьківський рядок повторюється стільки разів, скільки в нього дочірніх. Замовлення з трьома рядками після `JOIN order_items` стоїть у результаті тричі.',
      'Звідси завищені суми й кількості: `count(o.order_id)` рахує рядки, а не замовлення. Рішення: `count(DISTINCT o.order_id)`, або спершу агрегувати дочірню таблицю в підзапиті чи CTE і лише потім з’єднувати.',
    ], [
      'When a parent table is joined to a child table, each parent row repeats as many times as it has children. An order with three lines appears three times after `JOIN order_items`.',
      'That inflates totals and counts: `count(o.order_id)` counts rows, not orders. The fix: `count(DISTINCT o.order_id)`, or aggregate the child table first in a subquery or CTE and join afterwards.',
    ]),
    syntax: 'count(DISTINCT parent.id)\n-- або / or\nJOIN (SELECT parent_id, sum(x) AS x FROM child GROUP BY parent_id) c ON ...',
    examples: [
      { title: t('Неправильний і правильний підрахунок', 'Wrong and right count'), sql: 'SELECT count(o.order_id) AS rows_counted,\n       count(DISTINCT o.order_id) AS orders_counted\nFROM orders o\nJOIN order_items i ON i.order_id = o.order_id;' },
    ],
    tasks: [
      { id: 'fanout-1', text: t('Кількість різних замовлень з кавою і чаєм (категорія 1) у кожному магазині: `store_id` і кількість замовлень.', 'Number of distinct orders containing coffee and tea (category 1) in each store: `store_id` and the number of orders.'), hint: t('orders → order_items → products, count(DISTINCT o.order_id)', 'orders → order_items → products, count(DISTINCT o.order_id)'), ref: 'SELECT o.store_id, count(DISTINCT o.order_id) FROM orders o JOIN order_items i ON i.order_id = o.order_id JOIN products p ON p.product_id = i.product_id WHERE p.category_id = 1 GROUP BY o.store_id' },
    ],
  },
  {
    id: 'subquery', level: 3, schema: 'procurement',
    title: t('Підзапити: IN, EXISTS, скалярні', 'Subqueries: IN, EXISTS, scalar'),
    theory: t([
      'Підзапит це `SELECT` усередині іншого запиту. Скалярний підзапит повертає одне значення й стоїть там, де очікується число: `WHERE amount > (SELECT avg(amount) FROM contracts)`.',
      '`IN (SELECT ...)` перевіряє належність до списку, `EXISTS (SELECT 1 ...)` перевіряє, що є хоча б один рядок. Корельований підзапит посилається на зовнішній рядок і рахується для кожного з них.',
    ], [
      'A subquery is a `SELECT` inside another query. A scalar subquery returns one value and stands where a number is expected: `WHERE amount > (SELECT avg(amount) FROM contracts)`.',
      '`IN (SELECT ...)` checks membership in a list and `EXISTS (SELECT 1 ...)` checks that at least one row exists. A correlated subquery refers to the outer row and is evaluated for each of them.',
    ]),
    syntax: 'WHERE x > (SELECT avg(x) FROM t)\nWHERE id IN (SELECT ref_id FROM t2)\nWHERE EXISTS (SELECT 1 FROM t2 WHERE t2.ref_id = t1.id)',
    examples: [
      { title: t('Договори вп’ятеро дорожчі за середній', 'Contracts five times the average'), sql: 'SELECT contract_id, amount\nFROM contracts\nWHERE amount > (SELECT avg(amount) * 5 FROM contracts);' },
      { title: t('Постачальники з договором понад 5 млн грн', 'Suppliers with a contract above 5 million UAH'), sql: 'SELECT name\nFROM suppliers s\nWHERE EXISTS (SELECT 1 FROM contracts c\n              WHERE c.supplier_id = s.supplier_id AND c.amount > 5000000);' },
    ],
    tasks: [
      { id: 'sub-1', text: t('Червоний прапорець «оплачено більше за договір»: `contract_id`, сума договору й сума оплат (округлено до 2 знаків) для договорів, де оплати перевищують суму договору.', 'Red flag "paid more than the contract": `contract_id`, contract amount and total payments (rounded to 2 decimals) for contracts where payments exceed the contract amount.'), hint: t('Скалярний підзапит з sum(amount) з payments для кожного договору, або JOIN з GROUP BY і HAVING.', 'A scalar subquery with sum(amount) from payments for each contract, or JOIN with GROUP BY and HAVING.'), ref: 'SELECT c.contract_id, c.amount, round((SELECT sum(p.amount) FROM payments p WHERE p.contract_id = c.contract_id), 2) FROM contracts c WHERE (SELECT sum(p.amount) FROM payments p WHERE p.contract_id = c.contract_id) > c.amount' },
      { id: 'sub-2', text: t('Тендери, де переміг не найдешевший учасник: `tender_id`.', 'Tenders where the winner was not the cheapest bidder: `tender_id`.'), hint: t('Переможна пропозиція дорожча за min(amount) у тому самому тендері.', 'The winning bid is above min(amount) within the same tender.'), ref: 'SELECT b.tender_id FROM bids b WHERE b.is_winner = 1 AND b.amount > (SELECT min(x.amount) FROM bids x WHERE x.tender_id = b.tender_id)' },
    ],
  },
  {
    id: 'sets', level: 3, schema: 'community',
    title: t('UNION, INTERSECT, EXCEPT', 'UNION, INTERSECT, EXCEPT'),
    theory: t([
      '`UNION` ставить результати двох запитів один під одним і прибирає повтори, `UNION ALL` лишає всі рядки й працює швидше. Кількість стовпців у запитах має збігатися.',
      '`INTERSECT` дає рядки, що є в обох результатах, `EXCEPT` рядки першого результату, яких немає в другому.',
    ], [
      '`UNION` stacks the results of two queries and removes duplicates; `UNION ALL` keeps all rows and is faster. Both queries must have the same number of columns.',
      '`INTERSECT` gives rows present in both results and `EXCEPT` the rows of the first result that are not in the second.',
    ]),
    syntax: 'SELECT id FROM a\nUNION | UNION ALL | INTERSECT | EXCEPT\nSELECT id FROM b;',
    examples: [
      { title: t('Населені пункти без точок надання послуг', 'Settlements without service points'), sql: 'SELECT settlement_id FROM settlements\nEXCEPT\nSELECT settlement_id FROM service_points;' },
    ],
    tasks: [
      { id: 'sets-1', text: t('Населені пункти, де є і домогосподарства, і точки надання послуг (один стовпець `settlement_id`).', 'Settlements that have both households and service points (one column `settlement_id`).'), hint: t('INTERSECT двох SELECT settlement_id', 'INTERSECT of two SELECT settlement_id'), ref: 'SELECT settlement_id FROM households INTERSECT SELECT settlement_id FROM service_points' },
      { id: 'sets-2', text: t('Жителі (`resident_id`), які зверталися і по житлову субсидію (послуга 5), і по допомогу ВПО (послуга 6).', 'Residents (`resident_id`) who requested both the housing subsidy (service 5) and the IDP allowance (service 6).'), hint: t('INTERSECT двох відборів з requests', 'INTERSECT of two selections from requests'), ref: 'SELECT resident_id FROM requests WHERE service_id = 5 INTERSECT SELECT resident_id FROM requests WHERE service_id = 6' },
    ],
  },

  // ———————————————— Рівень 4
  {
    id: 'cte', level: 4, schema: 'programme',
    title: t('WITH: запит кроками', 'WITH: a query in steps'),
    theory: t([
      'CTE (Common Table Expression) дає підзапиту ім’я: `WITH крок AS (SELECT ...)`. Далі ним користуються як таблицею. Складний запит стає послідовністю зрозумілих кроків, як аркуші в Excel.',
      'Кілька CTE пишуть через кому, і кожна бачить попередні. Це найкращий спосіб уникнути пастки множення рядків: спершу агрегувати, потім з’єднувати.',
    ], [
      'A CTE (Common Table Expression) gives a subquery a name: `WITH step AS (SELECT ...)`. It is then used like a table. A complex query becomes a sequence of clear steps, like sheets in Excel.',
      'Several CTEs are separated by commas and each sees the previous ones. It is the best way to avoid the row multiplication trap: aggregate first, then join.',
    ]),
    syntax: 'WITH step1 AS (SELECT ...),\n     step2 AS (SELECT ... FROM step1)\nSELECT * FROM step2;',
    examples: [
      { title: t('Унікальні отримувачі за областями', 'Unique beneficiaries by region'), sql: 'WITH people AS (\n  SELECT b.region_id, count(DISTINCT d.beneficiary_id) AS reached\n  FROM distributions d\n  JOIN beneficiaries b ON b.beneficiary_id = d.beneficiary_id\n  GROUP BY b.region_id\n)\nSELECT r.name, p.reached\nFROM people p\nJOIN regions r ON r.region_id = p.region_id\nORDER BY p.reached DESC;' },
    ],
    tasks: [
      { id: 'cte-1', text: t('Виконання цілі 2025 року з продуктових наборів (`activity_id = 1`) за областями: `region_id`, охоплено (унікальні отримувачі набору у 2025 році за областю отримувача), ціль `target_people` і відсоток виконання, округлений до 1 знака.', 'Attainment of the 2025 target for food kits (`activity_id = 1`) by region: `region_id`, reached (unique kit recipients in 2025 by the beneficiary’s region), the `target_people` target and the percentage achieved rounded to 1 decimal.'), hint: t('CTE з count(DISTINCT beneficiary_id) за region_id, потім JOIN з targets (year = 2025, activity_id = 1).', 'A CTE with count(DISTINCT beneficiary_id) by region_id, then JOIN targets (year = 2025, activity_id = 1).'), ref: "WITH r AS (SELECT b.region_id, count(DISTINCT d.beneficiary_id) AS reached FROM distributions d JOIN beneficiaries b ON b.beneficiary_id = d.beneficiary_id WHERE d.activity_id = 1 AND d.distributed_on BETWEEN '2025-01-01' AND '2025-12-31' GROUP BY b.region_id) SELECT t.region_id, r.reached, t.target_people, round(r.reached * 100.0 / t.target_people, 1) FROM targets t JOIN r ON r.region_id = t.region_id WHERE t.activity_id = 1 AND t.year = 2025" },
    ],
  },
  {
    id: 'window-rank', level: 4, schema: 'sales',
    title: t('Віконні функції: місце в групі', 'Window functions: rank within a group'),
    theory: t([
      'Віконна функція рахує значення для кожного рядка з урахуванням «вікна» інших рядків, але не згортає їх, як `GROUP BY`.',
      '`row_number() OVER (PARTITION BY група ORDER BY значення DESC)` нумерує рядки всередині кожної групи: так знаходять топ-N у категорії. `rank()` дає рівним значенням однакове місце, `dense_rank()` без пропусків.',
      'Фільтрувати за результатом віконної функції можна лише у зовнішньому запиті або CTE.',
    ], [
      'A window function computes a value for each row using a "window" of other rows, without collapsing them as `GROUP BY` does.',
      '`row_number() OVER (PARTITION BY group ORDER BY value DESC)` numbers rows within each group: this is how you find the top N per category. `rank()` gives ties the same place, `dense_rank()` without gaps.',
      'You can filter on a window function only in an outer query or a CTE.',
    ]),
    syntax: 'SELECT *, row_number() OVER (PARTITION BY grp ORDER BY x DESC) AS rn\nFROM t;\n-- топ-1 у групі / top 1 per group:\nSELECT * FROM (...) WHERE rn = 1;',
    examples: [
      { title: t('Нумерація товарів у категорії за ціною', 'Products numbered by price within a category'), sql: 'SELECT category_id, name, list_price,\n       row_number() OVER (PARTITION BY category_id ORDER BY list_price DESC) AS rn\nFROM products;' },
    ],
    tasks: [
      { id: 'win-1', text: t('Найдорожчий товар у кожній категорії: `category_id`, `name`, `list_price`.', 'The most expensive product in each category: `category_id`, `name`, `list_price`.'), hint: t('row_number() у підзапиті й WHERE rn = 1 зовні.', 'row_number() in a subquery and WHERE rn = 1 outside.'), ref: 'SELECT category_id, name, list_price FROM (SELECT category_id, name, list_price, row_number() OVER (PARTITION BY category_id ORDER BY list_price DESC) AS rn FROM products) WHERE rn = 1' },
      { id: 'win-2', text: t('Топ-3 клієнти за виручкою виконаних замовлень у кожному сегменті: сегмент, `customer_id`, виручка (округлено до 2 знаків).', 'Top 3 customers by revenue from completed orders in each segment: segment, `customer_id`, revenue (rounded to 2 decimals).'), hint: t('CTE з виручкою на клієнта, потім row_number() OVER (PARTITION BY segment ...).', 'A CTE with revenue per customer, then row_number() OVER (PARTITION BY segment ...).'), ref: "WITH rev AS (SELECT c.segment, c.customer_id, sum(i.quantity * i.unit_price * (1 - i.discount)) AS revenue FROM customers c JOIN orders o ON o.customer_id = c.customer_id JOIN order_items i ON i.order_id = o.order_id WHERE o.status = '{виконано|completed}' GROUP BY c.segment, c.customer_id) SELECT segment, customer_id, round(revenue, 2) FROM (SELECT *, row_number() OVER (PARTITION BY segment ORDER BY revenue DESC) AS rn FROM rev) WHERE rn <= 3" },
    ],
  },
  {
    id: 'running', level: 4, schema: 'sales',
    title: t('Накопичувальні підсумки й ковзні середні', 'Running totals and moving averages'),
    theory: t([
      '`sum(x) OVER (ORDER BY місяць)` дає накопичувальний підсумок з початку періоду.',
      'Рамка `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` обмежує вікно трьома рядками: так рахують ковзне середнє за три місяці, яке згладжує сезонні піки.',
    ], [
      '`sum(x) OVER (ORDER BY month)` gives a running total from the start of the period.',
      'The frame `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` limits the window to three rows: this is how a three-month moving average is computed, smoothing seasonal peaks.',
    ]),
    syntax: 'sum(x) OVER (ORDER BY month)\navg(x) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)',
    examples: [
      { title: t('Виручка за місяцями, накопичено й ковзне середнє', 'Monthly revenue, running total and moving average'), sql: "WITH m AS (\n  SELECT strftime('%Y-%m', o.order_date) AS month,\n         sum(i.quantity * i.unit_price * (1 - i.discount)) AS revenue\n  FROM orders o\n  JOIN order_items i ON i.order_id = o.order_id\n  WHERE o.status = '{виконано|completed}'\n  GROUP BY month\n)\nSELECT month,\n       round(revenue) AS revenue,\n       round(sum(revenue) OVER (ORDER BY month)) AS running_total,\n       round(avg(revenue) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)) AS moving_avg_3\nFROM m;" },
    ],
    tasks: [
      { id: 'run-1', schema: 'community', text: t('Схема «Громада»: кількість звернень за місяцями 2026 року і накопичувальна сума: місяць, звернення, накопичено. Упорядкуйте за місяцем.', 'Community schema: number of requests by month in 2026 and the running total: month, requests, running total. Order by month.'), hint: t("strftime('%Y-%m', submitted_on), потім sum(n) OVER (ORDER BY month)", "strftime('%Y-%m', submitted_on), then sum(n) OVER (ORDER BY month)"), ref: "WITH m AS (SELECT strftime('%Y-%m', submitted_on) AS month, count(*) AS n FROM requests WHERE submitted_on >= '2026-01-01' GROUP BY month) SELECT month, n, sum(n) OVER (ORDER BY month) FROM m ORDER BY month", ordered: true },
    ],
  },
  {
    id: 'lag', level: 4, schema: 'sales',
    title: t('LAG і LEAD: порівняння з попереднім періодом', 'LAG and LEAD: period-over-period change'),
    theory: t([
      '`lag(x) OVER (ORDER BY місяць)` бере значення з попереднього рядка, `lead(x)` з наступного. Так рахують зміну до попереднього місяця чи року без самоз’єднання.',
      'Для першого рядка попереднього значення немає, тож результат NULL. `nullif(x, 0)` у знаменнику захищає від ділення на нуль.',
    ], [
      '`lag(x) OVER (ORDER BY month)` takes the value from the previous row and `lead(x)` from the next one. This is how change against the previous month or year is computed without a self-join.',
      'The first row has no previous value, so the result is NULL. `nullif(x, 0)` in the denominator protects against division by zero.',
    ]),
    syntax: 'x - lag(x) OVER (ORDER BY month)\nround(100.0 * (x - lag(x) OVER w) / nullif(lag(x) OVER w, 0), 1)\n-- WINDOW w AS (ORDER BY month)',
    examples: [
      { title: t('Замовлення за місяцями і зміна до попереднього', 'Orders by month and change against the previous one'), sql: "WITH m AS (\n  SELECT strftime('%Y-%m', order_date) AS month, count(*) AS orders\n  FROM orders\n  GROUP BY month\n)\nSELECT month, orders,\n       orders - lag(orders) OVER (ORDER BY month) AS change\nFROM m;" },
    ],
    tasks: [
      { id: 'lag-1', text: t('Кількість замовлень за місяцями і зміна до попереднього місяця у відсотках (округлено до 1 знака): місяць, замовлення, зміна %. Упорядкуйте за місяцем.', 'Orders by month and change against the previous month in percent (rounded to 1 decimal): month, orders, change %. Order by month.'), hint: t('100.0 * (orders - lag(orders) OVER (...)) / lag(orders) OVER (...)', '100.0 * (orders - lag(orders) OVER (...)) / lag(orders) OVER (...)'), ref: "WITH m AS (SELECT strftime('%Y-%m', order_date) AS month, count(*) AS orders FROM orders GROUP BY month) SELECT month, orders, round(100.0 * (orders - lag(orders) OVER (ORDER BY month)) / lag(orders) OVER (ORDER BY month), 1) FROM m ORDER BY month", ordered: true },
    ],
  },
  {
    id: 'recursive', level: 4, schema: 'community',
    title: t('Рекурсивний WITH: календар без пропусків', 'Recursive WITH: a calendar without gaps'),
    theory: t([
      '`WITH RECURSIVE` будує рядки крок за кроком: початковий `SELECT` і рекурсивний, що посилається на саму CTE. Типові задачі: календар дат без пропусків, ієрархії підпорядкування.',
      'Обов’язково потрібна умова зупинки (`WHERE x < 10`). Без неї запит нескінченний, і тренажер зупинить його через 3 секунди.',
      'Календар потрібен, щоб у звіті були й дні без подій: `LEFT JOIN` з календарем дає нулі замість пропущених дат.',
    ], [
      '`WITH RECURSIVE` builds rows step by step: an initial `SELECT` and a recursive one that refers to the CTE itself. Typical tasks: a calendar without gaps, reporting hierarchies.',
      'A stop condition (`WHERE x < 10`) is mandatory. Without it the query is endless, and the trainer stops it after 3 seconds.',
      'A calendar lets a report show days without events: `LEFT JOIN` to a calendar gives zeros instead of missing dates.',
    ]),
    syntax: "WITH RECURSIVE d(day) AS (\n  SELECT '2026-06-01'\n  UNION ALL\n  SELECT date(day, '+1 day') FROM d WHERE day < '2026-06-30'\n)\nSELECT day FROM d;",
    examples: [
      { title: t('Звернення за кожен день червня 2026, разом із днями без звернень', 'Requests for every day of June 2026, including days without any'), sql: "WITH RECURSIVE d(day) AS (\n  SELECT '2026-06-01'\n  UNION ALL\n  SELECT date(day, '+1 day') FROM d WHERE day < '2026-06-30'\n)\nSELECT d.day, count(r.request_id) AS requests\nFROM d\nLEFT JOIN requests r ON r.submitted_on = d.day\nGROUP BY d.day;" },
    ],
    tasks: [
      { id: 'rec-1', text: t('Згенеруйте числа від 1 до 10 рекурсивним CTE: один стовпець, по порядку.', 'Generate the numbers 1 to 10 with a recursive CTE: one column, in order.'), hint: t('SELECT 1 UNION ALL SELECT x + 1 FROM n WHERE x < 10', 'SELECT 1 UNION ALL SELECT x + 1 FROM n WHERE x < 10'), ref: 'WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n WHERE x < 10) SELECT x FROM n', ordered: true },
      { id: 'rec-2', text: t('Кількість звернень за кожен день з 1 по 7 червня 2026 року, включно з днями без звернень: день і кількість, по порядку.', 'Number of requests for each day from 1 to 7 June 2026, including days without requests: day and count, in order.'), hint: t('Календар рекурсивним CTE і LEFT JOIN requests.', 'A calendar with a recursive CTE and LEFT JOIN requests.'), ref: "WITH RECURSIVE d(day) AS (SELECT '2026-06-01' UNION ALL SELECT date(day, '+1 day') FROM d WHERE day < '2026-06-07') SELECT d.day, count(r.request_id) FROM d LEFT JOIN requests r ON r.submitted_on = d.day GROUP BY d.day ORDER BY d.day", ordered: true },
    ],
  },

  // ———————————————— Рівень 5
  {
    id: 'quality', level: 5, schema: 'programme',
    title: t('Перевірки якості даних', 'Data quality checks'),
    theory: t([
      'SQL це найшвидший спосіб перевірити дані перед звітом. Типові перевірки:',
      '**Дублікати:** `GROUP BY` ключові поля `HAVING count(*) > 1`. **Повнота:** `count(*) - count(стовпець)` показує порожні значення. **Неможливі значення:** дати в майбутньому, вік понад 110 років, кількість ≤ 0. **Логіка подій:** видача раніше реєстрації, завершення раніше початку.',
      'Збіг імені й року народження ще не доводить, що це одна людина: тезки трапляються. Дублікати перевіряють людиною або за додатковим ключем.',
    ], [
      'SQL is the fastest way to check data before a report. Typical checks:',
      '**Duplicates:** `GROUP BY` key fields `HAVING count(*) > 1`. **Completeness:** `count(*) - count(column)` shows empty values. **Impossible values:** future dates, age above 110, quantity ≤ 0. **Event logic:** delivery before registration, completion before start.',
      'A matching name and birth year do not prove it is the same person: namesakes happen. Duplicates are confirmed by a person or by an extra key.',
    ]),
    syntax: 'SELECT k1, k2, count(*) FROM t GROUP BY k1, k2 HAVING count(*) > 1;\nSELECT count(*) - count(col) AS empty FROM t;',
    examples: [
      { title: t('Можливі дублікати з партнерами, що їх зареєстрували', 'Possible duplicates with the partners that registered them'), sql: 'SELECT full_name, birth_year, region_id,\n       count(*) AS records,\n       group_concat(partner_id) AS partners\nFROM beneficiaries\nGROUP BY full_name, birth_year, region_id\nHAVING count(*) > 1;' },
    ],
    tasks: [
      { id: 'q-1', text: t('Можливі дублікати отримувачів: однакові `full_name`, `birth_year` і `region_id`, більше одного запису. Виведіть ці три стовпці й кількість записів.', 'Possible duplicate beneficiaries: the same `full_name`, `birth_year` and `region_id`, more than one record. Show these three columns and the number of records.'), hint: t('GROUP BY трьох стовпців і HAVING count(*) > 1', 'GROUP BY three columns and HAVING count(*) > 1'), ref: 'SELECT full_name, birth_year, region_id, count(*) FROM beneficiaries GROUP BY full_name, birth_year, region_id HAVING count(*) > 1' },
      { id: 'q-2', text: t('Видачі, внесені «заднім числом»: дата видачі раніша за дату реєстрації отримувача. Виведіть `distribution_id`.', 'Backdated distributions: the distribution date is earlier than the beneficiary’s registration date. Show `distribution_id`.'), hint: t('distributions JOIN beneficiaries, порівняйте distributed_on і registered_on.', 'distributions JOIN beneficiaries, compare distributed_on and registered_on.'), ref: 'SELECT d.distribution_id FROM distributions d JOIN beneficiaries b ON b.beneficiary_id = d.beneficiary_id WHERE d.distributed_on < b.registered_on' },
    ],
  },
  {
    id: 'views', level: 5, schema: 'sales', write: true,
    title: t('Представлення: одне визначення показника', 'Views: one definition of a metric'),
    theory: t([
      '`CREATE VIEW` зберігає запит під іменем, і далі ним користуються як таблицею. Так команда тримає одне визначення показника, наприклад «виручка виконаних замовлень», а не копії формули в кожному звіті.',
      'Створення об’єктів працює в режимі «Пісочниця». Зміни живуть лише у вашому браузері й зникають після кнопки «Відновити дані» або перезавантаження сторінки.',
    ], [
      '`CREATE VIEW` stores a query under a name, and it is then used like a table. This is how a team keeps one definition of a metric, such as "revenue of completed orders", instead of copies of the formula in every report.',
      'Creating objects works in "Sandbox" mode. Changes live only in your browser and disappear after "Restore data" or a page reload.',
    ]),
    syntax: 'CREATE VIEW name AS\nSELECT ...;\nSELECT * FROM name;\nDROP VIEW name;',
    examples: [
      { title: t('Представлення з виручкою виконаних замовлень', 'A view with revenue of completed orders'), write: true, sql: "CREATE VIEW IF NOT EXISTS completed_revenue AS\nSELECT o.order_date, o.store_id, i.product_id,\n       i.quantity * i.unit_price * (1 - i.discount) AS revenue\nFROM orders o\nJOIN order_items i ON i.order_id = o.order_id\nWHERE o.status = '{виконано|completed}';\n\nSELECT store_id, round(sum(revenue)) AS revenue\nFROM completed_revenue\nGROUP BY store_id;" },
    ],
    tasks: [
      { id: 'view-1', write: true, text: t('Створіть представлення `store_orders` з двома стовпцями: `store_id` і `orders` (кількість замовлень магазину). Перевірка подивиться на `SELECT * FROM store_orders`.', 'Create a view `store_orders` with two columns: `store_id` and `orders` (the store’s number of orders). The check looks at `SELECT * FROM store_orders`.'), hint: t('CREATE VIEW store_orders AS SELECT store_id, count(*) AS orders FROM orders GROUP BY store_id', 'CREATE VIEW store_orders AS SELECT store_id, count(*) AS orders FROM orders GROUP BY store_id'), ref: 'CREATE VIEW store_orders AS SELECT store_id, count(*) AS orders FROM orders GROUP BY store_id', verify: 'SELECT * FROM store_orders' },
    ],
  },
  {
    id: 'dml', level: 5, schema: 'sales', write: true,
    title: t('INSERT, UPDATE, DELETE і транзакції', 'INSERT, UPDATE, DELETE and transactions'),
    theory: t([
      '`INSERT INTO таблиця (стовпці) VALUES (...)` додає рядок, `UPDATE ... SET ... WHERE` змінює, `DELETE FROM ... WHERE` видаляє. `RETURNING` одразу показує змінені рядки.',
      'Найчастіша аварія: `UPDATE` чи `DELETE` без `WHERE` змінює всю таблицю. Спершу запустіть `SELECT` з тією самою умовою і подивіться, які рядки зачепите.',
      'Транзакція `BEGIN ... COMMIT` робить кілька змін як одну: або всі, або жодної. `ROLLBACK` скасовує все від `BEGIN`.',
    ], [
      '`INSERT INTO table (columns) VALUES (...)` adds a row, `UPDATE ... SET ... WHERE` changes rows and `DELETE FROM ... WHERE` removes them. `RETURNING` shows the changed rows right away.',
      'The most common accident: `UPDATE` or `DELETE` without `WHERE` changes the whole table. First run a `SELECT` with the same condition and see which rows you will touch.',
      'A `BEGIN ... COMMIT` transaction applies several changes as one: all or none. `ROLLBACK` cancels everything since `BEGIN`.',
    ]),
    syntax: "INSERT INTO t (a, b) VALUES (1, 'x');\nUPDATE t SET a = a * 1.1 WHERE b = 'x';\nDELETE FROM t WHERE a < 0;\nBEGIN; ... ; COMMIT;   -- або / or ROLLBACK;",
    examples: [
      { title: t('Підвищення цін у транзакції, яку скасовано', 'A price increase in a transaction that is rolled back'), write: true, sql: 'BEGIN;\nUPDATE products\nSET list_price = round(list_price * 1.05, 2)\nWHERE category_id = 3\nRETURNING product_id, name, list_price;\nROLLBACK;' },
    ],
    tasks: [
      { id: 'dml-1', write: true, text: t("Додайте новий регіон: `region_id` 6, назва 'Північ'.", "Add a new region: `region_id` 6, name 'North'."), hint: t("INSERT INTO regions (region_id, name) VALUES (6, 'Північ')", "INSERT INTO regions (region_id, name) VALUES (6, 'North')"), ref: "INSERT INTO regions (region_id, name) VALUES (6, '{Північ|North}')", verify: 'SELECT region_id, name FROM regions ORDER BY region_id' },
      { id: 'dml-2', write: true, text: t('Підніміть ціну за прайсом на 10% для категорії 3 («Напої»), округліть до 2 знаків. Інші товари не змінюйте.', 'Raise the list price by 10% for category 3 ("Drinks"), rounded to 2 decimals. Leave other products unchanged.'), hint: t('UPDATE products SET list_price = round(list_price * 1.1, 2) WHERE category_id = 3', 'UPDATE products SET list_price = round(list_price * 1.1, 2) WHERE category_id = 3'), ref: 'UPDATE products SET list_price = round(list_price * 1.1, 2) WHERE category_id = 3', verify: 'SELECT product_id, list_price FROM products ORDER BY product_id' },
    ],
  },
  {
    id: 'safety', level: 5, schema: 'sales',
    title: t('Безпечний SQL', 'Safe SQL'),
    theory: t([
      'SQL-ін’єкція виникає, коли програма склеює текст запиту з тим, що ввів користувач. Тоді введене ім’я на кшталт `\'; DROP TABLE customers; --` стає частиною команди.',
      'Захист: параметризовані запити (`?` або `:name` замість склеювання рядків), мінімальні права (звіту досить читання), обмеження часу й обсягу результату, журнал запитів.',
      'Тренажер застосовує ці принципи до себе: у режимі читання змінювати дані не можна, `ATTACH`, `PRAGMA` на запис і розширення заблоковані, довгі запити зупиняються, а результат обмежено 1 000 рядками. Запустіть приклади нижче й подивіться на повідомлення.',
    ], [
      'SQL injection happens when a program glues user input into the query text. A name typed as `\'; DROP TABLE customers; --` then becomes part of the command.',
      'Protection: parameterised queries (`?` or `:name` instead of string concatenation), least privilege (a report only needs to read), limits on time and result size, and a query log.',
      'The trainer applies these principles to itself: in read mode data cannot be changed, `ATTACH`, writing `PRAGMA` and extensions are blocked, long queries are stopped and results are capped at 1,000 rows. Run the examples below and look at the messages.',
    ]),
    syntax: "-- небезпечно / unsafe\n\"SELECT * FROM customers WHERE full_name = '\" + input + \"'\"\n-- безпечно / safe\nSELECT * FROM customers WHERE full_name = ?;",
    examples: [
      { title: t('Видалення в режимі читання заблоковано', 'Deleting in read mode is blocked'), blocked: true, sql: '-- Режим читання: змінювати дані заборонено\nDELETE FROM orders WHERE 1 = 1;' },
      { title: t('Так виглядає ін’єкція: дві команди замість однієї', 'What an injection looks like: two commands instead of one'), blocked: true, sql: "SELECT * FROM customers WHERE full_name = '';\nDROP TABLE customers; --'" },
      { title: t('Нескінченна рекурсія зупиняється за 3 секунди', 'Endless recursion stops after 3 seconds'), blocked: true, sql: 'WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n)\nSELECT count(*) FROM n;' },
    ],
    tasks: [],
  },
];

export const TOTAL_TASKS = LESSONS.reduce((s, l) => s + l.tasks.length, 0);

// {укр|англ} → значення мовою даних
export const localizeSql = (sql, lang) => String(sql).replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, uk, en) => (lang === 'uk' ? uk : en));
