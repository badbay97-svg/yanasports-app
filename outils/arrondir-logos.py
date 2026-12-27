# Logos ronds et centrés (décembre 2026). Outil de développement, jamais utilisé par l'application.
# rond(image, réglages) : cherche le plus petit cercle qui contient le logo, le centre, et remplit le reste
# avec la couleur du fond. Réglages particuliers par logo dans C. À relancer après outils/preparer-logos.mjs,
# sinon les logos carrés ou décalés reviennent.
import cv2,numpy as np,glob,os,hashlib,sys
from PIL import Image,ImageDraw
O='logos/originaux/';L='logos/'
REN={'basketball-m-cos-maroni-basket-ball':'basketball-m-cosma','football-m-cosma-foot':'football-m-cosma','futsal-f-br-kourou-3':'futsal-f-br-kourou','futsal-f-fc-soula-2':'futsal-f-fc-soula','futsal-f-loya-fc-2':'futsal-f-loya-fc','futsal-f-montjoly-fc-3':'futsal-f-montjoly-fc','futsal-f-nst51-futsal-3':'futsal-f-nst51-futsal','futsal-f-regina-ac-2':'futsal-f-regina-ac','handball-f-cosma-hand':'handball-f-cosma','handball-f-union-sportive-et-litteraire-de-montjoly-handball':'handball-f-usl-montjoly','handball-m-union-sportive-et-litteraire-de-montjoly-handball':'handball-m-usl-montjoly','handball-f-union-sportive-de-matoury':'handball-f-us-matoury','handball-m-union-sportive-de-matoury':'handball-m-us-matoury','handball-f-association-jeunesse-sportive-educative':'handball-f-ajse','handball-m-association-jeunesse-sportive-educative':'handball-m-ajse','handball-f-association-remire-hand-ball-king':'handball-f-rhk','handball-m-association-remire-hand-ball-king':'handball-m-rhk','handball-m-association-montabo-athletic-club':'handball-m-montabo-ac','handball-f-asc-ara-de-macouria':'handball-f-ara-de-macouria','handball-m-asc-ara-de-macouria':'handball-m-ara-de-macouria','handball-f-asc-le-geldar-de-kourou':'handball-f-geldar-de-kourou','handball-m-asc-le-geldar-de-kourou':'handball-m-geldar-de-kourou'}
# réglages : c=recoupe (g,h,d,b en fraction) ; cercle=(cx,cy,r) ; seuil ; etend ; webp=partir du fichier publié
C={'football-f-asc-footibel':{'c':(.01,.02,.99,.99),'cercle':(.5,.5,.56)},'football-m-csc-de-cayenne':{'c':(0,.03,1,.97)},'volleyball-f-cscc':{'c':(0,.03,1,.97)},'handball-f-rhk':{'c':(.02,.22,.98,.78),'min':.0005,'seuil':90,'bb':.8},'handball-f-us-matoury':{'bb':.6},'basketball-f-usl-montjoly':{'bb':.6},'basketball-m-asc-rou-kou':{'bb':.6},'football-f-as-et-matoury':{'bb':.5},
'handball-f-cosma':{'c':(.11,0,.885,1),'min':.001},'handball-m-montabo-ac':{'c':(.06,0,.94,1)},'handball-f-femina-handball-club':{'c':(0,.05,1,.95)},
'futsal-f-loya-fc':{'cercle':(.5,.5,.475)},'futsal-m-zenith':{'cercle':(.5,.5,.425)},'volleyball-f-staf-club':{'etend':.12},'volleyball-f-blue-birds':{'etend':.06},
'football-m-fc-charvein':{'webp':1},'football-m-sc-kourou':{'webp':1},'football-m-dynamo-de-soula':{'cercle':(.5,.5,.5)},'futsal-m-ruban-noir':{'blanchir':110,'seuil':90},'football-m-ej-balate':{'blanchir':200},'futsal-f-regina-ac':{'cercle':(.5,.5,.485)},'futsal-f-fc-soula':{'webp':1,'cercle':(.5,.5,.5)},'basketball-m-cosma':{'seuil':70,'min':.002,'bb':.7},'handball-f-ajse':{'seuil':60,'min':.001,'bb':.7},
'futsal-m-as-mortin-2':{'cercle':(.5,.5,.49)},'futsal-m-all-stars-de-la-crik':{'cercle':(.4972,.479,.379)},'futsal-f-all-stars-de-la-crik':{'cercle':(.4972,.479,.379)}}
def rond(im,o):
    a=np.array(im.convert('RGBA')).astype(np.float32);h,w=a.shape[:2]
    if 'c' in o: g,t,d,b=o['c'];a=a[int(t*h):int(b*h),int(g*w):int(d*w)];h,w=a.shape[:2]
    tr=(a[...,3]<20).mean()>.03
    al=a[...,3:]/255; rgb=a[...,:3]
    co=np.concatenate([a[:4,:4].reshape(-1,4),a[:4,-4:].reshape(-1,4),a[-4:,:4].reshape(-1,4),a[-4:,-4:].reshape(-1,4)])
    fond=np.array([255.]*3) if tr or 'cercle' in o and min(np.median(co[:,:3],0))>200 and not o.get('webp') else np.median(co[:,:3],0)
    if fond.min()>222: fond=np.array([255.]*3); 
    plein=rgb*al+fond*(1-al)
    if 'blanchir' in o:
        g=(plein.min(2)>o['blanchir']).astype(np.uint8);n,lab=cv2.connectedComponents(g);b=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
        plein[np.isin(lab,list(b))]=255;fond=np.array([255.]*3)
    if 'etend' in o:
        p=int(o['etend']*w);p2=cv2.copyMakeBorder(plein,p,p,p,p,cv2.BORDER_REPLICATE);plein=p2;h,w=p2.shape[:2];cx,cy,r=w/2,h/2,w/2
    elif 'cercle' in o: cx,cy,r=o['cercle'][0]*w,o['cercle'][1]*h,o['cercle'][2]*w
    else:
        m=(np.abs(plein-fond).max(2)>o.get('seuil',38)).astype(np.uint8)
        k=max(3,int(w/200)|1);m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((min(k,3),)*2,np.uint8)) if w>250 else m
        n,lab,st,_=cv2.connectedComponentsWithStats(m,connectivity=8)
        for i in range(1,n):
            if st[i,4]<w*h*o.get('min',0.00004): m[lab==i]=0
        pts=cv2.findNonZero(m);(cx,cy),r=cv2.minEnclosingCircle(pts);
        if 'bb' in o:
            X,Y,W,H=cv2.boundingRect(pts);q=o['bb'];cx+=(X+W/2-cx)*q;cy+=(Y+H/2-cy)*q;r=np.sqrt(((pts.reshape(-1,2)-[cx,cy])**2).sum(1)).max()
        r*=1.01
    S=768;s=S/(2*r)
    M=np.float32([[s,0,S/2-cx*s],[0,s,S/2-cy*s]])
    out=cv2.warpAffine(plein,M,(S,S),flags=cv2.INTER_CUBIC if s>1 else cv2.INTER_AREA,borderMode=cv2.BORDER_CONSTANT,borderValue=tuple(fond.tolist())).clip(0,255)
    mk=Image.new('L',(S,S),0);ImageDraw.Draw(mk).ellipse((1,1,S-2,S-2),fill=255)
    i=Image.fromarray(out.astype(np.uint8)).convert('RGBA');i.putalpha(mk);return i

if __name__=='__main__':
    # python outils/arrondir-logos.py logos/originaux/<fichier> <identifiant> [<identifiant>...]
    import io
    im=Image.open(sys.argv[1])
    for ident in sys.argv[2:]:
        i=rond(im,C.get(ident,{}))
        for suffixe,t in (('',96),('-192',192)):
            for q in (90,80,70,60,50,40,30,20):
                b=io.BytesIO();i.resize((t,t),Image.LANCZOS).save(b,'WEBP',quality=q,alpha_quality=60)
                if b.tell()<=8000: break
            open(L+ident+suffixe+'.webp','wb').write(b.getvalue())
