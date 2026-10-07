project(SibrixPose)
cmake_minimum_required(VERSION 3.9.0)

set (PACKAGE_NAME SibrixPose)
set (CMAKE_VERBOSE_MAKEFILE ON)
set (CMAKE_CXX_STANDARD 20)

add_library(${PACKAGE_NAME} SHARED
        src/main/cpp/cpp-adapter.cpp
)

# Nitrogen-generated specs
include(${CMAKE_SOURCE_DIR}/../nitrogen/generated/android/SibrixPose+autolinking.cmake)

include_directories("src/main/cpp")

find_library(LOG_LIB log)
# The spec takes a VisionCamera Frame, so link its prefab library.
find_package(react-native-vision-camera REQUIRED)

target_link_libraries(
        ${PACKAGE_NAME}
        ${LOG_LIB}
        android
        react-native-vision-camera::VisionCamera
)
