"""Локальный сервер с тем же подкаталогом, что и на GitHub Pages."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit, unquote
import argparse
import re

ROOT = Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.json': 'application/json', '.svg':'image/svg+xml', '.wav':'audio/wav'}
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)
    def do_GET(self):
        parsed = urlsplit(self.path)
        if parsed.path in ('/', '/oantr'):
            self.send_response(302)
            self.send_header('Location', '/oantr/')
            self.end_headers()
            return
        if parsed.path.startswith('/oantr/'):
            self.path = parsed.path[len('/oantr'):] + ('?' + parsed.query if parsed.query else '')
        if '..' in unquote(urlsplit(self.path).path).split('/'):
            self.send_error(400)
            return
        super().do_GET()
    def do_HEAD(self):
        parsed = urlsplit(self.path)
        if parsed.path.startswith('/oantr/'):
            self.path = parsed.path[len('/oantr'):] + ('?' + parsed.query if parsed.query else '')
        super().do_HEAD()
    def send_head(self):
        self.byte_range = None
        path=Path(self.translate_path(self.path))
        requested=self.headers.get('Range','')
        if requested and path.is_file():
            match=re.fullmatch(r'bytes=(\d*)-(\d*)',requested)
            size=path.stat().st_size
            if match and size:
                start=int(match[1]) if match[1] else max(0,size-int(match[2] or size))
                end=min(size-1,int(match[2])) if match[1] and match[2] else size-1
                if start> end or start>=size:
                    self.send_response(416)
                    self.send_header('Content-Range',f'bytes */{size}')
                    self.end_headers()
                    return None
                content=path.open('rb')
                content.seek(start)
                self.byte_range=(start,end)
                self.send_response(206)
                self.send_header('Content-Type',self.guess_type(str(path)))
                self.send_header('Content-Length',str(end-start+1))
                self.send_header('Content-Range',f'bytes {start}-{end}/{size}')
                self.send_header('Accept-Ranges','bytes')
                self.end_headers()
                return content
        return super().send_head()
    def end_headers(self):
        self.send_header('Accept-Ranges','bytes')
        super().end_headers()
    def copyfile(self,source,outputfile):
        if self.byte_range:
            left=self.byte_range[1]-self.byte_range[0]+1
            while left:
                part=source.read(min(left,65536))
                if not part:
                    break
                outputfile.write(part)
                left-=len(part)
        else:
            super().copyfile(source,outputfile)
    def send_error(self, code, message=None, explain=None):
        if code == 404:
            content = (ROOT / '404.html').read_bytes()
            self.send_response(404)
            self.send_header('Content-Type','text/html; charset=utf-8')
            self.send_header('Content-Length',str(len(content)))
            self.end_headers()
            if self.command != 'HEAD':
                self.wfile.write(content)
            return
        super().send_error(code, message, explain)

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=4173)
    args=parser.parse_args()
    print(f'ОАНТР: http://127.0.0.1:{args.port}/oantr/', flush=True)
    ThreadingHTTPServer(('127.0.0.1',args.port), Handler).serve_forever()
