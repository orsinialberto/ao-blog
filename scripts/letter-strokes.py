"""Pen strokes of the letters written in the splash of the homepage: src/components/home/splash/strokes.json.

Run it when a text of the hero changes:
    pip install numpy opencv-python pillow fonttools brotli scipy
    python3 scripts/hero-title-fill.py     # only if the title changes
    python3 scripts/letter-strokes.py

Strokes are the centre lines of the glyphs, joined where the direction goes on. Points are [x, y, half thickness]
in em, y down from the baseline.
"""
import json,pathlib,tempfile,numpy as np,cv2
from PIL import Image,ImageDraw,ImageFont
from fontTools.ttLib import TTFont
from scipy.ndimage import distance_transform_edt
ROOT=pathlib.Path(__file__).resolve().parent.parent
FONTS=ROOT/"src/assets/fonts"
def thin(b):
    b=b.astype(np.uint8)
    while True:
        n=0
        for step in(0,1):
            p=np.pad(b,1);P=[p[:-2,1:-1],p[:-2,2:],p[1:-1,2:],p[2:,2:],p[2:,1:-1],p[2:,:-2],p[1:-1,:-2],p[:-2,:-2]]
            B=sum(P);A=sum(((P[i]==0)&(P[(i+1)%8]==1)).astype(int) for i in range(8))
            c=(P[0]*P[2]*P[4]==0)&(P[2]*P[4]*P[6]==0) if step==0 else (P[0]*P[2]*P[6]==0)&(P[0]*P[4]*P[6]==0)
            k=(b==1)&(B>=2)&(B<=6)&(A==1)&c;n+=k.sum();b[k]=0
        if n==0:return b
def trace(sk):
    pts=set(map(tuple,np.argwhere(sk)))
    def nb(p):
        o=[(p[0]+a,p[1]+b) for a,b in((-1,0),(1,0),(0,-1),(0,1)) if (p[0]+a,p[1]+b) in pts]
        for a,b in((-1,-1),(-1,1),(1,-1),(1,1)):
            q=(p[0]+a,p[1]+b)
            if q in pts and (p[0]+a,p[1]) not in pts and (p[0],p[1]+b) not in pts:o.append(q)
        return o
    N={p:nb(p) for p in pts};nodes=[p for p in pts if len(N[p])!=2];used=set();E=[]
    def walk(a,b):
        path=[a,b];used.add((a,b));used.add((b,a))
        while len(N[path[-1]])==2:
            n=[q for q in N[path[-1]] if q!=path[-2]]
            if not n or (path[-1],n[0]) in used:break
            used.add((path[-1],n[0]));used.add((n[0],path[-1]));path.append(n[0])
        return path
    for a in nodes:
        for b in N[a]:
            if (a,b) not in used:E.append(walk(a,b))
    seen={p for e in E for p in e}
    for p in sorted(pts):
        if p not in seen and len(N[p])==2:
            e=walk(p,N[p][0]);E.append(e);seen|=set(e)
    return E
def strokes(font,ch,px,prune):
    f=ImageFont.truetype(font,px);im=Image.new("L",(px*2,px*2));ImageDraw.Draw(im).text((px//2,px*5//4),ch,font=f,fill=255,anchor="ls")
    b=cv2.GaussianBlur(np.array(im),(0,0),px/110)>127;D=distance_transform_edt(b)
    E=[e for e in trace(thin(b))]
    ends={}
    for e in E:
        for p in(e[0],e[-1]):ends[p]=ends.get(p,0)+1
    E=[e for e in E if not(len(e)<prune*px and (ends[e[0]]==1)!=(ends[e[-1]]==1))]
    E=[np.array(e,float) for e in E if len(e)>2]
    # join the pieces that go on in the same direction
    def direction(e,end):
        q=e if end==0 else e[::-1];k=min(len(q)-1,max(3,px//25));v=q[k]-q[0];return v/(np.linalg.norm(v)+1e-9)
    while True:
        best=None
        for i in range(len(E)):
            for j in range(i+1,len(E)):
                for a in(0,1):
                    for c in(0,1):
                        g=np.linalg.norm((E[i][0] if a==0 else E[i][-1])-(E[j][0] if c==0 else E[j][-1]))
                        if g>px*.05:continue
                        d=float(direction(E[i],a)@direction(E[j],c))
                        if d<-.55 and(best is None or d<best[0]):best=(d,i,j,a,c)
        if not best:break
        _,i,j,a,c=best;A=E[i][::-1] if a==0 else E[i];B=E[j] if c==0 else E[j][::-1];n=np.vstack([A,B]);E=[e for k,e in enumerate(E) if k not in(i,j)]+[n]
    out=[]
    for e in E:
        k=max(1,px//60);s=np.stack([np.convolve(np.pad(e[:,c],k,mode="edge"),np.ones(2*k+1)/(2*k+1),"valid") for c in(0,1)],1)
        s=cv2.approxPolyDP(np.float32(s)[:,None],px*.004,False)[:,0]
        # hands start from the top, or from the left when the stroke is flat
        d=s[-1]-s[0]
        if(d[0]<-px*.05) or (abs(d[0])<=px*.05 and d[1]<0):s=s[::-1]
        w=[D[int(min(2*px-1,p[0])),int(min(2*px-1,p[1]))]/px for p in s]
        out.append([[round(float((p[1]-px/2)/px),3),round(float((p[0]-px*1.25)/px),3),round(float(r),3)] for p,r in zip(s,w)])
    # dots: a component without a centre line is a small round scribble
    n,lab,st,cen=cv2.connectedComponentsWithStats(np.uint8(b))
    hit={lab[int(p[0]),int(p[1])] for e in E for p in e}
    dots=[]
    for i in range(1,n):
        if i in hit:continue
        r=min(st[i,2],st[i,3])/2/px;cx,cy=(cen[i][0]-px/2)/px,(cen[i][1]-px*1.25)/px
        dots.append([[round(float(cx+np.cos(a)*r*.5),3),round(float(cy+np.sin(a)*r*.5),3),round(float(r*.5),3)] for a in np.linspace(3.6,3.6+6.3,10)])
    size=lambda s:sum(np.hypot(a[0]-b[0],a[1]-b[1]) for a,b in zip(s,s[1:]))
    # stems and bodies first, then small parts; dots at the end
    out=[s for s in out if size(s)>.012] or out
    top=max(map(size,out),default=0)
    out.sort(key=lambda s:(size(s)<top*.3,min(p[0] for p in s)))
    return out+dots
def ttf(name):
    font=TTFont(FONTS/name);font.flavor=None
    path=pathlib.Path(tempfile.gettempdir())/(name+".ttf");font.save(path);return str(path)
hero=[json.loads((ROOT/f"src/i18n/messages/{l}.json").read_text())["components"]["heroSection"] for l in("it","en")]
letters=lambda text:sorted(set(text)-{" "})
title=ttf("hero-title-fill.woff2");hand=ttf("waiting-for-the-sunrise-latin.woff2");coordinates=ttf("red-hat-mono-coordinates.woff2")
result={
    "title":{c:strokes(title,c,300,.09) for c in letters("".join(h["label"] for h in hero))},
    "hand":{c:strokes(hand,c,300,.035) for c in letters("Alberto Orsini"+"".join(h["subtitle"]+h["byline"]+h["place"]+h["browse"] for h in hero))},
    "coordinates":{c:strokes(coordinates,c,300,.035) for c in letters("".join(h["coordinates"] for h in hero))},
}
(ROOT/"src/components/home/splash/strokes.json").write_text(json.dumps(result,separators=(",",":")))
print({name:len(chars) for name,chars in result.items()})
