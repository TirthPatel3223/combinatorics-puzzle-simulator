from camera import *
R='dev-assets/fenz/raw/'
P=Puzzle('flower',.45);tip=P.apo/np.cos(2*np.pi/7)
def kfit(P,photo,X,x,KX,Kx,name):
    a=cv2.imread(photo);c=np.array([a.shape[1]/2,a.shape[0]/2]);q,e=fit(X,x,c)
    s=least_squares(lambda v:np.r_[(project(v[:7],np.array(X),c)-x).ravel(),(project(v[:7],np.array([P.pt(f,k,v[7]*P.apo) for f,k in KX]),c)-Kx).ravel()],np.r_[q,.4])
    print(name,'rho',s.x[7],'rms',np.sqrt(np.mean(s.fun**2)));return s.x[7]
z=lambda x,y:(20+x/2.2,20+y/2.2)
X=[P.pt(0,k,tip) for k in(1,3,4,6)]+[P.pt(1,k,tip) for k in(6,4)]
x=[z(570,25),z(1140,412),z(1122,900),z(525,1060),z(48,372),z(212,1172)]
r=kfit(P,R+'flower_earth1.jpg',X,x,[(0,1),(0,6),(0,3),(0,4),(1,1),(1,6),(1,4)],[z(742,415),z(735,745),z(955,530),z(937,712),z(375,400),z(207,500),z(262,780)],'flower earth1')
P.setrho(r);view(R+'flower_earth1.jpg',P,[0,0,0],X,x,'dev-assets/fenz/p1.png')
# the back: orange column = face A's side 5; lime strip beside its tip 4
O=lambda n:np.linalg.solve(np.array(n),np.ones(3))
A,B,C=P.ax;Dab,Dbc,Dca=P.dirax(0,5),P.dirax(1,5),P.dirax(2,5);Fa=P.dirax(0,3)
z=lambda x,y:(30+x/2.2,20+y/2.2)
X=[P.pt(0,4,tip),P.pt(0,6,tip),P.pt(2,6,tip),P.pt(2,4,tip),P.pt(1,4,tip)]
x=[z(245,222),z(48,890),z(625,42),z(1108,765),z(228,1168)]
view(R+'flower_earth2.jpg',P,[0,0,0],X,x,'dev-assets/fenz/p3.png')
P=Puzzle('pyraminx',.2);V=[-3*a for a in P.ax]
z=lambda x,y:(40+x/2.2,20+y/2.2)
b,c,d=P.nb[0];k0=[i for i,g in enumerate(P.nb[b]) if g==0][0]*2
X=[V[d],V[c],V[b],V[0]];x=[z(442,35),z(480,1190),z(900,545),z(18,570)]
KX=[(0,1),(0,5),(0,3),(b,(k0+1)%6),(b,(k0+5)%6),(b,(k0+3)%6)]
r=kfit(P,R+'pyraminx_earth2.jpg',X,x,KX,[z(605,458),z(612,738),z(718,578),z(322,748),z(316,468),z(202,590)],'pyraminx earth2')
P.setrho(r)
view(R+'pyraminx_earth2.jpg',P,['n']*4,X,x,'dev-assets/fenz/p2.png')
