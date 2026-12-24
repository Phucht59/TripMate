"""Explicit, one-time public download. No credentials or product data."""
import hashlib
from pathlib import Path
from urllib.request import urlopen

REVISION = "dedd1e35000301332db9d8d769b3c0f9d5af72ad"
ROOT = Path(__file__).resolve().parents[2] / ".local" / "disc-model" / REVISION
FILES = {
    "onnx/text_model_int8.onnx": "3a0603d3a00c05a80a6ded4743c16aaac7b1e62cdcc7e362e7ce418659b96400",
    "onnx/vision_model_int8.onnx": "0dd31785a2713f1113ef2272472165c69d580473dae38d7b47568ac587795e70",
    "tokenizer.json": "cb9140fae3ac5122c972d37adf83e1248471a38147ad76f8215c8872c6fd8322",
    "preprocessor_config.json": "2e52d8e8492b5c496ae04c37bfa09760469fb18b",
}

def valid(path,expected):
    if not path.is_file():
        return False
    if len(expected)==40:
        raw=path.read_bytes()
        return hashlib.sha1(f"blob {len(raw)}\0".encode()+raw).hexdigest()==expected
    with path.open("rb") as f:
        return hashlib.file_digest(f,"sha256").hexdigest()==expected

def fetch():
    for name,expected in FILES.items():
        dest=ROOT/name
        dest.parent.mkdir(parents=True,exist_ok=True)
        if valid(dest,expected):
            continue
        tmp=dest.with_suffix(".part")
        url=f"https://huggingface.co/onnx-community/siglip2-base-patch16-224-ONNX/resolve/{REVISION}/{name}"
        print("Getting",name,flush=True)
        with urlopen(url,timeout=120) as stream,tmp.open("wb") as out:
            while chunk:=stream.read(1024*1024):
                out.write(chunk)
                if out.tell()>300000000:
                    raise ValueError("size")
        if not valid(tmp,expected):
            raise ValueError("checksum")
        tmp.replace(dest)
        print(dest.stat().st_size,flush=True)

if __name__=="__main__":
    fetch()
