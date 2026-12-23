using Size = __SIZE_TYPE__;
extern "C" unsigned visibility(const double *a,Size len,unsigned *out,Size rows){
 if(len!=66*rows)return 0;
 for(Size r=0;r<rows;r++){
  auto p=a+r*66;
  unsigned mask=0;
  for(int j=0;j<21;j++){
   double x=p[3+j],y=p[24+j],d=p[45+j];
   if(x*p[0]+y*p[1]<p[2]*d)continue;
   bool seen=true;
   for(int k=0;k<21;k++){
    if(k==j)continue;
    double dx=p[3+k],dy=p[24+k],along=dx*x+dy*y,cross=dx*y-dy*x;
    if(along>0&&along<d*d&&cross<.24*d&&cross>-.24*d){seen=false;break;}
   }
   if(seen)mask|=1u<<j;
  }
  out[r]=mask;
 }
 return 1;
}
