"""Offline comparison of a bounded static catalog. No member media, no saved vectors."""
import json
import re
import sys
import time
from pathlib import Path

from encode import VERSION, describe, image_vectors, load_model, np, psutil

def compare(names):
    if not isinstance(names,list) or not 2<=len(names)<=32 or len(names)!=len(set(names)):
        raise ValueError("invalid catalog size")
    directory=Path(__file__).resolve().parents[2]/"apps/web/public/assets/catalog"
    files=[]
    for name in names:
        if not re.fullmatch(r"[a-z0-9-]+-thumb\.webp",name):
            raise ValueError("invalid catalog name")
        path=(directory/name).resolve(strict=True)
        if path.parent!=directory or path.stat().st_size>1048576:
            raise ValueError("invalid local asset")
        files.append(path)
    begin=time.perf_counter()
    centers,model=load_model()
    ready=time.perf_counter()
    vectors=np.vstack([image_vectors([p.read_bytes() for p in files[i:i+6]],model)
                       for i in range(0,len(files),6)])
    scores=vectors@vectors.T
    rows=[describe(vec,centers) for vec in vectors]
    done=time.perf_counter()
    mem=psutil.Process().memory_info()
    return dict(model=VERSION,rows=rows,scores=scores.tolist(),startupMs=round(1000*(ready-begin)),
                inferenceMs=round(1000*(done-ready)),peakBytes=getattr(mem,"peak_wset",mem.rss))

if __name__=="__main__":
    names=json.loads(sys.stdin.buffer.read(8192))
    print(json.dumps(compare(names),allow_nan=False))
