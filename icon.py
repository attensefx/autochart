# The icon: an arrow down into a tray, drawn here.
import struct
def draw(n):
    px=bytearray()
    for y in range(n-1,-1,-1):
        for x in range(n):
            u,v=(x+.5)/n,(y+.5)/n
            r=.2;cx,cy=min(max(u,r),1-r),min(max(v,r),1-r);inside=(u-cx)**2+(v-cy)**2<=r*r
            arrow=(.43<u<.57 and .2<v<.5) or (.46<=v<.66 and abs(u-.5)<(.66-v)*1.15)
            tray=(.72<v<.8 and .24<u<.76) or (.62<v<.8 and (.24<u<.32 or .68<u<.76))
            c=(4,26,36) if arrow or tray else (58,185,232)
            px+=bytes((*c,255)) if inside else b'\0\0\0\0'
    mask=b'\0'*(((n+31)//32*4)*n)
    return struct.pack('<IiiHHIIiiII',40,n,n*2,1,32,0,len(px)+len(mask),0,0,0,0)+bytes(px)+mask
S=[16,32,48,64,128];D=[draw(n) for n in S];at=6+16*len(S);o=struct.pack('<HHH',0,1,len(S))
for n,d in zip(S,D): o+=struct.pack('<BBBBHHII',n,n,0,0,1,32,len(d),at);at+=len(d)
open('icon.ico','wb').write(o+b''.join(D))
