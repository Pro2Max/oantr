"""Проверка досье Г068 и его включения в реестр без изменения других статей."""
import argparse
import json
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import urlsplit,parse_qs
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
def run(base,browser_path):
    checks=[]
    def passed(name):checks.append(name);print('PASS:',name,flush=True)
    source=json.loads((ROOT/'data/objects/G068.json').read_text(encoding='utf-8'))
    assert (source['id'],source['number'],source['name'],source['class'],source['type'])==('G068','Г068','Пистолет','Г','Предмет')
    assert len(source['sections'])==7 and source['media']==[]
    expected_note=['Сотрудникам напоминается, что лица, находящиеся под воздействием Г068, полностью осознают происходящее. Проявляемая ими физическая агрессия не отражает их действительных намерений. Отсутствие членораздельной речи не свидетельствует об отсутствии сознания.','Пострадавший слышит вас, понимает вас и будет помнить каждое ваше слово.']
    assert source['sections'][-1]['paragraphs']==expected_note
    for id in ['A108','V486','G057','G089']:
        path=f'data/objects/{id}.json'
        original=subprocess.check_output(['git','show','HEAD:'+path],cwd=ROOT)
        assert (ROOT/path).read_bytes().replace(b'\r\n',b'\n')==original.replace(b'\r\n',b'\n'),path
    passed('Исходные четыре статьи не изменены; идентификатор, класс и текст примечания Г068 корректны')
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=browser_path,headless=True,args=['--no-proxy-server'])
        context=browser.new_context(viewport={'width':1366,'height':768},reduced_motion='reduce',color_scheme='light')
        page=context.new_page();errors=[];bad=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.on('console',lambda message:errors.append(message.text) if message.type=='error' else None)
        page.on('response',lambda response:bad.append({'url':response.url,'status':response.status}) if response.status>=400 else None)
        page.goto(base);page.wait_for_selector('.hero')
        expect(page.locator('.stat-total strong')).to_have_text('05')
        expect(page.locator('.stat-dossiers strong')).to_have_text('05')
        expect(page.locator('.class-text-g')).to_have_text('03')
        expect(page.locator('.archive-row').first).to_contain_text('Пистолет')
        page.goto(base+'registry.html');page.wait_for_selector('#registry-results')
        for query in ['Г068','Г-068','G068','068','Пистолет','двигательных команд','будет помнить каждое ваше слово']:
            page.locator('#registry-search').fill(query)
            expect(page.locator('.results-count')).to_have_text('Найдено объектов: 1 / 5')
            expect(page.locator('#registry-results')).to_contain_text('Пистолет')
        page.locator('#registry-search').fill('')
        page.locator('#class-filter').select_option('Г')
        expect(page.locator('.results-count')).to_have_text('Найдено объектов: 3 / 5')
        page.locator('#type-filter').select_option('Предмет')
        expect(page.locator('.results-count')).to_have_text('Найдено объектов: 1 / 5')
        page.get_by_role('button',name='Карточки',exact=True).click()
        expect(page.locator('.object-card')).to_have_count(1)
        page.get_by_role('link',name='Открыть досье',exact=True).click()
        page.wait_for_selector('.dossier')
        assert parse_qs(urlsplit(page.url).query)['id']==['G068']
        passed('Главная: пять объектов, три класса Г, новое поступление; поиск, фильтры и переход из карточки работают')
        for width,height in [(360,800),(390,844),(768,1024),(1366,768),(1920,1080)]:
            page.set_viewport_size({'width':width,'height':height})
            page.goto(base+'object.html?id=G068');page.wait_for_selector('.dossier')
            expect(page.locator('.document-header h1')).to_have_text('Пистолет')
            expect(page.locator('.document-meta .badge b')).to_have_text('Г')
            assert page.locator('.dossier img,.dossier audio,.blocked-media').count()==0
            assert page.locator('.dossier .document-section').count()==7
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
            for paragraph in expected_note:expect(page.locator('.document-notice')).to_contain_text(paragraph)
            notice_style=page.locator('.document-notice').evaluate('(node)=>({border:getComputedStyle(node).borderLeftWidth,color:getComputedStyle(node).backgroundColor})')
            assert notice_style['border']=='3px'
            for href in page.locator('.toc a').evaluate_all('(nodes)=>nodes.map(n=>n.getAttribute("href"))'):
                assert page.locator(href).count()==1,href
            assert page.locator('.toc').evaluate('(node)=>[...node.childNodes].every(n=>n.nodeType!==Node.TEXT_NODE||!n.textContent.trim())')
            if width in [390,1366]:page.screenshot(path=str(ROOT/'screenshots'/f'dossier-G068-{width}.png'),full_page=True)
        passed('Семь разделов и выделенное примечание корректно показаны на пяти размерах экрана, фото не добавлено')
        page.set_viewport_size({'width':1366,'height':768})
        page.get_by_role('button',name='Включить тёмную тему').click()
        expect(page.locator('html')).to_have_attribute('data-theme','dark')
        page.screenshot(path=str(ROOT/'screenshots/dossier-G068-dark-1366.png'),full_page=True)
        page.emulate_media(media='print')
        expect(page.locator('.site-header')).not_to_be_visible()
        expect(page.locator('.document-notice')).to_be_visible()
        page.pdf(path=str(ROOT/'screenshots/dossier-G068-print.pdf'),format='A4',print_background=True)
        page.emulate_media(media='screen')
        page.get_by_role('button',name='Включить светлую тему').click()
        for href in page.locator('.object-pagination a').evaluate_all('(nodes)=>nodes.map(n=>n.href)'):
            assert context.request.get(href).status==200,href
        page.goto(base+'classification.html');page.wait_for_selector('#class-g')
        expect(page.locator('#class-g')).to_contain_text('Г068 — Пистолет')
        passed('Оглавление, тёмная тема, печатная версия, соседние досье и пример в классификации работают')
        page.goto(base+'registry.html?q=G068');page.wait_for_selector('#registry-results')
        page.get_by_role('link',name='Пистолет',exact=True).click()
        page.wait_for_selector('.dossier')
        expect(page.locator('.document-header h1')).to_have_text('Пистолет')
        page.goto(base+'editor.html');page.wait_for_selector('.editor-form')
        page.get_by_role('combobox',name='Открыть существующее досье').select_option('G068')
        page.get_by_role('button',name='Проверить и подготовить файлы',exact=True).click()
        expect(page.locator('.dossier-preview .document-notice')).to_contain_text(expected_note[-1])
        with page.expect_download() as result:page.get_by_role('button',name='Скачать G068.json',exact=True).click()
        with tempfile.TemporaryDirectory() as temp:
            target=Path(temp)/'G068.json';result.value.save_as(target)
            exported=json.loads(target.read_text(encoding='utf-8'))
            assert exported['sections'][-1]['emphasis']=='notice' and exported['sections'][-1]['paragraphs']==expected_note
        passed('Переход из таблицы работает; редактор сохраняет служебное примечание при экспорте')
        assert not errors,errors
        assert not bad,bad
        passed('Ошибок JavaScript, консоли и неудачных загрузок ресурсов не обнаружено')
        browser.close()
    (ROOT/'tests/G068-report.json').write_text(json.dumps({'result':'passed','base':base,'checks':checks,'consoleErrors':errors,'failedResponses':bad},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',default='http://127.0.0.1:4173/oantr/')
    parser.add_argument('--browser',default='C:/Program Files/Google/Chrome/Application/chrome.exe')
    args=parser.parse_args();run(args.base,args.browser)
