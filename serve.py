"""Local development server with a fixed, read-only openFDA route."""
import re
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class Desk(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.headers.get('Host') != '127.0.0.1:8765':
            return self.send_error(403)
        path = '/index.html' if self.path == '/' else self.path
        if path in ("/app.mjs?v=reviewB","/engine.mjs?v=reviewB"):
            path = path.split("?")[0]
        if path in ('/index.html','/app.mjs','/engine.mjs'):
            body = Path(__file__).with_name(path[1:]).read_bytes()
            mime = 'text/html' if path.endswith('.html') else 'text/javascript'
        elif re.fullmatch(r'/feed\?limit=1000(&skip=([1-9]|1[0-9]|2[0-4])000)?',path):
            try:
                with urllib.request.urlopen('https://api.fda.gov/drug/shortages.json'+path[5:],timeout=15) as response:
                    body = response.read()
            except Exception as exc:
                return self.send_error(getattr(exc,'code',502))
            mime = 'application/json'
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(body)


if __name__=='__main__':
    ThreadingHTTPServer(('127.0.0.1',8765),Desk).serve_forever()

