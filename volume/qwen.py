"""Run the paired visual probes on an already installed Ollama qwen3.5:2b.

python -B qwen.py path/to/panels

The directory must contain task.txt and A.png through H.png, each with a
corresponding A-measured.png etc. The output qwen.json is checkpointed after
every image. Repeating the command resumes only matching model and input hashes.
"""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
from contextlib import contextmanager

MODEL = 'qwen3.5:2b'
SETTINGS = dict(model=MODEL, stream=False, think=False, format='json',
                options=dict(temperature=0, seed=0, num_ctx=4096, num_predict=192))


@contextmanager
def local_server(folder):
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        origin = '127.0.0.1:' + str(sock.getsockname()[1])
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}))

    def api(endpoint, payload=None, timeout=120):
        body = json.dumps(payload).encode() if payload is not None else None
        req = urllib.request.Request('http://' + origin + '/api/' + endpoint,
                                     body, {'Content-Type': 'application/json'})
        try:
            with client.open(req, timeout=timeout) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            raise RuntimeError(error.read().decode()) from error

    env = dict(os.environ, OLLAMA_HOST=origin, OLLAMA_NO_CLOUD='1',
               OLLAMA_NOPRUNE='1', OLLAMA_NUM_PARALLEL='1', OLLAMA_MAX_LOADED_MODELS='1',
               TEMP=str(folder), TMP=str(folder), TMPDIR=str(folder))
    server = subprocess.Popen(['ollama', 'serve'], env=env, stdout=subprocess.DEVNULL,
                              stderr=subprocess.DEVNULL,
                              creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    try:
        for _ in range(60):
            if server.poll() is not None:
                raise RuntimeError('Private Ollama server failed to start')
            try:
                version = api('version', timeout=1)['version']
                break
            except OSError:
                time.sleep(.25)
        else:
            raise TimeoutError('No response from private Ollama server')
        model = next((m for m in api('tags')['models'] if m['name'] == MODEL), None)
        if not model or 'vision' not in api('show', {'model': MODEL})['capabilities']:
            raise RuntimeError('Install the local vision model before running')
        print('Ollama', version, MODEL, model['digest'], flush=True)
        yield api, dict(version=version, digest=model['digest'], settings=SETTINGS)
    finally:
        if server.poll() is None:
            try:
                if any(m['name'] == MODEL for m in api('ps', timeout=3)['models']):
                    api('generate', dict(model=MODEL, keep_alive=0, stream=False), timeout=15)
            finally:
                server.terminate()
                server.wait(timeout=10)


def run(folder, check=False):
    output = folder / 'qwen.json'
    template = (folder / 'task.txt').read_text(encoding='utf-8')
    with tempfile.TemporaryDirectory(dir=folder) as temp, local_server(Path(temp)) as (api, config):
        if check:
            return
        config['template'] = template
        log = json.loads(output.read_text(encoding='utf-8')) if output.exists() else dict(
            config=config, results={})
        if log['config'] != config:
            raise ValueError('Run configuration changed. Choose a new output directory.')
        for suffix in ('', '-measured'):
            for name in 'ABCDEFGH':
                image = folder / (name + suffix + '.png')
                data = image.read_bytes()
                digest = hashlib.sha256(data).hexdigest()
                if image.name in log['results']:
                    if log['results'][image.name]['sha256'] != digest:
                        raise ValueError('Image changed since checkpoint')
                    continue
                message = dict(role='user', content=template.replace('{id}', name),
                               images=[base64.b64encode(data).decode()])
                response = api('chat', dict(SETTINGS, messages=[message]))
                if not response['done'] or response['model'] != MODEL:
                    raise ValueError('Unexpected response from Ollama')
                result = dict(sha256=digest, content=response['message']['content'])
                for field in ('created_at', 'done_reason', 'prompt_eval_count', 'eval_count',
                              'total_duration'):
                    result[field] = response.get(field)
                log['results'][image.name] = result
                tmp = output.with_suffix('.json.tmp')
                tmp.write_text(json.dumps(log, ensure_ascii=False, indent=2), encoding='utf-8')
                tmp.replace(output)
                print(image.name, round(response['total_duration'] / 1e9, 2),
                      'seconds', ascii(result['content']), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--check', action='store_true', help='Check availability without inference')
    opts = parser.parse_args()
    run(opts.folder.resolve(), opts.check)
