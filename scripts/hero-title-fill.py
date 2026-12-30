"""The letters of the home titles filled in, without the pencil strokes inside: src/assets/fonts/hero-title-fill.woff2.
Run it when a title changes (see letter-strokes.py for the packages). The font is renamed as its licence asks."""
import json,pathlib
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.areaPen import AreaPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
ROOT=pathlib.Path(__file__).resolve().parent.parent;D=str(ROOT/"src/assets/fonts")+"/"
titles=" ".join(json.loads((ROOT/f"src/i18n/messages/{l}.json").read_text())["components"]["heroSection"]["label"] for l in("it","en"))
f=TTFont(D+"fredericka-the-great-latin.woff2")
o=subset.Options();o.layout_features=[];o.name_IDs=[0,1,2,3,4,5,6,13,14];o.hinting=False
s=subset.Subsetter(o);s.populate(text=titles);s.subset(f)
gs=f.getGlyphSet();new={}
for g in f.getGlyphOrder():
    p=DecomposingRecordingPen(gs);gs[g].draw(p);t=TTGlyphPen(None);cur=[]
    for v in p.value:
        cur.append(v)
        if v[0]=="closePath":
            a=AreaPen();[getattr(a,n)(*y) for n,y in cur]
            if a.value<-9000 or a.value>25000:[getattr(t,n)(*y) for n,y in cur]
            cur=[]
    new[g]=t.glyph()
for g in new:f['glyf'][g]=new[g]
for n in f['name'].names:
    v={1:"Hero Title Fill",3:"Hero Title Fill",4:"Hero Title Fill",6:"HeroTitleFill-Regular"}.get(n.nameID)
    if v:n.string=v
f.flavor="woff2";f.save(D+"hero-title-fill.woff2")
