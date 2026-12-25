"""One bounded CPU batch. stdin carries only normalized RGB thumbnails, no paths or captions."""
import base64, hashlib, io, json, os, sys, time
start=time.perf_counter()
os.environ["TOKENIZERS_PARALLELISM"]="false"
import numpy as np
import onnxruntime as ort
import psutil
from PIL import Image
from fetch_model import ROOT, REVISION, FILES, valid

LABELS={
    "nature":("phong cảnh núi đồi, rừng và hồ","a scenic landscape with trees and mountains or a lake"),
    "sea":("bãi biển, đảo và sóng biển","a coastal landscape with beach, islands or ocean waves"),
    "architecture":("kiến trúc, đường phố cổ và nhà cửa","a historic street or architecture in a city"),
    "landmark":("địa danh, ngôi chùa, di tích lịch sử","a historic landmark or a temple"),
    "food":("món ăn ngon ở địa phương","a photo of a local dish or street food"),
    "cafe":("không gian quán cà phê nhìn ra rừng","a cafe terrace with tables overlooking trees"),
    "drink":("đồ uống trong quán cà phê","a close-up photo of a coffee drink"),
    "hotel":("khách sạn và nơi lưu trú","a hotel or guest room for travellers"),
    "road":("con đường hoặc lối đi","a road or walking trail"),
    "transport":("phương tiện, xe lửa hay tàu thuyền","public transport, trains or boats"),
    "activity":("hoạt động vui chơi ngoài trời","an outdoor recreational activity"),
    "scenic-person":("người đứng trước biển mây nhìn rõ cảnh","a person in a wide scenic mountain landscape above clouds"),
    "group":("ảnh nhóm nhiều người","a posed group photo"),
    "portrait":("ảnh selfie cận mặt nền mờ","a close up selfie portrait with blurred background"),
    "menu":("ảnh bảng hiệu hay thực đơn","a photo of a sign or restaurant menu"),
    "map":("bản đồ đường đi","a map of roads and directions"),
    "poster":("poster giảm giá đồ uống, quảng cáo khuyến mãi","a colorful sales poster advertising discount prices"),
    "screen":("ảnh chụp màn hình điện thoại","a screenshot of a mobile app"),
    "meme":("ảnh chế có chữ","a funny meme with text"),
    "other":("đồ vật cá nhân trong nhà","an unrelated household object indoors"),
}
PROMPTS=[s.lower() for v in LABELS.values() for s in v]
VERSION="siglip2-"+REVISION[:10]+"-int8-single-"+hashlib.sha256(json.dumps(LABELS).encode()).hexdigest()[:10]
def unit(a):
    return a/np.maximum(1e-8,np.linalg.norm(a,axis=-1,keepdims=True))

def session(kind):
    options=ort.SessionOptions()
    options.intra_op_num_threads=2
    options.inter_op_num_threads=1
    options.log_severity_level=3
    return ort.InferenceSession(str(ROOT/f"onnx/{kind}_model_int8.onnx"),options,providers=["CPUExecutionProvider"])

def texts():
    path=ROOT/(VERSION+".npy")
    if path.is_file():
        centers=np.load(path,allow_pickle=False)
        if centers.shape!=(len(LABELS),768) or not np.isfinite(centers).all():
            raise ValueError("invalid class matrix")
        return centers
    from tokenizers import Tokenizer
    tok=Tokenizer.from_file(str(ROOT/"tokenizer.json"))
    tok=tok.compile()  # fixed prompts, tokenizer.json pads to 64
    ids=np.array([row.ids for row in tok.encode_batch(PROMPTS)],dtype=np.int64)
    assert ids.shape==(len(PROMPTS),64)
    model=session("text")
    output=np.concatenate([model.run(["pooler_output"],{"input_ids":ids[i:i+8]})[0] for i in range(0,len(ids),8)])
    centers=unit(unit(output).reshape(len(LABELS),2,768).mean(axis=1))
    temp=path.with_suffix(f".{os.getpid()}.npy")
    np.save(temp,centers,allow_pickle=False)
    temp.replace(path)
    return centers

def describe(vec,centers):
    scores=centers @ vec
    order=np.argsort(-scores)
    top=order[0]
    # A bounded margin against negative prompts, never a probability.
    pos=max(scores[:12])
    neg=max(scores[12:])
    def clip(x):
        return round(float(np.clip(x,0,1)),4)
    return dict(scene=list(LABELS)[top],model=VERSION,travel=clip(.5+12*(pos-neg)),
                confidence=clip((scores[top]-np.median(scores))*10),
                personal=clip(.5+12*(max(scores[12:14])-pos)),
                commercial=clip(.5+12*(scores[16]-max(pos,neg if top!=16 else pos))))

def read(raw):
    if len(raw)>1048576:
        raise ValueError("size")
    with Image.open(io.BytesIO(raw),formats=("WEBP","PNG","JPEG")) as im:
        if max(im.size)>1024 or getattr(im,"n_frames",1)!=1:
            raise ValueError("dimensions")
        im=im.convert("RGB").resize((224,224),Image.Resampling.BILINEAR)
        return (np.asarray(im,dtype=np.float32)/127.5-1).transpose(2,0,1)

def load_model():
    if not all(valid(ROOT/k,v) for k,v in FILES.items()):
        raise ValueError("incomplete local weights")
    return texts(),session("vision")

def image_vectors(raw,model):
    if not 1<=len(raw)<=6:
        raise ValueError("batch")
    matrix=np.stack([read(b) for b in raw])
    # Dynamic int8 activation ranges depend on the other images in a tensor.
    # Reuse only model weights, use singleton tensors so cache hits never
    # change a neighbouring photo's interpretation.
    return np.concatenate([unit(model.run(["pooler_output"],{"pixel_values":matrix[i:i+1]})[0])
                           for i in range(len(matrix))])

def run(raw,loaded=None,cpu_start=0):
    if not 1<=len(raw)<=6:
        raise ValueError("batch")
    centers,model=loaded or load_model()
    ready=time.perf_counter()
    result=image_vectors(raw,model)
    rows=[describe(v,centers) for v in result]
    done=time.perf_counter()
    mem=psutil.Process().memory_info()
    return dict(rows=rows,startupMs=round(1000*(ready-start)),inferenceMs=round(1000*(done-ready)),
                cpuMs=round(1000*(time.process_time()-cpu_start)),peakBytes=getattr(mem,"peak_wset",mem.rss))

if __name__=="__main__":
    if sys.argv[1:]==["--pipe"]:
        # No prompts, captions, paths or identity fields. Release input and
        # result references after every request. A bad frame ends this process.
        loaded=None
        while True:
            line=sys.stdin.buffer.readline(9*1024*1024)
            if not line:
                break
            if not line.endswith(b"\n"):
                raise ValueError("line")
            cpu_start=time.process_time() if loaded else 0
            if loaded:
                start=time.perf_counter()
            request=json.loads(line)
            if not isinstance(request,list) or not 1<=len(request)<=6:
                raise ValueError("batch")
            if loaded is None:
                loaded=load_model()
            result=run([base64.b64decode(s,validate=True) for s in request],loaded,cpu_start)
            del line,request
            print(json.dumps(result,allow_nan=False),flush=True)
            del result
    elif sys.argv[1:]==["--catalog"]:
        catalog=ROOT.parents[2]/"apps/web/public/assets/catalog"
        sources=sorted(catalog.glob("*-thumb.webp"))
        batches=[]
        for i in range(0,len(sources),6):
            if i: start=time.perf_counter()
            files=sources[i:i+6]
            result=run([p.read_bytes() for p in files])
            result["files"]=[p.name for p in files]
            batches.append(result)
        print(json.dumps(batches))
    else:
        request=json.loads(sys.stdin.buffer.readline(9*1024*1024))
        print(json.dumps(run([base64.b64decode(s,validate=True) for s in request]),allow_nan=False))
