# Builds the launcher of GHWoR: Ultimate Edition (gxnova.dll) on its own, with preview.patch applied: none of the
# game's code is in it, so the game is not needed. src/ is the project at its release (see the workflow).
cmake_minimum_required(VERSION 3.25)
project(gxnova_preview LANGUAGES C CXX RC)
set(CMAKE_CXX_STANDARD 23)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
add_compile_options("$<$<COMPILE_LANGUAGE:C,CXX>:-march=x86-64-v2>")

set(GAME "${CMAKE_CURRENT_SOURCE_DIR}/src")
set(SDK "${GAME}/thirdparty/rexglue-sdk")
set(RECOMP_LAUNCHER_DIR "${GAME}/recomp_launcher" CACHE PATH "")

# SDL3 as the SDK builds it: the game's own SDL3.dll is the one used.
foreach(off STATIC TEST TEST_LIBRARY VULKAN METAL RENDER HAPTIC SENSOR POWER FILESYSTEM FILE MISC TRAY CAMERA OPENGL OPENGLES DISKAUDIO)
  set(SDL_${off} OFF)
endforeach()
set(SDL_SHARED ON)
set(SDL_UNIX_CONSOLE_BUILD ON)
add_subdirectory("${SDK}/thirdparty/sdl3" sdl3 EXCLUDE_FROM_ALL)

add_executable(ghwor EXCLUDE_FROM_ALL test/empty.cpp)  # stands for the game, whose program opens the launcher
include("${RECOMP_LAUNCHER_DIR}/RecompLauncher.cmake")
recomp_launcher_add(ghwor_launcher
    OUTPUT_NAME "GH Warriors of Rock Launcher"
    GAME_DIR "${GAME}/launcher"
    RC "${GAME}/res/launcher.rc"
    SDK_DIR "${SDK}"
    INCLUDE_DIRS "${GAME}/src" "${GAME}/res"
    MODULES guitar_hero
    IN_GAME ghwor)
target_compile_definitions(ghwor_launcher_dll PRIVATE RECOMP_HAS_ICON)

# The launcher's own scan of a folder of songs, from the command line.
get_target_property(sources ghwor_launcher_dll SOURCES)
add_executable(scan_test test/scan.cpp ${sources})
foreach(property INCLUDE_DIRECTORIES COMPILE_DEFINITIONS LINK_LIBRARIES)
  get_target_property(value ghwor_launcher_dll ${property})
  set_target_properties(scan_test PROPERTIES ${property} "${value}")
endforeach()
