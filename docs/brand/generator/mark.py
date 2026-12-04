import math, subprocess
FOREST="#0B3D2E"; IVORY="#F8F6EE"; LEAF="#6E9F43"; SAP="#B6D279"; NUT="#E0A23A"
def cub(p0,p1,p2,p3,t):
    u=1-t; return (u**3*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t**3*p3[0], u**3*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t**3*p3[1])
def dcub(p0,p1,p2,p3,t):
    u=1-t; return (3*u*u*(p1[0]-p0[0])+6*u*t*(p2[0]-p1[0])+3*t*t*(p3[0]-p2[0]), 3*u*u*(p1[1]-p0[1])+6*u*t*(p2[1]-p1[1])+3*t*t*(p3[1]-p2[1]))
def stroke(P, W, n=48, w0=0.35, peak=0.38, tipw=0.0):
    """Tapered calligraphic stroke along cubic P; width rises from w0*W to W at `peak`, then tapers to a point."""
    L=[];R=[]
    for i in range(n+1):
        t=i/n; p=cub(*P,t); g=dcub(*P,t); m=math.hypot(*g) or 1; nx,ny=-g[1]/m,g[0]/m
        if t<peak: f=w0+(1-w0)*math.sin(math.pi/2*t/peak)
        else: f=tipw+(1-tipw)*math.cos(math.pi/2*(t-peak)/(1-peak))**1.3
        w=W*f/2; L.append((p[0]+nx*w,p[1]+ny*w)); R.append((p[0]-nx*w,p[1]-ny*w))
    pts=L+R[::-1]
    return "M"+" L".join(f"{x:.1f} {y:.1f}" for x,y in pts)+"Z"
def frond(c, ang, L, fall, W, bend=0.45):
    a=math.radians(ang); d=(math.cos(a),-math.sin(a))
    p1=(c[0]+d[0]*L*0.35, c[1]+d[1]*L*0.35 - L*0.16)
    p2=(c[0]+d[0]*L*0.80, c[1]+d[1]*L*0.80 - L*0.10)
    p3=(c[0]+d[0]*L, c[1]+d[1]*L + fall)
    return stroke((c,p1,p2,p3), W)
DARK=dict(trunk=IVORY,leaf=LEAF,sap=SAP,ground=SAP,nut=NUT,shaft=LEAF)
LIGHT=dict(trunk=FOREST,leaf=FOREST,sap=LEAF,ground=LEAF,nut='#C9821F',shaft=LEAF)
def mark(cx=256, ground=388, top=168, lean=16, detail=True, nuts=True, beat=True, k=1.0, pal=DARK, wm=1.0):
    C=(cx+lean*0.6, top); B=(cx-lean*0.4, ground)
    out=[]
    # ground + pulse
    y=ground; bx=cx+66
    if beat:
        d=(f"M{cx-150} {y+2} C{cx-90} {y-6} {bx-70} {y-4} {bx-24} {y-1} "
           f"L{bx-12} {y-1} L{bx-5} {y+9} L{bx+6} {y-32} L{bx+15} {y+4} L{bx+22} {y-1} "
           f"C{bx+44} {y-2} {cx+130} {y-6} {cx+150} {y-14}")
    else:
        d=f"M{cx-150} {y+2} C{cx-60} {y-12} {cx+60} {y+6} {cx+150} {y-14}"
    out.append(f'<path d="{d}" fill="none" stroke="{pal['ground']}" stroke-width="{9*k*wm:.1f}" stroke-linecap="round" stroke-linejoin="round"/>')
    # trunk: slim, slight curve, ivory with green crownshaft at top
    P=(B,(B[0]+4,B[1]-80),(C[0]-6,C[1]+110),(C[0],C[1]+8))
    tr=[]; Ls=[];Rs=[]
    for i in range(41):
        t=i/40; p=cub(*P,t); g=dcub(*P,t); m=math.hypot(*g); nx,ny=-g[1]/m,g[0]/m; w=(11-4*t)*k*wm/2
        Ls.append((p[0]+nx*w,p[1]+ny*w)); Rs.append((p[0]-nx*w,p[1]-ny*w))
    out.append(f'<path fill="{pal["trunk"]}" d="M'+" L".join(f"{x:.1f} {y:.1f}" for x,y in Ls+Rs[::-1])+'Z"/>')
    # crownshaft (smooth green sheath)
    cs=[ (p) for p in Ls[-9:] ]+[ p for p in Rs[-9:][::-1] ]
    out.append(f'<path fill="{pal["shaft"]}" d="M'+" L".join(f"{x:.1f} {y:.1f}" for x,y in cs)+'Z"/>')
    if nuts:
        # a small hanging bunch just below the crownshaft
        nb=cub(*P,0.765)
        for dx,dy,r in [(-9,-1,6.4),(-17.5,7.5,6),(-7.5,12,6),(-14,20,5.2)]:
            out.append(f'<circle cx="{nb[0]+dx*k:.1f}" cy="{nb[1]+dy*k:.1f}" r="{r*k:.1f}" fill="{pal['nut']}"/>')
    # fronds: (angle, length, fall, width, colour) back-to-front
    F=[(186,150,104,13,LEAF),(-6,150,104,13,LEAF),
       (160,146,52,14,LEAF),(20,146,52,14,LEAF),
       (130,130,2,14,SAP),(50,130,2,14,SAP),
       (112,112,10,12.5,SAP),(68,112,10,12.5,SAP),
       (92,82,0,10,SAP)]
    if not detail: F=[F[0],F[1],F[4],F[5],F[6],F[7]]
    F=[(a,l,f,w,{LEAF:pal['leaf'],SAP:pal['sap']}[c]) for a,l,f,w,c in F]
    for ang,L,fall,W,col in F:
        out.append(f'<path fill="{col}" d="{frond(C,ang,L*k,fall*k,W*k*wm)}"/>')
    return "\n".join(out)
def render(name, body, bg=FOREST, guide=False):
    g='<circle cx="256" cy="256" r="236" fill="none" stroke="#ffffff22" stroke-width="2"/>' if guide else ""
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="{bg}"/>{body}{g}</svg>'
    open(name+".svg","w").write(svg)
    subprocess.run(["rsvg-convert","-w","512",name+".svg","-o",name+".png"],check=True)
    subprocess.run(["rsvg-convert","-w","40",name+".svg","-o",name+"_40.png"],check=True)
    subprocess.run(["convert",name+".png","(",name+"_40.png","-scale","400%","-gravity","center","-background",bg,"-extent","512x512",")","+append",name+"_cmp.png"],check=True)
if __name__=="__main__":
    render("v4", mark(), guide=True)
    render("v4l", mark(pal=LIGHT), bg=IVORY)
