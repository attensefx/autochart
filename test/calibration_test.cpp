// Settings > Calibration's numbers, tried on a made-up copy of the game's memory (this process).
#include "services/calibration.cpp"

#include <cstdio>
using namespace launcher::calibration;
static int bad=0;
static void W(uint32_t a,uint32_t v){ uint8_t*p=(uint8_t*)(kGuestBase+a); p[0]=v>>24;p[1]=v>>16;p[2]=v>>8;p[3]=v; }
static int R(uint32_t a){ uint8_t*p=(uint8_t*)(kGuestBase+a); return int(uint32_t(p[0])<<24|p[1]<<16|p[2]<<8|p[3]); }
static void OK(const char*n,bool b){ printf("%s %s\n",b?"ok  ":"FAIL",n); bad+=!b; }
static uint32_t next=0x82A00000;
static uint32_t Glob(const char*n,int type,uint32_t v){ uint32_t t=0x82990000,k=Key(n),s=t+(k&0x7FFF)*4,a=next; next+=32; W(a,type<<8); W(a+4,k); W(a+12,v); W(a+16,R(s)); W(s,a); return a; }
static uint32_t Comp(const char*n,int type,uint32_t v,uint32_t nx){ uint32_t a=next; next+=32; W(a,type<<8); W(a+4,Key(n)); W(a+8,v); W(a+12,nx); return a; }
int main(){
  void*p=VirtualAlloc((void*)(kGuestBase+0x82980000),0x100000,MEM_RESERVE|MEM_COMMIT,PAGE_READWRITE);
  if(!p){printf("no memory %lu\n",GetLastError());return 2;}
  Memory m(GetCurrentProcess());
  OK("before the game has loaded: waits",Apply(m,40,20)==Applied::kNotYet);
  W(kGlobalTable,0x82990000);
  uint32_t d=Comp("drum_midi_lag_ms",1,23,0),i=Comp("input_lag_ms",1,uint32_t(-91),d),g=Comp("gem_lag_ms",1,uint32_t(-75),i);
  uint32_t in=next; next+=32; W(in+4,g); uint32_t x=Comp("xenon",10,in,0); uint32_t o=next; next+=32; W(o+4,x);
  Glob("default_lag_settings",10,o); uint32_t sp=Glob("current_speedfactor",2,0x3F800000);
  auto is=[&](int a,int b,int c){ printf("     %d %d %d\n",R(g+8),R(i+8),R(d+8)); return R(g+8)==a&&R(i+8)==b&&R(d+8)==c; };
  OK("no preset: untouched",Apply(m,0,0)==Applied::kYes&&is(-75,-91,23));
  OK("audio 40, video 20",Apply(m,40,20)==Applied::kYes&&is(-95,-131,43));
  OK("again: does not add up",Apply(m,40,20)==Applied::kYes&&is(-95,-131,43));
  OK("another output",Apply(m,250,0)==Applied::kYes&&is(-325,-341,273));
  OK("back to none",Apply(m,0,0)==Applied::kYes&&is(-75,-91,23));
  W(sp+12,0x3F000000); OK("half speed",Apply(m,100,0)==Applied::kYes&&is(-125,-141,73)); W(sp+12,0x3F800000); Apply(m,0,0);
  OK("extremes",Apply(m,600,-200)==Applied::kYes&&Apply(m,-200,600)==Applied::kYes&&Apply(m,0,0)==Applied::kYes&&is(-75,-91,23));
  W(g+8,uint32_t(-45));W(i+8,uint32_t(-61));W(d+8,53); OK("the disc's timing",Apply(m,40,20)==Applied::kYes&&is(-65,-101,73));
  W(g+8,7);W(i+8,7);W(d+8,7); OK("unknown timing: left alone",Apply(m,40,20)==Applied::kUnknown&&is(7,7,7));
  std::vector<Preset> v={{"Speakers (A|B=50%)",40,-20,true},{"Kopfh\xC3\xB6rer",600,0,false}}; auto b=FromText(ToText(v));
  OK("saved and read back",b.size()==2&&b[0].output==v[0].output&&b[0].audio==40&&b[0].video==-20&&b[0].on&&b[1].output==v[1].output&&!b[1].on);
  OK("damaged text",FromText("||=5|x|y=99999,abc|").size()==1);
  Start(GetCurrentProcess(),v,""); Sleep(700); OK("starts and stops",!Stop()); OK("stop twice",!Stop());
  printf("%d failed\n",bad); return bad; }
