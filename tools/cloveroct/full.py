import sys; sys.path.insert(0,'tools/cloveroct')
from ex import *
SIDE=np.arccos(np.cos(T)**2); AZ=np.pi-np.arctan(1/np.cos(T))
A2=nb(SIDE,AZ); X1=nb(SIDE,0); A3=nb(np.pi/4,0)
Rz=lambda t:rotm([0,0,1],t)
D=SIDE+T-np.pi/4-T  # in-plane shift from leaf b (D1&D3) to leaf a (Y&X1)
Yc=Rz(SIDE-np.pi/4)@A1
Bq=nb(np.pi/4,np.pi-(2*np.pi-2*AZ))      # opposite disc carried by 94.5
P1=nb(SIDE,np.pi-AZ)
P2=Rz(SIDE-np.pi/4)@P1
SETS=lambda:[face_extra(A1,[]),face_extra(X1,[A1]),face_extra(Bq,[A1,A2]),face_extra(P1,[A1,A3])+face_extra(P2,[A1,X1,Yc]),face_extra(Yc,[A1,X1])]
if __name__=='__main__':
    print('Bq to A2',np.degrees(np.arccos(Bq@A2)),'P1 to A3',np.degrees(np.arccos(P1@A3)))
    st=SETS()
    for nm in ('zii_01','zii_02'): picture(nm,st,f'fit-out/cloveroct/full_{nm}.png')
