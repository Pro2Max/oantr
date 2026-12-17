"""Проверка визуального редактора и вложений без отправки заявок на GitHub."""
import argparse
import hashlib
import io
import json
import tempfile
import zipfile
from pathlib import Path
from urllib.parse import urlsplit,parse_qs
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
def run(base,browser_path):
    checks=[]
    def passed(name):checks.append(name);print('PASS:',name,flush=True)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=browser_path,headless=True,args=['--no-proxy-server'])
        context=browser.new_context(viewport={'width':1366,'height':900},reduced_motion='reduce')
        context.route('https://github.com/**',lambda r:r.abort())
        page=context.new_page();errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.goto(base+'object.html?id=A108');page.wait_for_selector('.document-section img')
        image=page.locator('.document-section img');image.scroll_into_view_if_needed()
        page.wait_for_function('document.querySelector(".document-section img").naturalWidth===1536')
        page.screenshot(path=str(ROOT/'screenshots/dossier-A108-1366.png'),full_page=True)
        assert hashlib.sha256((ROOT/'А108.png').read_bytes()).digest()==hashlib.sha256((ROOT/'assets/images/A108.png').read_bytes()).digest()
        passed('А108: оригинальное изображение видно в досье и сохранено без изменений')
        page.goto(base+'media.html');page.wait_for_selector('.media-entry img')
        expect(page.locator('.media-entry')).to_have_count(3)
        passed('Изображение А108 автоматически появилось в медиатеке')
        # Старый текстовый черновик сохраняется при переходе к визуальному редактору.
        page.evaluate("localStorage.setItem('oantr-submission-draft',JSON.stringify({author:'Проверка',name:'Проба редактора',description:'Старый текстовый черновик.',properties:'Свойства объекта.',safety:'Меры безопасности.',class:'Г',type:'Предмет'}))")
        page.goto(base+'submit.html');page.wait_for_selector('.submission-form[data-ready=true]')
        expect(page.locator('#rich-description')).to_have_text('Старый текстовый черновик.')
        passed('Прежний текстовый черновик мигрирует без потери содержимого')
        page.locator('#field-name').fill('Проверка визуального досье');page.locator('#field-number').fill('Г123')
        description=page.locator('#rich-description');description.fill('Подтверждённое наблюдение. Проверка оформления.')
        def select_text(selector,text):
            page.locator(selector).evaluate("""(root,text)=>{const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node;while(node=walker.nextNode()){const index=node.textContent.indexOf(text);if(index>=0){root.focus();const range=document.createRange();range.setStart(node,index);range.setEnd(node,index+text.length);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);document.dispatchEvent(new Event('selectionchange'));return;}}throw new Error('Текст для выделения не найден')}""",text)
        select_text('#rich-description','Подтверждённое')
        page.get_by_role('button',name='Полужирный',exact=True).click()
        expect(description.locator('b,strong')).to_have_text('Подтверждённое')
        select_text('#rich-description','наблюдение')
        page.get_by_role('button',name='Курсив',exact=True).click()
        expect(description.locator('i,em')).to_have_text('наблюдение')
        page.get_by_role('button',name='Подчёркнутый',exact=True).click()
        assert description.locator('u').count()>=1
        # Список и выравнивание работают в другом разделе.
        properties=page.locator('#rich-properties');properties.fill('Подтверждённое свойство.')
        page.get_by_role('button',name='Маркированный список',exact=True).click()
        expect(properties.locator('ul li')).to_have_text('Подтверждённое свойство.')
        page.get_by_role('button',name='По центру',exact=True).click()
        assert 'center' in properties.evaluate('(e)=>e.outerHTML')
        page.get_by_role('button',name='Отменить',exact=True).click()
        page.get_by_role('button',name='Повторить',exact=True).click()
        assert 'center' in properties.evaluate('(e)=>e.outerHTML')
        safety=page.locator('#rich-safety');safety.fill('Меры безопасности для теста.');safety.click()
        page.get_by_role('combobox',name='Стиль абзаца').select_option('h2')
        assert safety.locator('h2').count()==1
        passed('Форматирование: полужирный, курсив, подчёркивание, списки, выравнивание, заголовки, отмена и повтор')
        # Таблица.
        page.locator('#rich-extra').click()
        page.get_by_role('button',name='Таблица',exact=True).click()
        page.get_by_label('Количество строк',exact=True).fill('2')
        page.get_by_label('Количество столбцов',exact=True).fill('2')
        page.get_by_role('button',name='Вставить таблицу',exact=True).click()
        expect(page.locator('#rich-extra table tr')).to_have_count(2)
        page.locator('#rich-extra th').first.fill('Параметр');page.locator('#rich-extra th').nth(1).fill('Наблюдение')
        passed('Таблица вставляется и редактируется')
        # Ссылки и протоколы.
        page.locator('#rich-history').click()
        page.get_by_role('button',name='Ссылка',exact=True).click()
        page.get_by_label('Адрес ссылки',exact=True).fill('javascript:alert(1)')
        page.get_by_role('button',name='Вставить ссылку',exact=True).click()
        expect(page.locator('.dialog-error')).to_contain_text('http://')
        page.get_by_label('Адрес ссылки',exact=True).fill('https://example.com/observation')
        page.get_by_label('Текст ссылки',exact=True).fill('Материал автора')
        page.get_by_role('button',name='Вставить ссылку',exact=True).click()
        expect(page.locator('#rich-history a')).to_have_attribute('href','https://example.com/observation')
        passed('Ссылки вставляются; javascript: отклоняется')
        # Картинка и аудио с устройства.
        description.click()
        page.get_by_role('button',name='Изображение',exact=True).click()
        page.get_by_label('Выбрать изображения',exact=True).set_input_files(ROOT/'assets/images/A108.png')
        page.wait_for_selector('#rich-description .rich-media img')
        page.get_by_role('textbox',name='Подпись: A108.png',exact=True).fill('Иллюстрация к проверочному досье')
        page.locator('#rich-properties').click()
        page.get_by_role('button',name='Аудиозапись',exact=True).click()
        page.get_by_label('Выбрать аудиофайлы',exact=True).set_input_files(ROOT/'assets/audio/G089_scream.wav')
        page.wait_for_selector('#rich-properties audio')
        audio=page.locator('#rich-properties audio')
        page.wait_for_function('document.querySelector("#rich-properties audio").readyState>=1')
        assert audio.evaluate('(a)=>a.paused&&!a.autoplay')
        assert abs(audio.evaluate('(a)=>a.duration')-16.5)<.1
        assert '2 влож.' in page.locator('.draft-status').inner_text()
        page.reload();page.wait_for_selector('.submission-form[data-ready=true]')
        page.wait_for_function('document.querySelector("#rich-description img").naturalWidth>0')
        assert page.locator('#rich-description b,#rich-description strong').count()>=1
        assert page.locator('#rich-properties audio').count()==1
        expect(page.get_by_role('textbox',name='Подпись: A108.png',exact=True)).to_have_value('Иллюстрация к проверочному досье')
        page.screenshot(path=str(ROOT/'screenshots/composer-with-media-1366.png'),full_page=True)
        passed('Изображение, подпись и аудио вставляются; форматирование и файлы восстанавливаются после перезагрузки')
        # Снимок мобильного редактора с реальными вложениями.
        for width,height in [(360,800),(390,844),(768,1024),(1366,768),(1920,1080)]:
            page.set_viewport_size({'width':width,'height':height})
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
            if width==390:page.screenshot(path=str(ROOT/'screenshots/composer-with-media-390.png'),full_page=True)
        passed('Документ с изображением, аудио и таблицей помещается на пяти заданных размерах экрана')
        page.set_viewport_size({'width':1366,'height':900})
        page.get_by_role('button',name='Предварительный просмотр',exact=True).click()
        expect(page.locator('.dossier-preview .rich-media img')).to_have_attribute('alt','Иллюстрация к проверочному досье')
        assert page.locator('.dossier-preview audio').count()==1
        assert page.locator('.dossier-preview strong,.dossier-preview b').count()>=1
        assert page.locator('.dossier-preview table').count()==1
        assert page.locator('.dossier-preview .media-edit-controls').count()==0
        passed('Предпросмотр сохраняет оформление, таблицу и медиа; кнопки редактирования в документ не попадают')
        # Markdown, GitHub URL и ZIP.
        page.locator('#consent').check();page.get_by_role('button',name='Подготовить заявку',exact=True).click()
        expect(page.locator('.handoff-panel')).to_be_visible()
        expect(page.locator('.handoff-panel')).to_contain_text('Осталось прикрепить файлы')
        href=page.locator('#github-continue').get_attribute('href');query=parse_qs(urlsplit(href).query)
        assert 'blob:' not in href and 'data:' not in href
        assert query['title'][0]=='[ЗАЯВКА] Г123 — Проверка визуального досье'
        page.locator('.handoff-panel summary').click()
        body=page.locator('.markdown-preview').inner_text()
        assert '**Подтверждённое**' in body and 'A108.png' in body and 'G089_scream.wav' in body
        assert 'blob:' not in body and '| Параметр | Наблюдение |' in body
        with page.expect_download() as result:page.get_by_role('button',name='Скачать ZIP с файлами',exact=True).click()
        with tempfile.TemporaryDirectory() as temp:
            path=Path(temp)/'application.zip';result.value.save_as(path)
            with zipfile.ZipFile(path) as archive:
                assert archive.testzip() is None
                names=archive.namelist();assert all(n in names for n in ['application.md','github-issue.md','draft.json','README.txt'])
                image_name=next(n for n in names if n.endswith('-A108.png'));audio_name=next(n for n in names if n.endswith('-G089_scream.wav'))
                assert archive.read(image_name)==(ROOT/'assets/images/A108.png').read_bytes()
                assert archive.read(audio_name)==(ROOT/'assets/audio/G089_scream.wav').read_bytes()
                state=json.loads(archive.read('draft.json'))
                assert state['version']==2 and len(state['attachments'])==2
                assert 'attachments/' in archive.read('application.md').decode('utf-8')
                assert 'blob:' not in archive.read('github-issue.md').decode('utf-8')
        passed('GitHub получает Markdown и инструкцию прикрепления; ZIP читается и содержит точные оригиналы файлов, документ и JSON')
        # Не допускаем активный HTML при вставке из Word / браузера.
        page.locator('#rich-extra').click()
        page.locator('#rich-extra').evaluate("""node=>{const transfer=new DataTransfer();transfer.setData('text/html','<p><b>Безопасный текст</b><script>window.__xss=true</script><img src=x onerror="window.__xss=true"><a href="javascript:window.__xss=true">плохая ссылка</a><iframe srcdoc="<script>window.__xss=true</script>"></iframe></p>');node.dispatchEvent(new ClipboardEvent('paste',{clipboardData:transfer,bubbles:true,cancelable:true}));}""")
        assert page.evaluate('window.__xss') is None
        assert page.locator('#rich-extra script,#rich-extra iframe,#rich-extra img,#rich-extra [onerror],#rich-extra a[href^="javascript:"]').count()==0
        expect(page.locator('#rich-extra')).to_contain_text('Безопасный текст')
        passed('Вставленный HTML проходит whitelist; скрипты, iframe, обработчики и опасные ссылки не исполняются')
        # Удаление вложения сохраняет возможность отмены.
        page.get_by_role('button',name='Удалить вложение A108.png',exact=True).click()
        assert page.locator('#rich-description img').count()==0
        page.get_by_role('button',name='Отменить',exact=True).click()
        assert page.locator('#rich-description img').count()==1
        passed('Удаление изображения можно отменить')
        # Обычная ошибка формата файла не ломает редактор.
        page.locator('#rich-description').click();page.get_by_role('button',name='Изображение',exact=True).click()
        page.get_by_label('Выбрать изображения',exact=True).set_input_files({'name':'unsafe.html','mimeType':'text/html','buffer':b'<script>alert(1)</script>'})
        expect(page.locator('#toast')).to_contain_text('Поддерживаются')
        passed('Неподдерживаемые файлы отклоняются понятным сообщением')
        # Подтверждённая очистка удаляет файл из IndexedDB и текст из localStorage.
        page.once('dialog',lambda d:d.accept());page.get_by_role('button',name='Очистить черновик',exact=True).click()
        expect(page.locator('#rich-description')).to_be_empty()
        page.wait_for_function("localStorage.getItem('oantr-submission-draft')===null")
        assert page.evaluate("localStorage.getItem('oantr-submission-draft')") is None
        count=page.evaluate("""async()=>{const db=await new Promise(resolve=>{const request=indexedDB.open('oantr-submission-files',1);request.onsuccess=()=>resolve(request.result)});return await new Promise(resolve=>{const request=db.transaction('files').objectStore('files').count();request.onsuccess=()=>resolve(request.result)})}""")
        assert count==0
        passed('Очистка по подтверждению удаляет текст, оформление и локальные файлы')
        assert not errors,errors
        passed('Непредвиденных ошибок JavaScript нет; Issues не отправлялись')
        browser.close()
    report={'result':'passed','checks':checks,'consoleErrors':errors}
    (ROOT/'tests/composer-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',default='http://127.0.0.1:4173/oantr/')
    parser.add_argument('--browser',default='C:/Program Files/Google/Chrome/Application/chrome.exe')
    args=parser.parse_args();run(args.base,args.browser)
