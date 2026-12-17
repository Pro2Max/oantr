"""Служебный генератор HTML-оболочек. Для работы сайта не требуется."""
from pathlib import Path
from html import escape
import re

ROOT = Path(__file__).resolve().parents[1]
CONFIG_SOURCE=(ROOT/'assets/js/config.js').read_text(encoding='utf-8')
SITE_URL=re.search(r"siteURL:\s*'([^']+)'",CONFIG_SOURCE).group(1).rstrip('/')+'/'
PAGES = {
    'index.html': ('home', 'ОАНТР — Единый реестр аномальных объектов', 'Архив самостоятельной вселенной документального хоррора. Досье, наблюдения и медиаматериалы вымышленной организации ОАНТР.'),
    'registry.html': ('registry', 'Реестр объектов | ОАНТР', 'Поиск аномальных объектов по номеру, названию, классу опасности и типу. Художественный проект ОАНТР.'),
    'object.html': ('object', 'Архивное досье | ОАНТР', 'Установленные свойства, наблюдения и приложения к досье аномальных объектов. Художественный проект ОАНТР.'),
    'classification.html': ('classification', 'Классификация опасности | ОАНТР', 'Пять классов опасности аномалий ОАНТР: от минимального до критического. Примеры из опубликованных досье.'),
    'about.html': ('about', 'Об организации | ОАНТР', 'Назначение, сотрудники и принципы исследований вымышленной организации ОАНТР. Самостоятельная вселенная документального хоррора.'),
    'media.html': ('media', 'Медиаматериалы | ОАНТР', 'Архивные аудиозаписи и приложения к досье вымышленной организации ОАНТР.'),
    'submit.html': ('submit', 'Предложить аномалию | ОАНТР', 'Предложите собственную вымышленную аномалию для реестра ОАНТР. Черновик, предварительный просмотр и заявка через GitHub Issues.'),
    'editor.html': ('editor', 'Локальный редактор досье | ОАНТР', 'Подготовка JSON-досье и индекса реестра ОАНТР без доступа на запись в репозиторий.'),
    '404.html': ('404', 'Документ не найден | ОАНТР', 'Архивная запись по этому адресу не найдена. Вернитесь в реестр ОАНТР.')
}
THEME = "try{const t=JSON.parse(localStorage.getItem('oantr-theme'));document.documentElement.dataset.theme=(t==='dark'||t==='light')?t:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch{document.documentElement.dataset.theme='light'}"
BASE_404 = "const p=location.pathname.split('/').filter(Boolean);const b=document.createElement('base');b.href=location.origin+((location.hostname.endsWith('.github.io')&&p.length>1)||p[0]==='oantr'?'/'+p[0]+'/':'/');document.head.append(b);"
for filename, (page, title, description) in PAGES.items():
    composer_css = '  <link rel="stylesheet" href="assets/css/composer.css">\n' if page=='submit' else ''
    html = f'''<!doctype html>
<html lang="ru" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  {'<script>'+BASE_404+'</script>' if page=='404' else ''}
  <title>{escape(title)}</title>
  <meta name="description" content="{escape(description)}">
  <meta name="theme-color" content="#101D2B">
  <meta name="color-scheme" content="light dark">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ru_RU">
  <meta property="og:site_name" content="ОАНТР — Архив аномального">
  <meta property="og:title" content="{escape(title)}">
  <meta property="og:description" content="{escape(description)}">
  <meta property="og:url" content="{escape(SITE_URL+filename)}">
  <meta property="og:image" content="{escape(SITE_URL+'assets/images/og-cover.png')}">
  <meta property="og:image:alt" content="ОАНТР — Единый реестр аномальных объектов. Художественный проект.">
  <meta name="twitter:card" content="summary_large_image">
  {'<meta name="robots" content="noindex,nofollow">' if page in ('editor','404') else ''}
  <link rel="canonical" href="{escape(SITE_URL+filename)}">
  <link rel="icon" type="image/svg+xml" href="assets/images/favicon.svg">
  <script>{THEME}</script>
  <link rel="stylesheet" href="assets/css/style.css">
{composer_css}  <script type="module" src="assets/js/app.js"></script>
</head>
<body data-page="{page}">
  <a class="skip-link" href="#main">Перейти к содержанию</a>
  <div id="site-header"></div>
  <main id="main" class="container" tabindex="-1"></main>
  <noscript>Для поиска, просмотра досье и подготовки заявок включите JavaScript. Сайт хранит данные в открытых JSON-файлах и не требует учётной записи для чтения. <a href="data/objects.json">Открыть индекс реестра</a>.</noscript>
  <div id="site-footer"></div>
  <div id="toast" class="toast" role="status" aria-live="polite" aria-atomic="true"></div>
</body>
</html>
'''
    (ROOT / filename).write_text(html, encoding='utf-8')
print('HTML-страницы созданы:', len(PAGES))
