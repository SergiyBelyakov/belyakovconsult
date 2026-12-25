# Назви українською й англійською (коротко): країни беруться з демо Світового банку, тут лише додаткові
# отримувачі, донори й багатосторонні організації з даних OECD DAC.
import importlib.util
from pathlib import Path

_spec = importlib.util.spec_from_file_location('wb_names', Path(__file__).resolve().parents[2] / 'wb-demo' / 'analysis' / 'names.py')
_wb = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_wb)
WB = _wb.NAMES

EXTRA = {
    'ABW': ('Аруба', 'Aruba'), 'AIA': ('Ангілья', 'Anguilla'), 'ATG': ('Антигуа і Барбуда', 'Antigua and Barbuda'),
    'BMU': ('Бермуди', 'Bermuda'), 'BRB': ('Барбадос', 'Barbados'), 'COK': ('Острови Кука', 'Cook Islands'),
    'CYM': ('Кайманові Острови', 'Cayman Islands'), 'DMA': ('Домініка', 'Dominica'), 'FSM': ('Мікронезія', 'Micronesia'),
    'GRD': ('Гренада', 'Grenada'), 'KIR': ('Кірибаті', 'Kiribati'), 'KNA': ('Сент-Кіттс і Невіс', 'Saint Kitts and Nevis'),
    'LCA': ('Сент-Люсія', 'Saint Lucia'), 'MHL': ('Маршаллові Острови', 'Marshall Islands'), 'MNP': ('Північні Маріанські Острови', 'Northern Mariana Islands'),
    'MSR': ('Монтсеррат', 'Montserrat'), 'NCL': ('Нова Каледонія', 'New Caledonia'), 'NIU': ('Ніуе', 'Niue'),
    'NRU': ('Науру', 'Nauru'), 'PLW': ('Палау', 'Palau'), 'PYF': ('Французька Полінезія', 'French Polynesia'),
    'SHN': ('Острів Святої Єлени', 'Saint Helena'), 'STP': ('Сан-Томе і Принсіпі', 'Sao Tome and Principe'),
    'SXM': ('Сінт-Мартен', 'Sint Maarten'), 'SYC': ('Сейшели', 'Seychelles'), 'TCA': ('Острови Теркс і Кайкос', 'Turks and Caicos'),
    'TON': ('Тонга', 'Tonga'), 'TUV': ('Тувалу', 'Tuvalu'), 'VCT': ('Сент-Вінсент і Гренадини', 'St Vincent and the Grenadines'),
    'VGB': ('Британські Віргінські Острови', 'British Virgin Islands'), 'WLF': ('Волліс і Футуна', 'Wallis and Futuna'),
    'WSM': ('Самоа', 'Samoa'), 'XKV': ('Косово', 'Kosovo'),
    # донори поза вибіркою демо Світового банку
    'LIE': ('Ліхтенштейн', 'Liechtenstein'), 'MCO': ('Монако', 'Monaco'), 'TWN': ('Китайський Тайбей', 'Chinese Taipei'),
    # багатосторонні організації й групи донорів
    '4EU001': ('Інституції ЄС', 'EU institutions'),
    '9OTH012': ('Глобальний фонд', 'Global Fund'),
    '9OTH006': ('Кліматичні інвестиційні фонди', 'Climate Investment Funds'),
    '9OTH011': ('Глобальний екологічний фонд', 'Global Environment Facility'),
    '9OTH021': ('ОБСЄ', 'OSCE'),
    '9OTH009': ('ГАВІ', 'Gavi'),
    '9OTH005': ('Центр передового досвіду у фінансах', 'Center of Excellence in Finance'),
    '9OTH020': ('Фонд ОПЕК', 'OPEC Fund'),
    '1UN0': ('Організація Об’єднаних Націй', 'United Nations'),
    '5RDB005': ('Банк розвитку Ради Європи', 'Council of Europe Development Bank'),
    '5RDB007': ('ЄБРР', 'EBRD'),
    '5RDB009': ('Ісламський банк розвитку', 'Islamic Development Bank'),
}

NAMES = {**WB, **EXTRA}
NAMES['PSE'] = ('Західний берег і Газа', 'West Bank and Gaza')
