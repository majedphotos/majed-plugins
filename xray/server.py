#!/usr/bin/env python3
# يشغّل مراية الأشعة على جهازك بس:  python3 server.py
import os, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8020
os.chdir(os.path.dirname(os.path.abspath(__file__)))
class H(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm', '.webp': 'image/webp'}
    def end_headers(self): self.send_header('cache-control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass
print(f'http://localhost:{PORT}'); ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
