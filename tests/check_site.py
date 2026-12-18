"""Браузерная проверка ОАНТР. Никаких запросов на создание GitHub Issues."""
import argparse
import hashlib
import json
import re
import tempfile
from pathlib import Path
from urllib.parse import urljoin, urlsplit, parse_qs
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
INDEX=json.loads((ROOT/'data/objects.json').read_text(encoding='utf-8'))
OBJECT_COUNT=len(INDEX['objects'])
OBJECTS=[{**json.loads((ROOT/'data/objects'/row['file']).read_text(encoding='utf-8')),**row} for row in INDEX['objects']]
G_COUNT=sum(obj['class']=='Г' for obj in OBJECTS)
LATEST_NAME=max(OBJECTS,key=lambda obj:(obj['addedAt'],obj.get('order',0)))['name']
SIZES=[(360,800),(390,844),(768,1024),(1366,768),(1920,1080)]
PAGES=['index.html','registry.html','classification.html','about.html','media.html','submit.html','editor.html','404.html',
       *['object.html?id='+row['id'] for row in INDEX['objects']]]

def run(base, executable):
    report={'base':base,'viewports':SIZES,'pageChecks':[],'checks':[],'consoleErrors':[],'brokenLinks':[]}
    links=set()
    def record(name):
        report['checks'].append(name)
        print('PASS:',name,flush=True)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=executable,headless=True,args=['--no-proxy-server'])
        context=browser.new_context(viewport={'width':1366,'height':768},reduced_motion='reduce',color_scheme='light')
        page=context.new_page()
        page.on('pageerror',lambda error: report['consoleErrors'].append(str(error)))
        page.on('console',lambda message: report['consoleErrors'].append(message.text) if message.type=='error' and '404' not in message.text else None)
        # Не позволяем тестам обращаться к GitHub: проверяем только сформированный URL.
        context.route('https://github.com/**',lambda route: route.abort())
        for width,height in SIZES:
            page.set_viewport_size({'width':width,'height':height})
            for path in PAGES:
                response=page.goto(urljoin(base,path))
                assert response.status==200,(path,response.status)
                page.wait_for_selector('#main h1')
                if path=='submit.html':
                    page.wait_for_selector('.submission-form[data-ready=true]')
                if path=='media.html' or path.endswith('G089'):
                    page.wait_for_selector('.audio-custom')
                assert page.locator('#main h1').count()==1,path
                assert 'Архив временно недоступен' not in page.locator('#main').inner_text(),path
                dimensions=page.evaluate('({w:innerWidth,scroll:document.documentElement.scrollWidth})')
                assert dimensions['scroll']<=width,(path,width,dimensions)
                for href in page.locator('a[href]').evaluate_all('(nodes)=>nodes.map(n=>n.href)'):
                    if href.startswith(base) and not href.startswith('blob:'):
                        links.add(href)
                report['pageChecks'].append({'page':path,'width':width,'height':height,'overflow':False})
                if width==1366 and path in ['index.html','registry.html','classification.html','about.html','media.html','submit.html','404.html','object.html?id=G057','object.html?id=G089']:
                    name=path.replace('object.html?id=','dossier-').replace('.html','')
                    page.screenshot(path=str(ROOT/'screenshots'/f'{name}-1366.png'),full_page=True)
                if width in (360,390,768,1920) and path=='index.html':
                    page.screenshot(path=str(ROOT/'screenshots'/f'home-{width}.png'),full_page=True)
                if width==390 and path in ['registry.html','submit.html','object.html?id=G089']:
                    name=path.replace('object.html?id=','dossier-').replace('.html','')
                    page.screenshot(path=str(ROOT/'screenshots'/f'{name}-390.png'),full_page=True)
            record(f'Все страницы: {width}×{height}, без горизонтального переполнения')
        for href in sorted(links):
            response=context.request.get(href)
            if response.status!=200:
                report['brokenLinks'].append({'url':href,'status':response.status})
        assert not report['brokenLinks'],report['brokenLinks']
        record(f'Внутренние ссылки: {len(links)} адресов')
        # Мобильное меню, Escape и переход с клавиатуры.
        page.set_viewport_size({'width':390,'height':844})
        page.goto(base)
        page.wait_for_selector('.hero')
        menu=page.get_by_role('button',name='Меню',exact=True)
        menu.focus();page.keyboard.press('Enter')
        expect(menu).to_have_attribute('aria-expanded','true')
        expect(page.locator('#main-nav')).to_be_visible()
        page.keyboard.press('Escape')
        expect(menu).to_have_attribute('aria-expanded','false')
        expect(menu).to_be_focused()
        page.keyboard.press('Tab')
        record('Мобильное меню: клавиатура, Escape и возврат фокуса')
        # Темы и сохранение выбора.
        page.set_viewport_size({'width':1366,'height':768})
        page.get_by_role('button',name='Включить тёмную тему').click()
        expect(page.locator('html')).to_have_attribute('data-theme','dark')
        page.reload();page.wait_for_selector('.hero')
        expect(page.locator('html')).to_have_attribute('data-theme','dark')
        page.screenshot(path=str(ROOT/'screenshots'/'home-dark-1366.png'),full_page=True)
        page.get_by_role('button',name='Включить светлую тему').click()
        record('Светлая и тёмная темы сохраняются после перезагрузки')
        # Поиск, все оговорённые варианты обозначения.
        page.goto(urljoin(base,'registry.html'))
        search=page.locator('#registry-search')
        for query in ['Г089','Г-089','G089','089','Вирус счастья','эйфория']:
            search.fill(query)
            expect(page.locator('.results-count')).to_have_text(f'Найдено объектов: 1 / {OBJECT_COUNT}')
            expect(page.locator('#registry-results')).to_contain_text('Вирус счастья')
        search.fill('хрущевка')
        expect(page.locator('.results-count')).to_have_text(f'Найдено объектов: 1 / {OBJECT_COUNT}')
        page.get_by_role('button',name='Сбросить',exact=True).click()
        page.locator('#class-filter').select_option('Г')
        expect(page.locator('.results-count')).to_have_text(f'Найдено объектов: {G_COUNT} / {OBJECT_COUNT}')
        page.locator('#type-filter').select_option('Изображение')
        expect(page.locator('.results-count')).to_have_text(f'Найдено объектов: 1 / {OBJECT_COUNT}')
        page.get_by_role('button',name='Карточки',exact=True).click()
        assert page.locator('.object-card').count()==1
        url=page.url;page.reload();page.wait_for_selector('.object-card')
        assert page.locator('#class-filter').input_value()=='Г'
        assert page.locator('#type-filter').input_value()=='Изображение'
        assert 'view=cards' in page.url
        page.get_by_role('button',name='Сбросить',exact=True).click()
        page.locator('#sort-filter').select_option('name')
        assert page.locator('.object-card h3').first.inner_text()=='Бесконечная хрущёвка'
        page.locator('#sort-filter').select_option('date')
        assert page.locator('.object-card h3').first.inner_text()==LATEST_NAME
        page.locator('#sort-filter').select_option('number')
        assert page.locator('.object-card h3').first.inner_text()=='Фотография'
        search.fill('нет-такого-объекта')
        expect(page.locator('.empty-state')).to_be_visible()
        page.get_by_role('button',name='Сбросить фильтры').click()
        record('Поиск по номеру, названию и описанию; фильтры, сортировки, URL, виды, пустая выдача')
        # Избранное и история.
        page.get_by_role('button',name='В избранное: Г057',exact=True).click()
        page.locator('#favorites-filter').check()
        expect(page.locator('.results-count')).to_have_text(f'Найдено объектов: 1 / {OBJECT_COUNT}')
        page.reload();page.wait_for_selector('.object-card')
        expect(page.locator('.results-count')).to_have_text(f'Найдено объектов: 1 / {OBJECT_COUNT}')
        page.goto(urljoin(base,'object.html?id=G089'))
        page.wait_for_selector('.audio-custom')
        page.goto(base);page.wait_for_selector('.hero')
        expect(page.locator('#home-favorites')).to_contain_text('Г057')
        expect(page.locator('.personal-grid')).to_contain_text('Г089 — Вирус счастья')
        page.get_by_role('button',name='Случайный объект').click()
        page.wait_for_selector('.dossier')
        assert 'object.html?id=' in page.url
        record('Избранное, история просмотров и случайный объект')
        # Досье, оглавление, копирование и печать.
        page.goto(urljoin(base,'object.html?id=G089'));page.wait_for_selector('.audio-custom')
        page.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async (v)=>{window.__copied=v}}})")
        page.get_by_role('button',name='Копировать ссылку').click()
        assert page.evaluate('window.__copied')=='https://pro2max.github.io/oantr/object.html?id=G089'
        for href in page.locator('.toc a').evaluate_all('(nodes)=>nodes.map(n=>n.getAttribute("href"))'):
            assert page.locator(href).count()==1,href
        page.evaluate('window.print=()=>{window.__printed=true}')
        page.get_by_role('button',name='Печать',exact=True).click()
        assert page.evaluate('window.__printed')
        page.emulate_media(media='print')
        expect(page.locator('.site-header')).not_to_be_visible()
        expect(page.locator('.dossier')).to_be_visible()
        page.pdf(path=str(ROOT/'screenshots'/'dossier-G089-print.pdf'),format='A4',print_background=True)
        page.emulate_media(media='screen')
        audio=page.locator('audio')
        assert audio.evaluate('(a)=>a.paused') is True
        assert audio.evaluate('(a)=>a.autoplay') is False
        assert abs(audio.evaluate('(a)=>a.duration')-16.5)<.1
        page.get_by_role('button',name='Воспроизвести',exact=True).click()
        page.wait_for_function('document.querySelector("audio").currentTime>0')
        page.get_by_role('button',name='Пауза',exact=True).click()
        assert audio.evaluate('(a)=>a.paused')
        page.get_by_role('slider',name='Позиция в записи').fill('7')
        page.wait_for_function('Math.abs(document.querySelector("audio").currentTime-7)<.3')
        assert abs(audio.evaluate('(a)=>a.currentTime')-7)<.3
        page.get_by_role('slider',name='Громкость').fill('0.12')
        assert abs(audio.evaluate('(a)=>a.volume')-.12)<.01
        page.locator('.audio-fallback summary').click()
        expect(audio).to_be_visible()
        record('Досье: оглавление, копирование, печать; аудио: пауза, перемотка, громкость, длительность, волна')
        # Без Web Audio API остаётся нативный плеер.
        fallback=context.new_page()
        fallback.add_init_script('window.AudioContext=undefined;window.webkitAudioContext=undefined')
        fallback.goto(urljoin(base,'object.html?id=G089'))
        fallback.wait_for_selector('audio')
        expect(fallback.locator('audio')).to_be_visible()
        assert fallback.locator('.audio-custom').count()==0
        fallback.close()
        record('Резервный аудиоплеер без Web Audio API')
        page.goto(urljoin(base,'object.html?id=G057'));page.wait_for_selector('.blocked-media')
        assert page.locator('.blocked-media button,.blocked-media a,.blocked-media img').count()==0
        record('Материал Г057 заблокирован и не содержит разблокировки или изображения')
        # Заявка и валидация.
        page.goto(urljoin(base,'submit.html'));page.wait_for_selector('.submission-form')
        page.get_by_role('button',name='Подготовить заявку',exact=True).click()
        expect(page.locator('.form-errors')).to_be_visible()
        values={'author':'Архивный автор','name':'Проверка формы','number':'Г089','type':'Предмет',
                'description':'Проверочный текст вымышленной заявки. Не публиковать.',
                'properties':'Проверочное описание свойств.','safety':'Проверочное описание мер безопасности.'}
        for name,value in values.items():page.locator(('#rich-' if name in ['description','properties','safety'] else '#field-')+name).fill(value)
        page.locator('#field-class').select_option('Г')
        expect(page.locator('.number-warning')).to_be_visible()
        page.locator('#field-number').fill('Г123')
        page.locator('#consent').check()
        page.reload();page.wait_for_selector('.submission-form')
        assert page.locator('#field-author').input_value()==values['author']
        assert page.locator('#consent').is_checked()
        page.get_by_role('button',name='Предварительный просмотр',exact=True).click()
        expect(page.locator('.dossier-preview h1')).to_have_text(values['name'])
        page.locator('#field-name').fill('<img src=x onerror=alert(1)>')
        expect(page.locator('.dossier-preview h1')).to_have_text('<img src=x onerror=alert(1)>')
        assert page.locator('.dossier-preview img').count()==0
        page.locator('#field-name').fill(values['name'])
        page.locator('#field-media').fill('javascript:alert(1)')
        page.get_by_role('button',name='Подготовить заявку',exact=True).click()
        expect(page.locator('.form-errors')).to_contain_text('https://')
        page.locator('#field-media').fill('https://example.com/media.png')
        page.get_by_role('button',name='Подготовить заявку',exact=True).click()
        expect(page.locator('.handoff-panel')).to_be_visible()
        href=page.locator('#github-continue').get_attribute('href')
        query=parse_qs(urlsplit(href).query)
        assert urlsplit(href).netloc=='github.com' and '/pro2max/oantr/issues/new' in href
        assert query['title'][0]=='[ЗАЯВКА] Г123 — Проверка формы'
        assert values['description'] in query['body'][0]
        page.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async(v)=>{window.__copied=v}}})")
        page.get_by_role('button',name='Скопировать Markdown',exact=True).click()
        assert 'Проверка формы' in page.evaluate('window.__copied')
        with page.expect_download() as downloaded:
            page.get_by_role('button',name='Скачать Markdown',exact=True).click()
        assert downloaded.value.suggested_filename.endswith('.md')
        with tempfile.TemporaryDirectory() as temp:
            dest=Path(temp)/'application.md';downloaded.value.save_as(dest)
            assert values['description'] in dest.read_text(encoding='utf-8')
        page.locator('#rich-description').fill('Длинный текст заявки. '*900)
        page.get_by_role('button',name='Подготовить заявку',exact=True).click()
        query=parse_qs(urlsplit(page.locator('#github-continue').get_attribute('href')).query)
        assert 'body' not in query
        expect(page.locator('.handoff-panel')).to_contain_text('вставьте весь текст')
        assert page.evaluate("JSON.parse(localStorage.getItem('oantr-submission-draft')).description.length")>15000
        page.once('dialog',lambda d:d.dismiss())
        page.get_by_role('button',name='Очистить черновик',exact=True).click()
        assert page.locator('#field-author').input_value()==values['author']
        page.once('dialog',lambda d:d.accept())
        page.get_by_role('button',name='Очистить черновик',exact=True).click()
        assert page.locator('#field-author').input_value()==''
        page.wait_for_function("localStorage.getItem('oantr-submission-draft')===null")
        assert page.evaluate("localStorage.getItem('oantr-submission-draft')") is None
        record('Заявка: ошибки, коллизия номера, XSS, протоколы, черновик, предпросмотр, Markdown, короткий и длинный URL, подтверждение очистки')
        # Редактор: существующее досье, корректные JSON, новый объект, коллизия номера.
        page.goto(urljoin(base,'editor.html'));page.wait_for_selector('.editor-form')
        page.get_by_role('combobox',name='Открыть существующее досье').select_option('A108')
        page.get_by_role('button',name='Проверить и подготовить файлы').click()
        expect(page.locator('.handoff-panel')).to_be_visible()
        assert page.locator('.dossier-preview h1').inner_text()=='Сухарики'
        with tempfile.TemporaryDirectory() as temp:
            with page.expect_download() as downloaded:page.get_by_role('button',name='Скачать A108.json',exact=True).click()
            dossier_path=Path(temp)/'A108.json';downloaded.value.save_as(dossier_path)
            exported=json.loads(dossier_path.read_text(encoding='utf-8'))
            assert exported['name']=='Сухарики' and exported['class']=='А'
            with page.expect_download() as downloaded:page.get_by_role('button',name='Скачать objects.json',exact=True).click()
            index_path=Path(temp)/'objects.json';downloaded.value.save_as(index_path)
            assert len(json.loads(index_path.read_text(encoding='utf-8'))['objects'])==OBJECT_COUNT
            page.locator('input[type=file]').set_input_files(dossier_path)
            expect(page.locator('#field-editor-name')).to_have_value('Сухарики')
        page.screenshot(path=str(ROOT/'screenshots'/'editor-1366.png'),full_page=True)
        page.get_by_role('combobox',name='Открыть существующее досье').select_option('')
        page.locator('#field-editor-number').fill('А108')
        page.locator('#field-editor-name').fill('Проверка редактора')
        page.locator('#field-editor-type').fill('Предмет')
        page.locator('#field-editor-summary').fill('Локальная проверка. Не публиковать.')
        page.locator('.editor-section textarea').nth(0).fill('Проверочный текст раздела.')
        page.locator('.editor-section textarea').nth(2).fill('Проверочный текст свойств.')
        page.get_by_role('button',name='Проверить и подготовить файлы').click()
        expect(page.locator('.form-errors')).to_contain_text('номер уже занят')
        page.locator('#field-editor-number').fill('А109')
        page.get_by_role('button',name='Проверить и подготовить файлы').click()
        expect(page.locator('.handoff-panel')).to_be_visible()
        with tempfile.TemporaryDirectory() as temp:
            with page.expect_download() as downloaded:page.get_by_role('button',name='Скачать objects.json',exact=True).click()
            dest=Path(temp)/'objects.json';downloaded.value.save_as(dest)
            updated=json.loads(dest.read_text(encoding='utf-8'))
            assert len(updated['objects'])==OBJECT_COUNT+1 and updated['objects'][-1]['id']=='A109'
        assert len(json.loads((ROOT/'data/objects.json').read_text(encoding='utf-8'))['objects'])==OBJECT_COUNT
        record('Редактор: загрузка, импорт, предпросмотр, JSON-досье и индекс, новый объект и коллизии; реестр на диске не изменён')
        # Ошибки загрузки и отсутствие localStorage.
        restricted=context.new_page()
        restricted.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('disabled')}})")
        restricted.goto(urljoin(base,'submit.html'));restricted.wait_for_selector('.submission-form')
        restricted.locator('#field-author').fill('Проверка')
        expect(restricted.locator('.draft-status')).to_contain_text('не разрешает сохранение')
        restricted.close()
        failure=context.new_page();failure.route('**/data/objects.json',lambda r:r.fulfill(status=503,body='Unavailable'))
        failure.goto(base);failure.wait_for_selector('#main h1')
        expect(failure.locator('#main h1')).to_have_text('Архив временно недоступен')
        failure.close()
        page.goto(urljoin(base,'object.html?id=does-not-exist'));page.wait_for_selector('#main h1')
        expect(page.locator('#main h1')).to_have_text('Досье не найдено')
        page.goto(urljoin(base,'missing/deep/page'));page.wait_for_selector('#main h1')
        expect(page.locator('#main h1')).to_have_text('Документ не найден')
        assert page.locator('.site-header').count()==1
        record('Обработка недоступного хранилища, ошибки загрузки, неверного номера и вложенного URL 404')
        assert not report['consoleErrors'],report['consoleErrors']
        record('Нет непредвиденных ошибок JavaScript и консоли')
        browser.close()
    original=ROOT/'SCP-9521_infected_scream.wav';copy=ROOT/'assets/audio/G089_scream.wav'
    assert hashlib.sha256(original.read_bytes()).digest()==hashlib.sha256(copy.read_bytes()).digest()
    record('Оригинал аудио сохранён; SHA-256 копии совпадает')
    report['result']='passed'
    (ROOT/'tests/report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('Все проверки пройдены.',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',default='http://127.0.0.1:4173/oantr/')
    parser.add_argument('--browser',default='C:/Program Files/Google/Chrome/Application/chrome.exe')
    args=parser.parse_args()
    run(args.base,args.browser)
