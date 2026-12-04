import re, math, subprocess, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from mark import mark, DARK, LIGHT, FOREST, IVORY, LEAF, SAP
from outline import text_paths
OUT = pathlib.Path(__file__).parent / "out"; OUT.mkdir(exist_ok=True)
DEEP="#06271E"; MIST="#C9D8C4"
# Mark content bounds in its 512 space (measured below) -------------------------------------------------
def mark_bbox():
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">{mark()}</svg>'
    pathlib.Path("_m.svg").write_text(svg); subprocess.run(["rsvg-convert","-w","1024","_m.svg","-o","_m.png"],check=True)
    r=subprocess.run(["convert","_m.png","-alpha","extract","-trim","-format","%w %h %X %Y","info:"],capture_output=True,text=True).stdout.split()
    w,h,x,y=[int(v.replace('+','')) for v in r]; return (x/2,y/2,(x+w)/2,(y+h)/2)
MB=mark_bbox(); print("mark bbox",MB)
def place_mark(x,y,h,pal=DARK,**kw):
    """Mark scaled so its content height is h, top-left of content at (x,y)."""
    s=h/(MB[3]-MB[1]); return f'<g transform="translate({x-MB[0]*s:.2f} {y-MB[1]*s:.2f}) scale({s:.5f})">{mark(pal=pal,**kw)}</g>', (MB[2]-MB[0])*s
# Text ---------------------------------------------------------------------------------------------------------
def bbox_of(paths):
    xs=[];ys=[]
    for _,d,_ in paths:
        toks=re.findall(r"[MLCZ]|-?\d+(?:\.\d+)?",d); cur=None; i=0; nums=[]
        pts=[];cmd=None;buf=[]
        for t in toks:
            if t in "MLCZ": cmd=t; buf=[]; continue
            buf.append(float(t))
            if cmd in "ML" and len(buf)==2: pts.append(tuple(buf)); cur=tuple(buf); buf=[]
            elif cmd=="C" and len(buf)==6:
                p0=cur; p1=(buf[0],buf[1]); p2=(buf[2],buf[3]); p3=(buf[4],buf[5])
                for k in range(11):
                    tt=k/10; u=1-tt
                    pts.append((u**3*p0[0]+3*u*u*tt*p1[0]+3*u*tt*tt*p2[0]+tt**3*p3[0], u**3*p0[1]+3*u*u*tt*p1[1]+3*u*tt*tt*p2[1]+tt**3*p3[1]))
                cur=p3; buf=[]
        xs+= [p[0] for p in pts]; ys+=[p[1] for p in pts]
    return min(xs),min(ys),max(xs),max(ys)
KN = text_paths([("ಅಡಿಕೆ","#000001"),(" ","#000001"),("ನಾಡಿ","#000002")], "kn", 640, 200, 0, "kn")[0]
KNB = bbox_of(KN)
LAT = text_paths([("ADIKE NAADI","#000001")], "inter", 600, 100, 0.32, "lat")[0]
LATB = bbox_of(LAT)
def place_text(paths, bb, x, y, h, colors):
    """Scale so the text's ink height is h; ink top-left at (x,y). colors: list for each distinct fill, in order seen."""
    s=h/(bb[3]-bb[1]); fills=[]
    for f,_,_ in paths:
        if f not in fills: fills.append(f)
    body="".join(f'<path fill="{colors[fills.index(f)]}" d="{d}"/>' for f,d,_ in paths)
    return f'<g transform="translate({x-bb[0]*s:.2f} {y-bb[1]*s:.2f}) scale({s:.5f})">{body}</g>', (bb[2]-bb[0])*s
def svg(w,h,body,bg=None,rx=0):
    b=f'<rect width="{w}" height="{h}" rx="{rx}" fill="{bg}"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{b}{body}</svg>'
def save(name, content, png=None):
    p=OUT/name; p.write_text(content)
    if png:
        for w in (png if isinstance(png,list) else [png]):
            suffix="" if len(png if isinstance(png,list) else [png])==1 else f"-{w}"
            subprocess.run(["rsvg-convert","-w",str(w),str(p),"-o",str(p.with_suffix(""))+suffix+".png"],check=True)
# 1. Icons ------------------------------------------------------------------------------------------------------
full = lambda pal=DARK, **kw: mark(pal=pal, **kw)
# app icon / avatar: full-bleed forest square, mark optically centred with circle-safe padding
def square_icon(size=512, rx=0, detail=True, content=0.66, **kw):
    kw.setdefault('detail',detail); h=size*content; m,w=place_mark(0,0,h,**kw)
    x=(size-w)/2; y=(size-h)/2+size*0.01
    m,_=place_mark(x,y,h,**kw)
    return svg(size,size,m,FOREST,rx)
save("adike-naadi-app-icon.svg", square_icon(512, rx=112))          # rounded, for in-app use
save("adike-naadi-icon-square.svg", square_icon(512), [180,192,512,1080])   # full-bleed: iOS, PWA, avatars
save("favicon.svg", square_icon(64, rx=14, content=0.80, detail=False, nuts=False, beat=False, wm=1.9))
# transparent marks at the site's 44:34 slot
def slot_mark(pal):
    H=340; W=440; h=H*0.98; m,w=place_mark(0,0,h,pal=pal,wm=1.55); m,_=place_mark((W-w)/2,(H-h)/2,h,pal=pal,wm=1.55)
    return svg(W,H,m)
save("adike-naadi-mark-light-bg.svg", slot_mark(LIGHT))
save("adike-naadi-mark-dark-bg.svg", slot_mark(DARK))
# 2. Lockups ----------------------------------------------------------------------------------------------------
def lockup(theme="dark", bg=None, pad=0):
    pal = DARK if theme=="dark" else LIGHT
    c1, c2, c3 = (IVORY, SAP, MIST) if theme=="dark" else (FOREST, LEAF, "#405349")
    MH=200                                       # mark height
    knh=96                                        # Kannada ink height
    lath=24                                       # Latin cap height
    gap=56; vgap=30
    m,mw=place_mark(pad,pad,MH,pal=pal)
    tx=pad+mw+gap
    block=knh+vgap+lath; ty=pad+(MH-block)/2+4
    t1,w1=place_text(KN,KNB,tx,ty,knh,[c1,c2])
    t2,w2=place_text(LAT,LATB,tx+3,ty+knh+vgap,lath,[c3])
    W=tx+max(w1,w2)+pad; H=MH+2*pad
    return svg(round(W),round(H),m+t1+t2,bg)
save("adike-naadi-logo-horizontal-dark.svg", lockup("dark"))
save("adike-naadi-logo-horizontal-light.svg", lockup("light"))
save("_preview-horizontal-dark.svg", lockup("dark",FOREST,60),[1400])
save("_preview-horizontal-light.svg", lockup("light",IVORY,60),[1400])
def stacked(theme="dark", bg=None, pad=0):
    pal = DARK if theme=="dark" else LIGHT
    c1, c2, c3 = (IVORY, SAP, MIST) if theme=="dark" else (FOREST, LEAF, "#405349")
    MH=300; knh=92; lath=22
    _,mw=place_mark(0,0,MH,pal=pal); _,w1=place_text(KN,KNB,0,0,knh,[c1,c2]); _,w2=place_text(LAT,LATB,0,0,lath,[c3])
    W=max(mw,w1,w2)+2*pad
    m,_=place_mark((W-mw)/2,pad,MH,pal=pal)
    t1,_=place_text(KN,KNB,(W-w1)/2,pad+MH+48,knh,[c1,c2])
    t2,_=place_text(LAT,LATB,(W-w2)/2+2,pad+MH+48+knh+30,lath,[c3])
    H=pad+MH+48+knh+30+lath+pad
    return svg(round(W),round(H),m+t1+t2,bg)
save("adike-naadi-logo-stacked-dark.svg", stacked("dark"))
save("adike-naadi-logo-stacked-light.svg", stacked("light"))
save("_preview-stacked-dark.svg", stacked("dark",FOREST,70),[900])
# 3. Share card 1200x630 ----------------------------------------------------------------------------------------
def og():
    W,H=1200,630
    m,mw=place_mark(0,0,250)
    t1,w1=place_text(KN,KNB,0,0,118,[IVORY,SAP])
    gap=60; total=mw+gap+w1; x0=(W-total)/2; y0=118
    m,_=place_mark(x0,y0,250)
    t1,_=place_text(KN,KNB,x0+mw+gap,y0+38,118,[IVORY,SAP])
    t2,_=place_text(LAT,LATB,x0+mw+gap+4,y0+38+118+36,27,[MIST])
    sub=text_paths([("ಇಂದಿನ ಅಡಿಕೆ ರೇಟ್ · ಧಾರಣೆ","#000001")],"kn",600,200,0,"og1")[0]; sb=bbox_of(sub)
    s3h=46; _,sw=place_text(sub,sb,0,0,s3h,[IVORY])
    t3,_=place_text(sub,sb,(W-sw)/2,432,s3h,[IVORY])
    dom=text_paths([("adikenaadi.com","#000001")],"inter",600,100,0.02,"og2")[0]; db=bbox_of(dom)
    _,dw=place_text(dom,db,0,0,26,[SAP]); t4,_=place_text(dom,db,(W-dw)/2,528,26,[SAP])
    rule=f'<rect x="{W/2-36}" y="500" width="72" height="3" rx="1.5" fill="{LEAF}"/>'
    return svg(W,H,m+t1+t2+t3+rule+t4,FOREST)
save("og-image.svg", og(), [1200])
# 4. Social covers (logo centred inside each platform's safe area) -------------------------------------------
def cover(W,H,safeH,name,scale=1.0):
    MH=safeH*0.62*scale; knh=MH*0.42; lath=MH*0.105; gap=MH*0.26; vgap=MH*0.14
    _,mw=place_mark(0,0,MH); _,w1=place_text(KN,KNB,0,0,knh,[IVORY,SAP]); _,w2=place_text(LAT,LATB,0,0,lath,[MIST])
    total=mw+gap+max(w1,w2); x0=(W-total)/2; y0=(H-MH)/2
    m,_=place_mark(x0,y0,MH)
    block=knh+vgap+lath; ty=y0+(MH-block)/2+MH*0.02
    t1,_=place_text(KN,KNB,x0+mw+gap,ty,knh,[IVORY,SAP]); t2,_=place_text(LAT,LATB,x0+mw+gap+2,ty+knh+vgap,lath,[MIST])
    save(name, svg(W,H,m+t1+t2,FOREST), [W])
cover(1500,500,330,"cover-x-1500x500.svg")
cover(1640,624,360,"cover-facebook-1640x624.svg")
cover(2560,1440,423,"cover-youtube-2560x1440.svg")
print("done")
