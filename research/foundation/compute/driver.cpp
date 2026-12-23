#include <algorithm>
#include <cassert>
#include <chrono>
#include <cstdio>
#include <dlfcn.h>
#include <vector>
int main(int argc,char**argv){
 assert(argc==2);
 auto lib=dlopen(argv[1],RTLD_NOW); if(!lib){puts(dlerror());return 1;}
 auto fn=(unsigned(*)(const double*,size_t,unsigned*,size_t))dlsym(lib,"visibility");
 assert(fn);
 std::vector<double> data(2200*66);
 std::vector<unsigned> masks(2200),expected(2200);
 auto read=[](auto &a,const char* path){
 auto file=fopen(path,"rb");assert(file&&fread(a.data(),sizeof(a[0]),a.size(),file)==a.size());fclose(file);
 };
 read(data,"eyes.bin");read(expected,"masks.bin");
 std::vector<double> times;
 for(int i=0;i<23;i++){
 const auto start=std::chrono::steady_clock::now();
 for(int j=0;j<20;j++)assert(fn(data.data(),data.size(),masks.data(),masks.size())==1);
 auto ms=std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-start).count()/20;
 assert(masks==expected); if(i>=3)times.push_back(ms);
 }
 std::sort(times.begin(),times.end());
 printf("%s median %.4f p95 %.4f ms\n",argv[1],times[9],times[18]);
}
