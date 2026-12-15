"""Open the current local Beijing app; no simulation or model changes."""
import argparse
import json
import socket
import sys
import threading
import time
import urllib.error
import urllib.request
import webbrowser
from pathlib import Path

PROJECT = Path(__file__).resolve().parent
ROOT = PROJECT.parent
VERSION = 'v0.1.3-GVHD'
# Asset gốc của bản lab + lớp trình bày ba chương. So byte để không dùng lại server cũ.
ASSETS = ('index.html', 'app.js', 'problem.js', 'styles.css', 'academy.js', 'controls.js', 'playback.js', 'simulation-view.js',
          'story.html', 'story/story.css', 'story/main.js', 'story/copy.js', 'story/charts.js')


def read_url(url):
    # Local requests must not be sent through a system proxy.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(url, timeout=1) as response:
        return response.read()


def current_server(url):
    try:
        health = json.loads(read_url(url + '/api/health'))
        return (health.get('status') == 'ok'
                and health.get('model_version') == 'equations-v1 / 0.1.2'
                and health.get('app_version') == '0.1.3-GVHD'
                and all(read_url(url + '/' + name) == (PROJECT / 'web' / name).read_bytes()
                        for name in ASSETS)
                and json.loads(read_url(url + '/api/huang/catalog')).get('schema_version') == 'huang-research-v1'
                and read_url(url + '/huang.js') == (PROJECT / 'web' / 'huang.js').read_bytes()
                and json.loads(read_url(url + '/api/huang/replication/status')).get('schema_version') == 'huang-replication-v1'
                and read_url(url + '/replication.js') == (PROJECT / 'web' / 'replication.js').read_bytes())
    except (OSError, ValueError, urllib.error.URLError):
        return False


def port_in_use(port):
    with socket.socket() as connection:
        connection.settimeout(0.3)
        return connection.connect_ex(('127.0.0.1', port)) == 0


def choose_port(first):
    for port in range(first, min(first + 10, 65536)):
        url = f'http://127.0.0.1:{port}'
        if not port_in_use(port):
            return port, False
        if current_server(url):
            return port, True
        print(f'Port {port} belongs to another or older server; trying the next port.', flush=True)
    raise RuntimeError('No free local port found. Close an old server and try again.')


def open_when_ready(url):
    for _ in range(40):
        try:
            if json.loads(read_url(url + '/api/health')).get('status') == 'ok':
                webbrowser.open(url + '/story')
                return
        except (OSError, ValueError, urllib.error.URLError):
            pass
        time.sleep(0.25)
    print('Open this address in your browser: ' + url + '/story', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8766)
    parser.add_argument('--no-browser', action='store_true', help='Start without opening a browser.')
    parser.add_argument('--check', action='store_true', help='Check the launcher without starting a server.')
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error('Port must be between 1 and 65535.')
    for relative in ('server.py',) + tuple('web/' + name for name in ASSETS):
        if not (PROJECT / relative).is_file():
            raise RuntimeError('Current project is missing: beijing_emit/' + relative)
    port, existing = choose_port(args.port)
    url = f'http://127.0.0.1:{port}'
    print(f'E-MIT Beijing {VERSION}: {url}', flush=True)
    print(f'  Bao cao 3 chuong: {url}/story   |   Ban ky thuat: {url}/', flush=True)
    if args.check:
        print('Launcher OK; ' + ('reuse current server.' if existing else 'ready to start.'), flush=True)
        return
    if existing:
        print('Using the current server already running at this address.', flush=True)
        if not args.no_browser:
            webbrowser.open(url + '/story')
        return
    print('Keep this window open. Press Ctrl+C here to stop the server.', flush=True)
    if not args.no_browser:
        threading.Thread(target=open_when_ready, args=(url,), daemon=True).start()
    sys.path.insert(0, str(ROOT))
    from beijing_emit.server import main as serve
    original_args = sys.argv
    sys.argv = ['beijing_emit.server', '--port', str(port)]
    try:
        serve()
    finally:
        sys.argv = original_args


if __name__ == '__main__':
    try:
        main()
    except (OSError, RuntimeError) as error:
        print('Cannot open E-MIT: ' + str(error), file=sys.stderr)
        sys.exit(1)
