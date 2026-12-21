"""Identify the source of Spatial4D-Bench Figure 9 by normalized image correlation.

Run from any directory with Python 3, PyMuPDF, NumPy, OpenCV (4.11.0).
python match_fig9.py source.tar directory-of-three-MP4s
Comparisons use every decoded frame, no answer, question or order constraints.
Times in the table are zero-based frame / nominal FPS of the constant-rate files.
Correlation is a visual similarity measure, not a probability.
"""
from pathlib import Path
import csv, hashlib, json, sys, tarfile
base=Path(__file__).resolve().parent
import fitz
import cv2 as cv
import numpy as np
cv.setNumThreads(2)
if len(sys.argv)!=3:
 raise SystemExit("Pass the v2 arXiv source archive and a folder of the three example videos.")
src=Path(sys.argv[1])
videos=Path(sys.argv[2])
expected={'0qw2HOHjiyU','1isvIBZ897c','00JAWNvUCrA'}
if any(not (videos/(name+'.mp4')).is_file() for name in expected):
 raise SystemExit('Missing one or more of the three walkthroughs.')
pdf_name='Figures/failure_cases/GPT5_navigation.pdf'
with tarfile.open(src) as t:
 pdf=t.extractfile(pdf_name).read()
with fitz.open(stream=pdf,filetype='pdf') as doc:
 strip=doc.extract_image(doc[0].get_images()[0][0])['image']
fig=cv.imdecode(np.frombuffer(strip,dtype=np.uint8),cv.IMREAD_GRAYSCALE)
sha=lambda b:hashlib.sha256(b).hexdigest()
manifest={'paper_url':'https://arxiv.org/html/2601.00092v2#S4.F9','source_url':'https://arxiv.org/src/2601.00092v2','source_sha256':sha(src.read_bytes()),'figure_path':pdf_name,'figure_pdf_sha256':sha(pdf),'embedded_jpeg_sha256':sha(strip),'video_index':'https://github.com/spatial4d-bench/spatial4d/blob/0f2ec818e01ae22918538df2a07aa83f45456605/index.html#L2211-L2257','videos':{},'parameters':{'x_offsets':[0,233,470,700,926,1154,1386,1706,1934],'tile_crop':'[22:144,x+6:x+223]','video_crop':'[15:345,19:621]','resize':'111x62 INTER_AREA','metric':'dot of mean-centered unit-length grayscale vectors, max over all frames, per tile per video','opencv':cv.__version__,'numpy':np.__version__,'pymupdf':fitz.VersionBind}}
rows=[]
samples=[fig[22:144,x+6:x+223] for x in [0,233,470,700,926,1154,1386,1706,1934]]
def normalize(img):
 arr=cv.resize(img,(111,62),interpolation=cv.INTER_AREA).astype(np.float32).reshape(-1)
 v=arr-arr.mean()
 return v/max(1,np.linalg.norm(v))
targets=np.stack([normalize(sample) for sample in samples])
for video in sorted(videos/(name+'.mp4') for name in expected):
 cap=cv.VideoCapture(str(video))
 times=[]
 normalized=[]
 fps=cap.get(cv.CAP_PROP_FPS)
 while True:
  good,im=cap.read()
  if not good: break
  time=round((cap.get(cv.CAP_PROP_POS_FRAMES)-1)/fps,3)
  times.append(time)
  normalized.append(normalize(cv.cvtColor(im,cv.COLOR_BGR2GRAY)[15:345,19:621]))
 scores=np.stack(normalized)@targets.T
 print(video.stem,'times/s',[times[i] for i in np.argmax(scores,axis=0)],'corr',scores.max(axis=0).round(3))
 cap.release()
 manifest['videos'][video.name]={'url':'https://spatial4d-bench.github.io/spatial4d/qa_examples/navigation/'+video.name,'sha256':sha(video.read_bytes()),'fps':fps,'frames':len(times)}
 for i,k in enumerate(np.argmax(scores,axis=0)):
  rows.append([video.stem,i+1,int(k),times[k],round(float(scores[k,i]),6)])
(base/'match_manifest.json').write_bytes((json.dumps(manifest,indent=2)+'\n').encode())
with (base/'match_table.csv').open('w',newline='',encoding='utf8') as f:
 w=csv.writer(f,lineterminator='\n')
 w.writerow(['video_id','figure_tile','peak_frame_zero_based','peak_seconds','correlation'])
 w.writerows(rows)
