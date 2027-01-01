#pragma once
#include <cstdio>
namespace launcher { template<class...A> void Log(const char* f, A... a){ printf("   log: "); printf(f, a...); printf("\n"); } }
