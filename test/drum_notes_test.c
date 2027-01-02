#include <windows.h>
#include <stdio.h>
#include <string.h>
#include <wchar.h>
#define SDL_zerop(p) memset(p,0,sizeof *(p))
#define SDL_max(a,b) ((a)>(b)?(a):(b))
#define SDL_strlen strlen
#define SDL_memcpy memcpy
#define SDL_snprintf snprintf
#define SDL_wcscasecmp _wcsicmp
#define SDL_arraysize(a) (sizeof(a)/sizeof(*(a)))
#define SDL_wcslcpy(d,s,n) wcscpy(d,s)
#define SDL_wcslcat(d,s,n) wcscat(d,s)
typedef volatile LONG SDL_SpinLock;
#define SDL_LockSpinlock(l) while(InterlockedExchange(l,1))Sleep(0)
#define SDL_TryLockSpinlock(l) (!InterlockedExchange(l,1))
#define SDL_UnlockSpinlock(l) InterlockedExchange(l,0)
static unsigned long long SDL_GetTicksNS(void){return GetTickCount64()*1000000ull;}
#include "drumf.c"
#include "notes.inc"
static DWORD WINAPI w(void*a){for(int i=0;i<40;i++){WriteDrumNotes();Sleep(50);}return 0;}
int main(void){DrumFilter f;int h[6]={100,0,0,0,0,0};DrumReset(&f);HANDLE t=CreateThread(0,0,w,0,0,0),u=CreateThread(0,0,w,0,0,0);
 for(int i=0;i<1500;i++){double now=GetTickCount64();int raw=(i%200)<38,b=f.raw,d=f.down;DrumUpdate(&f,raw,h,now);NoteDrumHits(&f,b,raw,d,h,now);Sleep(1);}
 WaitForSingleObject(t,-1);WaitForSingleObject(u,-1);puts("done");return 0;}
