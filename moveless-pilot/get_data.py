"""Fetch the pinned public validation file on demand. No model or credentials."""
from hashlib import sha256
from urllib.request import urlopen

from pilot import DATA, SHA

REVISION='b606183e56d972f85850125f9191932cbea654c3'
URL=('https://huggingface.co/datasets/gradient-spaces/SSR-3DFRONT/resolve/'
     +REVISION+'/data/val-00000-of-00001.parquet')

if __name__=='__main__':
    if DATA.exists():
        payload=DATA.read_bytes()
    else:
        with urlopen(URL,timeout=60) as response:
            payload=response.read(848613)
    if sha256(payload).hexdigest()!=SHA:
        raise ValueError('Validation file failed its SHA-256 check')
    if not DATA.exists():
        DATA.write_bytes(payload)
    print('Verified',DATA.name)
